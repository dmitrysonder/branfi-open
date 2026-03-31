/*
  Warnings:

  - You are about to drop the `BrokenSources` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "BrokenSources";

-- CreateTable
CREATE TABLE "broken_sources" (
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "broken_sources_pkey" PRIMARY KEY ("url")
);
