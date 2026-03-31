/*
  Warnings:

  - Changed the type of `type` on the `sources` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('RSS', 'TG', 'SITE', 'REDDIT');

-- AlterTable
ALTER TABLE "sources" DROP COLUMN "type",
ADD COLUMN     "type" "SourceType" NOT NULL;

-- CreateIndex
CREATE INDEX "sources_type_idx" ON "sources"("type");
