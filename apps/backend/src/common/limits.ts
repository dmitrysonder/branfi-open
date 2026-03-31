import { Plan } from '@prisma/client';

export const PLAN_LIMITS: Record<Plan, { topics: number; sources: number }> = {
  [Plan.FREE]: { topics: 1, sources: 5 },
  [Plan.PREMIUM]: { topics: 20, sources: 100 },
};

export function getPlanLimits(plan: Plan): { topics: number; sources: number } {
  return PLAN_LIMITS[plan];
}
