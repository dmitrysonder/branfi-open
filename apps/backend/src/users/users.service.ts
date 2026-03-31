import { Injectable } from '@nestjs/common';
import { DbService } from '@src/db/db.service';
import { User, Plan, Usage } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly db: DbService) {}

  async create(
    data: Pick<User, 'telegramId' | 'lang' | 'username' | 'firstName' | 'lastName'>,
  ): Promise<User> {
    const now = new Date();
    const planEndsAt = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000); // +3 days premium
    return this.db.user.create({
      data: {
        ...data,
        plan: Plan.PREMIUM,
        planStartsAt: now,
        planEndsAt,
      },
    });
  }

  async findAll(): Promise<User[]> {
    return this.db.user.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string) {
    return this.db.user.findUnique({
      where: { id },
      include: {
        topics: true,
        usage: true,
      },
    });
  }

  async findByTelegramId(telegramId: string) {
    return this.db.user.findUnique({
      where: { telegramId },
      include: {
        topics: true,
        usage: true,
      },
    });
  }

  async findByTelegramIdWithTopics(telegramId: string) {
    return this.db.user.findUnique({
      where: { telegramId },
      include: {
        topics: {
          include: {
            topic: true,
          },
        },
        usage: true,
      },
    });
  }

  async update(id: string, data: Partial<Omit<User, 'id' | 'telegramId'>>): Promise<User> {
    return this.db.user.update({
      where: { id },
      data,
    });
  }

  async findUsersByPlan(plan: Plan): Promise<User[]> {
    return this.db.user.findMany({
      where: { plan },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Extend user's premium subscription by given number of days
   */
  async extendPremium(id: string, days: number): Promise<User> {
    const user = await this.db.user.findUnique({ where: { id } });
    if (!user) throw new Error('User not found');

    const now = new Date();
    const currentEnd = user.planEndsAt && user.planEndsAt > now ? user.planEndsAt : now;
    const newEnd = new Date(currentEnd.getTime());
    newEnd.setDate(newEnd.getDate() + days);

    const updateData: any = {
      plan: Plan.PREMIUM,
      planEndsAt: newEnd,
    };

    // Если план когда-то истёк (planEndsAt в прошлом) или planStartsAt < now - WINDOW
    if (!user.planStartsAt || (user.planEndsAt && user.planEndsAt < now)) {
      updateData.planStartsAt = now;
    }

    return this.db.user.update({
      where: { id },
      data: updateData,
    });
  }
}
