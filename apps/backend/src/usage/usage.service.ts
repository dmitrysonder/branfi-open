import { Injectable } from '@nestjs/common';
import { DbService } from '@src/db/db.service';
import { MODEL_PRICING, EModelNames } from '@src/ai/ai.types';

interface RecordUsageOptions {
  userId: string;
  requestType: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
}

@Injectable()
export class UsageService {
  constructor(private readonly db: DbService) {}

  /**
   * Calculate cost in USD for the given model and token counts.
   * All prices are expressed per ONE MILLION tokens as in the pricing table.
   */
  calculateCostUsd(model: string, tokensIn: number, tokensOut: number): number {
    const pricing = MODEL_PRICING[model as EModelNames];
    if (!pricing) {
      return 0;
    }

    const inputCost = (tokensIn / 1_000_000) * pricing.input;
    const outputCost = (tokensOut / 1_000_000) * pricing.output;
    return inputCost + outputCost;
  }

  /**
   * Persist usage statistics in the database.
   */
  async recordUsage({ userId, requestType, model, tokensIn, tokensOut }: RecordUsageOptions) {
    await this.db.usage.create({
      data: {
        userId,
        requestType,
        model,
        tokensIn,
        tokensOut,
        tokens: tokensIn + tokensOut,
      },
    });
  }

  /**
   * Returns total USD spend for the given user and period.
   * If no usage is found returns 0.
   */
  async getTotalUsdForUser(userId: string, from: Date): Promise<number> {
    const grouped = await this.db.usage.groupBy({
      by: ['model'],
      where: {
        userId,
        createdAt: {
          gte: from,
        },
      },
      _sum: {
        tokensIn: true,
        tokensOut: true,
      },
    });

    let totalUsd = 0;
    for (const item of grouped) {
      const tokensIn = item._sum?.tokensIn ?? 0;
      const tokensOut = item._sum?.tokensOut ?? 0;
      totalUsd += this.calculateCostUsd(item.model, tokensIn, tokensOut);
    }

    return totalUsd;
  }

  /**
   * Returns a map of requestType -> total USD spend **across all users**
   * for the period starting from the provided date until now.
   */
  async getCostsByRequestType(from: Date): Promise<Record<string, number>> {
    /*
     * We first aggregate tokens grouped by request type and model.
     * Then for each (requestType, model) pair we convert the spent tokens
     * to USD using the pricing table and accumulate totals per requestType.
     */

    const grouped = await this.db.usage.groupBy({
      by: ['requestType', 'model'],
      where: {
        createdAt: {
          gte: from,
        },
      },
      _sum: {
        tokensIn: true,
        tokensOut: true,
      },
    });

    const totals: Record<string, number> = {};

    for (const item of grouped) {
      const tokensIn = item._sum?.tokensIn ?? 0;
      const tokensOut = item._sum?.tokensOut ?? 0;

      const costUsd = this.calculateCostUsd(item.model, tokensIn, tokensOut);

      if (!totals[item.requestType]) {
        totals[item.requestType] = 0;
      }

      totals[item.requestType] += costUsd;
    }

    return totals;
  }
}
