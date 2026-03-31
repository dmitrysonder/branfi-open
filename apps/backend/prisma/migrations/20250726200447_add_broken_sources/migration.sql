-- CreateTable
CREATE TABLE "BrokenSources" (
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrokenSources_pkey" PRIMARY KEY ("url")
);
