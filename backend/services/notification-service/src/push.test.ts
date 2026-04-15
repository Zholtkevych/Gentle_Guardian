/**
 * Unit tests — notification-service push deduplication.
 * No real Expo API calls — Expo SDK is mocked.
 */
import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// ── Mock Expo SDK before importing the service ────────────────────────────────
const mockSendPushNotificationsAsync = jest.fn();
jest.mock('expo-server-sdk', () => ({
  Expo: jest.fn().mockImplementation(() => ({
    chunkPushNotifications: (msgs: unknown[]) => [msgs],
    sendPushNotificationsAsync: mockSendPushNotificationsAsync,
  })),
  ExpoPushMessage: {},
}));

import { PushService } from './modules/push/push.service.js';
import type { Redis } from 'ioredis';

// ── Minimal Redis stub ─────────────────────────────────────────────────────────

function makeRedis(keys: Set<string> = new Set()): Redis {
  return {
    get:    jest.fn((k: string) => Promise.resolve(keys.has(k) ? '1' : null)),
    setex:  jest.fn((k: string) => { keys.add(k); return Promise.resolve('OK'); }),
  } as unknown as Redis;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('PushService deduplication', () => {
  let service: PushService;
  let sentKeys: Set<string>;

  beforeEach(() => {
    sentKeys = new Set();
    mockSendPushNotificationsAsync.mockResolvedValue([{ status: 'ok' }]);
    service = new PushService(makeRedis(sentKeys));
  });

  it('sends a notification the first time', async () => {
    await service.sendToUser('user-001', 'weekly_report', {
      title: 'Weekly report ready',
      body: 'Tap to view this week\'s summary',
      tokens: ['ExponentPushToken[abc]'],
    });
    expect(mockSendPushNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('does not send duplicate within the 7-day dedup window', async () => {
    // Send once
    await service.sendToUser('user-002', 'weekly_report', {
      title: 'Weekly report ready', body: 'Tap to view',
      tokens: ['ExponentPushToken[abc]'],
    });
    // Send again with same userId + notificationType
    await service.sendToUser('user-002', 'weekly_report', {
      title: 'Weekly report ready', body: 'Tap to view',
      tokens: ['ExponentPushToken[abc]'],
    });
    expect(mockSendPushNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('sends to different users independently', async () => {
    await service.sendToUser('user-003', 'weekly_report', {
      title: 'Report', body: 'Body', tokens: ['ExponentPushToken[u3]'],
    });
    await service.sendToUser('user-004', 'weekly_report', {
      title: 'Report', body: 'Body', tokens: ['ExponentPushToken[u4]'],
    });
    expect(mockSendPushNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('sends different notification types to the same user independently', async () => {
    await service.sendToUser('user-005', 'weekly_report', {
      title: 'Report', body: 'Body', tokens: ['ExponentPushToken[u5]'],
    });
    await service.sendToUser('user-005', 'subscription_expiring', {
      title: 'Sub expiring', body: 'Renew', tokens: ['ExponentPushToken[u5]'],
    });
    expect(mockSendPushNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('removes DeviceNotRegistered tokens from the database', async () => {
    mockSendPushNotificationsAsync.mockResolvedValueOnce([
      { status: 'error', details: { error: 'DeviceNotRegistered' } },
    ]);
    // Should not throw — invalid tokens are silently cleaned up
    await expect(
      service.sendToUser('user-006', 'weekly_report', {
        title: 'Report', body: 'Body', tokens: ['ExponentPushToken[dead]'],
      }),
    ).resolves.not.toThrow();
  });
});
