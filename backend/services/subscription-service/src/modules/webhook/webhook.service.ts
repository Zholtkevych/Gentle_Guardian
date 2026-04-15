import type { PrismaClient } from '@prisma/client';
import type { Redis } from 'ioredis';
import type { IapEventsService } from '../iap-events/iap-events.service.js';

export class WebhookService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis,
    private readonly iapEventsService: IapEventsService,
  ) {}

  async handleApple(payload: unknown): Promise<void> {
    // Apple sends App Store Server Notifications v2 as a signed JWS payload
    // Verify and decode using @apple/app-store-server-library
    const { SignedDataVerifier, Environment } = await import('@apple/app-store-server-library');

    const verifier = new SignedDataVerifier([], true, Environment.SANDBOX, '');
    const notification = await verifier.verifyAndDecodeNotification(payload as string);

    const txInfo = notification.data?.signedTransactionInfo;
    if (!txInfo) return;

    const transaction = await verifier.verifyAndDecodeTransaction(txInfo);
    if (!transaction.originalTransactionId) return;

    const sub = await this.prisma.subscription.findFirst({
      where: { original_tx_id: transaction.originalTransactionId },
    });
    if (!sub) return;

    const newStatus = this.mapAppleSubtype(notification.subtype ?? '');
    const expiresAt = transaction.expiresDate ? new Date(transaction.expiresDate) : sub.expires_at;

    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { status: newStatus, expires_at: expiresAt },
    });

    await this.redis.del(`sub:${sub.user_id}`);

    await this.iapEventsService.record({
      userId: sub.user_id,
      eventName: `iap.subscription.${newStatus}`,
      store: 'apple',
      productId: sub.product_id,
      transactionId: transaction.transactionId ?? '',
      originalTxId: transaction.originalTransactionId,
      tierBefore: sub.status === 'active' ? 'premium' : 'free',
      tierAfter: newStatus === 'active' ? 'premium' : 'free',
      rawPayload: notification as unknown as object,
      occurredAt: new Date(),
    });
  }

  async handleGoogle(payload: unknown): Promise<void> {
    // Google Play Developer Notifications
    const notification = payload as {
      subscriptionNotification?: {
        notificationType: number;
        purchaseToken: string;
        subscriptionId: string;
      };
    };

    const subNotif = notification.subscriptionNotification;
    if (!subNotif) return;

    const sub = await this.prisma.subscription.findFirst({
      where: { original_tx_id: subNotif.purchaseToken },
    });
    if (!sub) return;

    const newStatus = this.mapGoogleNotificationType(subNotif.notificationType);

    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { status: newStatus },
    });

    await this.redis.del(`sub:${sub.user_id}`);
  }

  private mapAppleSubtype(subtype: string): string {
    const map: Record<string, string> = {
      INITIAL_BUY: 'active',
      RESUBSCRIBE: 'active',
      RENEWAL: 'active',
      CANCEL: 'cancelled',
      EXPIRED: 'expired',
      GRACE_PERIOD: 'grace_period',
    };
    return map[subtype] ?? 'active';
  }

  private mapGoogleNotificationType(type: number): string {
    // Google Play subscription notification types
    const map: Record<number, string> = {
      1: 'active',      // SUBSCRIPTION_RECOVERED
      2: 'active',      // SUBSCRIPTION_RENEWED
      3: 'cancelled',   // SUBSCRIPTION_CANCELED
      4: 'active',      // SUBSCRIPTION_PURCHASED
      5: 'active',      // SUBSCRIPTION_ON_HOLD (grace period)
      6: 'grace_period',
      12: 'expired',    // SUBSCRIPTION_EXPIRED
    };
    return map[type] ?? 'active';
  }
}
