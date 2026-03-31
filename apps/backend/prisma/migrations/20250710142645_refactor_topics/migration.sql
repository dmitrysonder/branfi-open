/*
  Warnings:

  - You are about to drop the column `lastResponseAt` on the `topics` table. All the data in the column will be lost.
  - You are about to drop the column `mode` on the `topics` table. All the data in the column will be lost.
  - You are about to drop the column `schedule` on the `topics` table. All the data in the column will be lost.
  - You are about to drop the column `scheduleDay` on the `topics` table. All the data in the column will be lost.
  - You are about to drop the column `scheduleTime` on the `topics` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `topics` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "topics" DROP CONSTRAINT "topics_userId_fkey";

-- DropIndex
DROP INDEX "topics_userId_idx";

-- AlterTable
ALTER TABLE "topics" DROP COLUMN "lastResponseAt",
DROP COLUMN "mode",
DROP COLUMN "schedule",
DROP COLUMN "scheduleDay",
DROP COLUMN "scheduleTime",
DROP COLUMN "userId",
ADD COLUMN     "createdById" TEXT;

-- CreateTable
CREATE TABLE "topic_users" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "mode" "SendMode" NOT NULL DEFAULT 'DEMAND',
    "schedule" "SendSchedule",
    "scheduleDay" "ScheduleDay",
    "scheduleTime" TEXT,
    "lastResponseAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topic_users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "topic_users_userId_topicId_key" ON "topic_users"("userId", "topicId");

-- CreateIndex
CREATE INDEX "topics_createdById_idx" ON "topics"("createdById");

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_users" ADD CONSTRAINT "topic_users_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_users" ADD CONSTRAINT "topic_users_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
