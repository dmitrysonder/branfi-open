/*
  Warnings:

  - Added the required column `tokens` to the `usage` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "usage" ADD COLUMN     "tokens" INTEGER NOT NULL;
