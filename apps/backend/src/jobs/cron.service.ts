import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EQueueNames, EJobNames } from '@src/jobs/types';
import { DbService } from '@src/db/db.service';
import { SendMode, SendSchedule } from '@prisma/client';
import { ScheduleDay } from '@prisma/client';
import { getUIByLang } from '@src/texts/ui';
import { KeyboardBuilder } from '@src/bot/classes/KeyboardBuilder';
import { ContentService } from '@src/content/content.service';
import { CronExpression } from '@nestjs/schedule';

@Injectable()
export class CronService {
  private readonly logger = new Logger(CronService.name);

  constructor(
    private readonly db: DbService,
    private readonly content: ContentService,
    @InjectQueue(EQueueNames.DIGEST) private readonly digestQueue: Queue,
    @InjectQueue(EQueueNames.TG) private readonly tgQueue: Queue,
  ) {}


  @Cron(CronExpression.EVERY_HOUR)
  async handleDigest() {
    const now = new Date();
    const currentHour = now.getHours();

    // Sunday = 0, Monday = 1 ... Align with ScheduleDay enum which starts with MONDAY
    const dayNames: Record<number, string> = {
      0: ScheduleDay.SUNDAY,
      1: ScheduleDay.MONDAY,
      2: ScheduleDay.TUESDAY,
      3: ScheduleDay.WEDNESDAY,
      4: ScheduleDay.THURSDAY,
      5: ScheduleDay.FRIDAY,
      6: ScheduleDay.SATURDAY,
    };

    // Fetch user-topic links with delivery settings
    const topicUsers = await this.db.topicUser.findMany({
      where: {
        OR: [{ mode: SendMode.ASAP }, { mode: SendMode.SCHEDULE }],
      },
      select: {
        topicId: true,
        userId: true,
        mode: true,
        schedule: true,
        scheduleDay: true,
        scheduleTime: true,
        user: {
          select: {
            timezoneOffset: true,
          },
        },
      },
    });

    const due = topicUsers.filter((t) => {
      if (t.mode === SendMode.ASAP) {
        return true;
      }
      if (t.mode === SendMode.SCHEDULE) {
        if (!t.scheduleTime) return false;
        
        // Calculate user's local hour considering their timezone offset
        const userTimezoneOffset = t.user.timezoneOffset || 0;
        const userLocalHour = (currentHour + userTimezoneOffset + 24) % 24;
        
        const [hourStr] = t.scheduleTime.split(':');
        const schedHour = parseInt(hourStr, 10);
        if (schedHour !== userLocalHour) return false;

        if (t.schedule === SendSchedule.DAILY) {
          return true;
        }
        if (t.schedule === SendSchedule.WEEKLY) {
          // For weekly schedule, we also need to calculate the correct day in user's timezone
          const userLocalDate = new Date(now.getTime() + userTimezoneOffset * 60 * 60 * 1000);
          const userLocalDayName = dayNames[userLocalDate.getDay()];
          return t.scheduleDay === userLocalDayName;
        }
      }
      return false;
    });

    this.logger.log(`Found ${due.length} topic-user pairs due for digest.`);

    for (const tu of due) {
      try {
        await this.digestQueue.add(
          EJobNames.DIGEST_TOPIC,
          { topicId: tu.topicId, byCron: true },
          {
            removeOnComplete: true,
            removeOnFail: true,
            jobId: `${tu.topicId}:digest:${now.toISOString()}`,
          },
        );
      } catch (err) {
        this.logger.warn(`Failed to enqueue digest for topic ${tu.topicId}: ${err.message}`);
      }
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleOldArticlesCleanup() {
    this.logger.log('Starting old articles cleanup...');
    
    try {
      const deletedCount = await this.content.deleteOldArticles(30);
      this.logger.log(`Old articles cleanup completed. Deleted ${deletedCount} articles.`);
    } catch (error) {
      this.logger.error(`Failed to cleanup old articles: ${error.message}`, error.stack);
    }
  }

  /**
   * Runs every hour at minute 5.
   * – Sends 24h expiry reminders for Premium subscriptions (once per user).
   * – Downgrades expired Premium plans to Free.
   */
  @Cron(CronExpression.EVERY_DAY_AT_1PM)
  async handleSubscriptionStatus() {
    const now = new Date();

    /** -------------- Send 24h before expiry reminders -------------- */
    const reminderThreshold = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const usersToRemind = await this.db.user.findMany({
      where: {
        plan: 'PREMIUM',
        planEndsAt: {
          lte: reminderThreshold,
          gt: now,
        },
        planExpiresSoonNotifiedAt: null,
      },
      select: {
        id: true,
        telegramId: true,
        lang: true,
      },
    });

    this.logger.log(`Found ${usersToRemind.length} users to remind about expiring Premium.`);

    for (const u of usersToRemind) {
      try {
        // Build localized message & keyboard
        const UI = getUIByLang(u.lang);
        const kb = new KeyboardBuilder(u.lang);
        const message = UI.SUBSCRIPTION.EXPIRING_SOON;

        await this.tgQueue.add(
          EJobNames.SEND_MESSAGE,
          {
            chatId: u.telegramId,
            response: message,
            saveHistory: false,
            options: { reply_markup: kb.planInfo(true) },
          },
          { removeOnComplete: true, removeOnFail: true },
        );

        await this.db.user.update({
          where: { id: u.id },
          data: { planExpiresSoonNotifiedAt: now },
        });
      } catch (err) {
        this.logger.warn(`Failed to enqueue expiry reminder for user ${u.id}: ${err.message}`);
      }
    }

    /** -------------- Downgrade expired users -------------- */
    const expiredUsers = await this.db.user.findMany({
      where: {
        plan: 'PREMIUM',
        planEndsAt: {
          lt: now,
        },
      },
      select: { id: true },
    });

    this.logger.log(`Found ${expiredUsers.length} users with expired Premium plan.`);

    if (expiredUsers.length) {
      // @ts-ignore – field added in schema.prisma
      await this.db.user.updateMany({
        where: {
          id: { in: expiredUsers.map((u) => u.id) },
        },
        data: {
          plan: 'FREE',
          planEndsAt: null,
          planExpiresSoonNotifiedAt: null,
        },
      });

      // Enforce FREE plan limits for each downgraded user
      for (const u of expiredUsers) {
        try {
          await this.content.enforceFreePlanLimits(u.id);
        } catch (err) {
          this.logger.warn(`Failed to enforce FREE limits for user ${u.id}: ${err.message}`);
        }
      }
    }
  }
}
