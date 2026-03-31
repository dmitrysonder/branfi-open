-- CreateEnum
CREATE TYPE "SendSchedule" AS ENUM ('DAILY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "ScheduleDay" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY');

-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "schedule" "SendSchedule",
ADD COLUMN     "scheduleDay" "ScheduleDay",
ADD COLUMN     "scheduleTime" TEXT;
