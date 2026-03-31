/*
  Warnings:

  - The values [SITE] on the enum `SourceType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "SourceType_new" AS ENUM ('RSS', 'TG', 'REDDIT', 'GITHUB');
ALTER TABLE "sources" ALTER COLUMN "type" TYPE "SourceType_new" USING ("type"::text::"SourceType_new");
ALTER TYPE "SourceType" RENAME TO "SourceType_old";
ALTER TYPE "SourceType_new" RENAME TO "SourceType";
DROP TYPE "SourceType_old";
COMMIT;
