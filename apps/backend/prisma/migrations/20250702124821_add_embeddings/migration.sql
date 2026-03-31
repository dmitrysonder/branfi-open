-- AlterTable
ALTER TABLE "articles" ADD COLUMN     "summaryEmbedding" vector(1024);

-- AlterTable
ALTER TABLE "topics" ADD COLUMN     "promptEmbedding" vector(1024);
