import { PrismaClient, Plan } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const minPrice = 1200; // cents
  const maxPrice = 9900; // cents
  const step = (maxPrice - minPrice) / (months.length - 1);

  for (const m of months) {
    const priceUsdCents = Math.round(minPrice + (m - 1) * step);
    const id = `m_premium_${m}`;
    await prisma.subscriptionPlan.upsert({
      where: {
        id,
      },
      update: {
        priceUsdCents,
      },
      create: {
        id,
        plan: Plan.PREMIUM,
        months: m,
        priceUsdCents,
      },
    });
  }

  console.log('Subscription plans seeded successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  }); 