/*
  Warnings:

  - A unique constraint covering the columns `[providerPaymentId]` on the table `transactions` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "transactions_providerPaymentId_key" ON "transactions"("providerPaymentId");
