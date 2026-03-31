/*
  Warnings:

  - You are about to drop the column `publishedAt` on the `articles` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `articles` table. All the data in the column will be lost.
  - You are about to drop the column `topicId` on the `sources` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `sources` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `topics` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `topics` table. All the data in the column will be lost.
  - You are about to drop the `article_to_source` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[url]` on the table `articles` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[url]` on the table `sources` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `sourceId` to the `articles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `timestamp` to the `articles` table without a default value. This is not possible if the table is not empty.
  - Added the required column `url` to the `articles` table without a default value. This is not possible if the table is not empty.
  - Made the column `content` on table `articles` required. This step will fail if there are existing NULL values in that column.
  - Changed the type of `type` on the `sources` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Added the required column `prompt` to the `topics` table without a default value. This is not possible if the table is not empty.
  - Added the required column `title` to the `topics` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "article_to_source" DROP CONSTRAINT "article_to_source_articleId_fkey";

-- DropForeignKey
ALTER TABLE "article_to_source" DROP CONSTRAINT "article_to_source_sourceId_fkey";

-- DropForeignKey
ALTER TABLE "sources" DROP CONSTRAINT "sources_topicId_fkey";

-- DropForeignKey
ALTER TABLE "topics" DROP CONSTRAINT "topics_userId_fkey";

-- DropIndex
DROP INDEX "articles_publishedAt_idx";

-- DropIndex
DROP INDEX "sources_topicId_idx";

-- DropIndex
DROP INDEX "sources_topicId_url_key";

-- AlterTable
ALTER TABLE "articles" DROP COLUMN "publishedAt",
DROP COLUMN "updatedAt",
ADD COLUMN     "sourceId" TEXT NOT NULL,
ADD COLUMN     "timestamp" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "url" TEXT NOT NULL,
ALTER COLUMN "content" SET NOT NULL;

-- AlterTable
ALTER TABLE "sources" DROP COLUMN "topicId",
DROP COLUMN "updatedAt",
ADD COLUMN     "name" TEXT,
DROP COLUMN "type",
ADD COLUMN     "type" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "topics" DROP COLUMN "name",
DROP COLUMN "updatedAt",
ADD COLUMN     "prompt" TEXT NOT NULL,
ADD COLUMN     "title" TEXT NOT NULL;

-- DropTable
DROP TABLE "article_to_source";

-- DropEnum
DROP TYPE "SourceType";

-- CreateTable
CREATE TABLE "topic_sources" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topic_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topic_articles" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "promptScore" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topic_articles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "topic_sources_topicId_sourceId_key" ON "topic_sources"("topicId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "topic_articles_topicId_articleId_key" ON "topic_articles"("topicId", "articleId");

-- CreateIndex
CREATE UNIQUE INDEX "articles_url_key" ON "articles"("url");

-- CreateIndex
CREATE INDEX "articles_timestamp_idx" ON "articles"("timestamp");

-- CreateIndex
CREATE INDEX "articles_sourceId_idx" ON "articles"("sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "sources_url_key" ON "sources"("url");

-- CreateIndex
CREATE INDEX "sources_type_idx" ON "sources"("type");

-- AddForeignKey
ALTER TABLE "topics" ADD CONSTRAINT "topics_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_sources" ADD CONSTRAINT "topic_sources_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_sources" ADD CONSTRAINT "topic_sources_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_articles" ADD CONSTRAINT "topic_articles_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_articles" ADD CONSTRAINT "topic_articles_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "articles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
