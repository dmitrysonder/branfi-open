-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "recommendedSources" TEXT[] DEFAULT ARRAY[]::TEXT[];
