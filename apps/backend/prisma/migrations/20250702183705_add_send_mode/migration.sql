-- CreateEnum
CREATE TYPE "SendMode" AS ENUM ('DEMAND', 'ASAP', 'SCHEDULE');

-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "mode" "SendMode" NOT NULL DEFAULT 'DEMAND';
