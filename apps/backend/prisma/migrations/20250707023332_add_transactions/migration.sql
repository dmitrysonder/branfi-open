-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('NOWPAYMENTS', 'STRIPE', 'PAYPAL', 'BANK', 'OTHER');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('ONE_TIME', 'SUBSCRIPTION', 'REFUND', 'HOLD', 'PAYOUT');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('PENDING', 'WAITING', 'PAID', 'CONFIRMED', 'FAILED', 'CANCELLED', 'EXPIRED');

-- CreateTable
CREATE TABLE "transactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "provider" "PaymentProvider" NOT NULL,
    "type" "TransactionType" NOT NULL,
    "status" "TransactionStatus" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "payCurrency" TEXT,
    "payAmount" DECIMAL(18,8),
    "payAddress" TEXT,
    "transactionId" TEXT,
    "invoiceUrl" TEXT,
    "description" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "confirmedAt" TIMESTAMP(3),

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "transactions_userId_idx" ON "transactions"("userId");

-- CreateIndex
CREATE INDEX "transactions_provider_transactionId_idx" ON "transactions"("provider", "transactionId");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
