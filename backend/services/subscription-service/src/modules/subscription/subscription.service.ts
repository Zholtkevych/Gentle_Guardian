import { readFileSync } from 'fs';
import type { PrismaClient } from '@prisma/client';
import type { Redis } from 'ioredis';
import type {
  ValidateAppleReceiptRequest,
  ValidateGoogleReceiptRequest,
  SubscriptionResponse,
} from '@gentle-guardian/types';
import { ERROR_CODES } from '@gentle-guardian/types';
import { createHttpError } from '../../lib/http-error.js';
import type { IapEventsService } from '../iap-events/iap-events.service.js';

const SUB_CACHE_TTL_SECONDS = 3600; // 1 hour

export class SubscriptionService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis,
    private readonly iapEventsService: IapEventsService,
    private readonly appleConfig: {
      bundleId: string;
      issuerId: string;
      keyId: string;
      privateKeyPath: string;
    },
    private readonly googleConfig: {
      packageName: string;
      serviceAccountKeyPath: string;
    },
  ) {}

  async getStatus(userId: string): Promise<SubscriptionResponse | null> {
    const cacheKey = `sub:${userId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached) as SubscriptionResponse;

    const sub = await this.prisma.subscription.findFirst({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
    });

    if (!sub) return null;

    const result: SubscriptionResponse = {
      tier: sub.status === 'active' || sub.status === 'grace_period' ? 'premium' : 'free',
      status: sub.status as SubscriptionResponse['status'],
      product_id: sub.product_id,
      store: sub.store as 'apple' | 'google',
      expires_at: sub.expires_at.toISOString(),
    };

    await this.redis.setex(cacheKey, SUB_CACHE_TTL_SECONDS, JSON.stringify(result));
    return result;
  }

  async validateApple(
    userId: string,
    data: ValidateAppleReceiptRequest,
  ): Promise<SubscriptionResponse> {
    // Apple StoreKit 2 — decode the JWS signed transaction
    // The @apple/app-store-server-library verifies the signature against Apple's certificates
    const { AppStoreServerAPIClient, Environment, SignedDataVerifier } =
      await import('@apple/app-store-server-library');

    const privateKey = readFileSync(this.appleConfig.privateKeyPath, 'utf8');

    const client = new AppStoreServerAPIClient(
      privateKey,
      this.appleConfig.keyId,
      this.appleConfig.issuerId,
      this.appleConfig.bundleId,
      Environment.SANDBOX, // Switch to PRODUCTION based on NODE_ENV
    );

    const verifier = new SignedDataVerifier(
      [], // Apple root certificates (loaded by library)
      true,
      Environment.SANDBOX,
      this.appleConfig.bundleId,
    );

    const transaction = await verifier.verifyAndDecodeTransaction(data.jws_representation);

    if (!transaction.transactionId || !transaction.expiresDate) {
      throw createHttpError(422, 'Invalid Apple receipt', ERROR_CODES.RECEIPT_INVALID);
    }

    const expiresAt = new Date(transaction.expiresDate);

    await this.prisma.subscription.upsert({
      where: { original_tx_id: transaction.originalTransactionId ?? data.transaction_id },
      update: { status: 'active', expires_at: expiresAt, updated_at: new Date() },
      create: {
        user_id: userId,
        store: 'apple',
        product_id: data.product_id,
        original_tx_id: transaction.originalTransactionId ?? data.transaction_id,
        status: 'active',
        expires_at: expiresAt,
      },
    });

    await this.iapEventsService.record({
      userId,
      eventName: 'iap.subscription.purchased',
      store: 'apple',
      productId: data.product_id,
      transactionId: data.transaction_id,
      originalTxId: transaction.originalTransactionId,
      tierBefore: 'free',
      tierAfter: 'premium',
      rawPayload: transaction as unknown as object,
      occurredAt: new Date(),
    });

    // Invalidate sub cache
    await this.redis.del(`sub:${userId}`);

    return {
      tier: 'premium',
      status: 'active',
      product_id: data.product_id,
      store: 'apple',
      expires_at: expiresAt.toISOString(),
    };
  }

  async validateGoogle(
    userId: string,
    data: ValidateGoogleReceiptRequest,
  ): Promise<SubscriptionResponse> {
    const { google } = await import('googleapis');
    const serviceAccount = JSON.parse(
      readFileSync(this.googleConfig.serviceAccountKeyPath, 'utf8'),
    ) as object;

    const auth = new google.auth.GoogleAuth({
      credentials: serviceAccount,
      scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    });

    const androidPublisher = google.androidpublisher({ version: 'v3', auth });

    const { data: purchaseData } = await androidPublisher.purchases.subscriptionsv2.get({
      packageName: this.googleConfig.packageName,
      token: data.purchase_token,
    });

    if (!purchaseData.lineItems?.[0]?.expiryTime) {
      throw createHttpError(422, 'Invalid Google Play receipt', ERROR_CODES.RECEIPT_INVALID);
    }

    const expiresAt = new Date(purchaseData.lineItems[0].expiryTime);

    await this.prisma.subscription.upsert({
      where: { original_tx_id: data.purchase_token },
      update: { status: 'active', expires_at: expiresAt, updated_at: new Date() },
      create: {
        user_id: userId,
        store: 'google',
        product_id: data.product_id,
        original_tx_id: data.purchase_token,
        status: 'active',
        expires_at: expiresAt,
      },
    });

    await this.iapEventsService.record({
      userId,
      eventName: 'iap.subscription.purchased',
      store: 'google',
      productId: data.product_id,
      transactionId: data.purchase_token,
      tierBefore: 'free',
      tierAfter: 'premium',
      rawPayload: purchaseData as object,
      occurredAt: new Date(),
    });

    await this.redis.del(`sub:${userId}`);

    return {
      tier: 'premium',
      status: 'active',
      product_id: data.product_id,
      store: 'google',
      expires_at: expiresAt.toISOString(),
    };
  }
}
