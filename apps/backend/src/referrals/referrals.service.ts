import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { DbService } from '@src/db/db.service';
import { UsersService } from '@src/users/users.service';
import { BotService } from '@src/bot/bot.service';
import { Plan } from '@prisma/client';
import { getUIByLang } from '@src/texts/ui';

@Injectable()
export class ReferralsService {
  private readonly logger = new Logger(ReferralsService.name);
  private readonly WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  private readonly MAX_BONUS_USERS = 1; // Max referrals that give a bonus

  constructor(
    private readonly db: DbService,
    private readonly users: UsersService,
    @Inject(forwardRef(() => BotService)) private readonly bot: BotService,
  ) {}

  /**
   * Links the `referalUser` to the inviter specified by his telegram id. If linking is successful –
   * the inviter receives 1 extra week of PREMIUM (up to MAX_BONUS_USERS) and a notification.
   *
   * This method is safe to call multiple times – it will not throw errors or create duplicates.
   */
  async registerReferral(
    inviterTelegramId: string,
    referalUser: {
      id: string;
      telegramId: string;
      username: string | null;
      firstName?: string | null;
      lastName?: string | null;
      lang: string;
    },
  ) {
    try {
      // Self-invite is ignored
      if (inviterTelegramId === referalUser.telegramId) return;

      // Find inviter
      const inviter = await this.users.findByTelegramId(inviterTelegramId);
      if (!inviter) return; // Unknown inviter – silently ignore

      // Check if referal already linked
      const existing = await this.db.referral.findUnique({ where: { referalId: referalUser.id } });
      if (existing) return; // Already linked – nothing to do

      // Create referral record (unique constraint will guard duplicates)
      await this.db.referral.create({
        data: {
          inviterId: inviter.id,
          referalId: referalUser.id,
        },
      });
      this.logger.log(`Referral created: ${inviterTelegramId} -> ${referalUser.telegramId}`);

      // Count total successful referrals
      const total = await this.db.referral.count({ where: { inviterId: inviter.id } });

      // Extend premium if under limit
      if (total <= this.MAX_BONUS_USERS) {
        const now = new Date();
        const currentEnd =
          inviter.planEndsAt && inviter.planEndsAt > now ? inviter.planEndsAt : now;
        const newEnd = new Date(currentEnd.getTime() + this.WEEK_MS);

        await this.db.user.update({
          where: { id: inviter.id },
          data: {
            plan: Plan.PREMIUM,
            planEndsAt: newEnd,
          },
        });
      }

      // Notify inviter
      const inviterUI = getUIByLang(inviter.lang);
      const usernameOrName = referalUser.username
        ? `@${referalUser.username}`
        : referalUser.firstName || 'Пользователь';
      const message = inviterUI.COMMON?.NEW_REFERRAL
        ? inviterUI.COMMON.NEW_REFERRAL(usernameOrName)
        : `${usernameOrName} зарегистрировался по вашей ссылке! 🎉`;

      await this.bot.send({
        chatId: inviter.telegramId,
        response: message,
        saveHistory: false,
      });
    } catch (err) {
      // Do not crash the flow – just log
      this.logger.error('Error processing referral', err);
    }
  }
}
