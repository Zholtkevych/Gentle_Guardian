import Expo, { type ExpoPushMessage } from 'expo-server-sdk';
import type { Redis } from 'ioredis';
import type { SendPushJob } from '@gentle-guardian/events';

export class PushService {
  private readonly expo: Expo;

  constructor(
    accessToken: string,
    private readonly redis: Redis,
    private readonly dedupTtlSeconds: number,
  ) {
    this.expo = new Expo({ accessToken });
  }

  async send(job: SendPushJob, pushToken: string): Promise<boolean> {
    const dedupKey = `push:${job.user_id}:${job.notification_type}:sent`;

    // Prevent duplicate sends (e.g. weekly report sent twice)
    const alreadySent = await this.redis.get(dedupKey);
    if (alreadySent) return false;

    if (!Expo.isExpoPushToken(pushToken)) {
      console.warn(`Invalid Expo push token for user ${job.user_id}: ${pushToken}`);
      return false;
    }

    const message: ExpoPushMessage = {
      to: pushToken,
      sound: 'default',
      title: job.title,
      body: job.body,
      data: job.data ?? {},
    };

    const chunks = this.expo.chunkPushNotifications([message]);

    for (const chunk of chunks) {
      const tickets = await this.expo.sendPushNotificationsAsync(chunk);
      for (const ticket of tickets) {
        if (ticket.status === 'error') {
          if (ticket.details?.error === 'DeviceNotRegistered') {
            // Token is stale — the client should re-register on next app open
            console.warn(`DeviceNotRegistered for user ${job.user_id}`);
          }
        }
      }
    }

    await this.redis.setex(dedupKey, this.dedupTtlSeconds, '1');
    return true;
  }
}
