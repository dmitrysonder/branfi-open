/*
  Warnings:

  - You are about to drop the column `dailyLimit` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `premiumDays` on the `users` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "users" DROP COLUMN "dailyLimit",
DROP COLUMN "premiumDays",
ADD COLUMN     "planEndsAt" TIMESTAMP(3);
