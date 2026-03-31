-- AlterTable
ALTER TABLE "users" ALTER COLUMN "timezoneOffset" DROP NOT NULL,
ALTER COLUMN "timezoneOffset" DROP DEFAULT;
