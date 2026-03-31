import { Injectable, Logger } from '@nestjs/common';
import { DbService } from '@src/db/db.service';
import {
  PaymentRequest,
  PaymentProvider,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '@prisma/client';
import { UsersService } from '@src/users/users.service';
import { PaymentProviderStrategy } from './payment-provider.interface';
import { NowPaymentsProvider } from './providers/now-payments.provider';
import { ECurrencies, ENetworks } from './payments.types';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('PaymentsService');
  private readonly providers: Partial<Record<PaymentProvider, PaymentProviderStrategy>>;

  constructor(
    private readonly db: DbService,
    private readonly usersService: UsersService,
    nowPaymentsProvider: NowPaymentsProvider,
  ) {
    // Build providers map (add new providers here)
    this.providers = {
      [PaymentProvider.NOWPAYMENTS]: nowPaymentsProvider,
    };
  }

  /**
   * Creates internal payment request (order) for a subscription plan.
   * Optionally initiates external payment via provider (stub for now).
   */
  async createPaymentRequest(params: {
    userId: string;
    subscriptionPlanId: string;
    provider?: PaymentProvider;
    payCurrency: ECurrencies;
  }) {
    const {
      userId,
      subscriptionPlanId,
      provider = PaymentProvider.NOWPAYMENTS,
      payCurrency,
    } = params;

    const subscriptionPlan = await this.db.subscriptionPlan.findUnique({
      where: { id: subscriptionPlanId },
    });
    if (!subscriptionPlan) throw new Error('Subscription plan not found');

    // Snapshot the price to keep history even if plan price changes later
    const paymentRequest = await this.db.paymentRequest.create({
      data: {
        userId,
        subscriptionPlanId,
        provider,
        priceUsdCents: subscriptionPlan.priceUsdCents,
        payCurrency,
      },
    });

    const providerStrategy = this.providers[provider];
    if (!providerStrategy) {
      throw new Error(`Payment provider ${provider} not supported`);
    }

    // Delegate to provider strategy to actually create payment and update DB
    return await providerStrategy.createPayment(paymentRequest, subscriptionPlan, { payCurrency });
  }

  /**
   * Records external transaction update callback.
   * For successful payment it also extends user's premium subscription.
   * Note: Provider-specific mapping of statuses should be handled before calling this method.
   */
  async recordTransaction(params: {
    paymentRequestId: string;
    providerPaymentId?: string;
    status: TransactionStatus;
    type: TransactionType;
    provider: PaymentProvider;
    amountUsdCents: number;
    amountCrypto: number;
    currency: string;
    rawData?: unknown;
  }): Promise<Transaction> {
    const {
      paymentRequestId,
      providerPaymentId,
      status,
      type,
      provider,
      amountUsdCents,
      amountCrypto,
      currency,
      rawData,
    } = params;

    const data = {
      paymentRequestId,
      providerPaymentId: providerPaymentId?.toString(),
      status,
      type,
      provider,
      amountUsdCents,
      amountCrypto,
      currency,
      rawData: rawData as any,
    };

    const tx = await this.db.transaction.upsert({
      where: { providerPaymentId: providerPaymentId?.toString() },
      create: {
        ...data,
      },
      update: {
        type,
        status,
        amountUsdCents,
        amountCrypto,
        rawData: rawData as any,
      },
    });

    // If payment was made successfully -> grant subscription
    if (amountUsdCents > 0) {
      await this.grantSubscription(paymentRequestId, amountUsdCents);
    }

    return tx;
  }

  /**
   * Grants subscription to user after successful payment.
   * Ensures idempotency.
   */
  private async grantSubscription(paymentRequestId: string, amountUsdCents: number): Promise<void> {
    const paymentRequest = await this.db.paymentRequest.findUnique({
      where: { id: paymentRequestId },
      include: {
        subscriptionPlan: true,
      },
    });
    if (!paymentRequest) throw new Error('PaymentRequest not found');

    if (paymentRequest.status === TransactionStatus.FINISHED) {
      // Already processed
      return;
    }

    // Mark payment request as finished
    await this.db.paymentRequest.update({
      where: { id: paymentRequestId },
      data: { status: TransactionStatus.FINISHED },
    });

    const ratio = amountUsdCents / paymentRequest.priceUsdCents;
    const months = ratio * paymentRequest.subscriptionPlan.months;
    const days = Math.floor(months * 30);

    await this.usersService.extendPremium(paymentRequest.userId, days);
  }

  /**
   * Returns subscription plans filtered by months list (or all if undefined)
   */
  async getPlans(months?: number[]): Promise<import('@prisma/client').SubscriptionPlan[]> {
    return this.db.subscriptionPlan.findMany({
      where: months ? { months: { in: months } } : undefined,
      orderBy: { months: 'asc' },
    });
  }

  getCurrencyName(currency: string): string {
    const map = {
      USDTTRC20: 'USDT (TRC20)',
      USDTERC20: 'USDT (ERC20)',
      USDC: 'USDC (ERC20',
      USDTBSC: 'USDT (BEP20)',
      USDCBSC: 'USDC (BEP20)',
      USDCSOL: 'USDC (SOL20)',
      USDTSOL: 'USDT (SOL20)',
      TON: 'TON',
      BNB: 'BNB',
      ETH: 'ETH',
      TRX: 'TRX',
    };
    return map[currency] || currency;
  }

  getCurrencyNetwork(currency: string): ENetworks | undefined {
    const map = {
      USDTTRC20: ENetworks.TRON,
      USDTERC20: ENetworks.ETHEREUM,
      USDC: ENetworks.ETHEREUM,
      USDTBSC: ENetworks.BINANCE_SMART_CHAIN,
      USDCBSC: ENetworks.BINANCE_SMART_CHAIN,
      USDCSOL: ENetworks.SOLANA,
      USDTSOL: ENetworks.SOLANA,
      TON: ENetworks.TON,
      BNB: ENetworks.BINANCE_SMART_CHAIN,
      ETH: ENetworks.ETHEREUM,
      BTC: ENetworks.BTC,
      TRX: ENetworks.TRON,
    };
    return map[currency];
  }
}
