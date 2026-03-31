-- CreateEnum
CREATE TYPE "ArticleType" AS ENUM ('POST', 'NEWS', 'ARTICLE');

-- AlterTable
ALTER TABLE "articles" ADD COLUMN     "scoring" JSONB,
ADD COLUMN     "type" "ArticleType" NOT NULL DEFAULT 'POST';
