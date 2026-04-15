import type { PrismaClient } from '@prisma/client';
import type { Queue } from 'bullmq';
import type { SubscriptionChangedJob } from '@gentle-guardian/events';
import type { UserTier } from '@gentle-guardian/types';

interface RecordIapEventParams {
  userId: string;
  eventName: string;
  store: 'apple' | 'google';
  productId: string;
  transactionId: string;
  originalTxId?: string;
  tierBefore: UserTier;
  tierAfter: UserTier;
  rawPayload: object;
  occurredAt: Date;
}

export class IapEventsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly notificationQueue: Queue<SubscriptionChangedJob>,
  ) {}

  async record(params: RecordIapEventParams): Promise<void> {
    await this.prisma.iapEvent.create({
      data: {
        user_id: params.userId,
        event_name: params.eventName,
        store: params.store,
        product_id: params.productId,
        transaction_id: params.transactionId,
        original_tx_id: params.originalTxId ?? null,
        tier_before: params.tierBefore,
        tier_after: params.tierAfter,
        raw_payload: params.rawPayload,
        occurred_at: params.occurredAt,
      },
    });

    // Enqueue push notification if tier changed
    if (params.tierBefore !== params.tierAfter) {
      const sub = await this.prisma.subscription.findFirst({
        where: { user_id: params.userId },
      });
      await this.notificationQueue.add('subscription.changed', {
        user_id: params.userId,
        product_id: params.productId,
        store: params.store,
        status: 'active',
        tier_before: params.tierBefore,
        tier_after: params.tierAfter,
        expires_at: sub?.expires_at.toISOString() ?? new Date().toISOString(),
      });
    }
  }
}
