import type { PrismaClient } from '@prisma/client';
import type {
  CreateProfileRequest,
  UpdateProfileRequest,
  ChildProfile,
} from '@gentle-guardian/types';
import { ERROR_CODES } from '@gentle-guardian/types';
import { createHttpError } from '../../lib/http-error.js';

export class ProfileService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly freeTierMax: number,
    private readonly premiumTierMax: number,
  ) {}

  async list(userId: string): Promise<ChildProfile[]> {
    const profiles = await this.prisma.childProfile.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'asc' },
    });
    return profiles.map(this.toResponse);
  }

  async get(userId: string, profileId: string): Promise<ChildProfile> {
    const profile = await this.prisma.childProfile.findFirst({
      where: { id: profileId, user_id: userId },
    });
    if (!profile) {
      throw createHttpError(404, 'Profile not found', ERROR_CODES.NOT_FOUND);
    }
    return this.toResponse(profile);
  }

  async create(
    userId: string,
    tier: 'free' | 'premium',
    data: CreateProfileRequest,
  ): Promise<ChildProfile> {
    const existing = await this.prisma.childProfile.count({ where: { user_id: userId } });
    const limit = tier === 'premium' ? this.premiumTierMax : this.freeTierMax;

    if (existing >= limit) {
      throw createHttpError(
        403,
        `Profile limit reached (max ${limit} for ${tier} tier)`,
        ERROR_CODES.PROFILE_LIMIT,
      );
    }

    // Eating detection requires premium
    if (data.eating_detection && tier !== 'premium') {
      throw createHttpError(
        403,
        'Eating detection requires Premium tier',
        ERROR_CODES.TIER_REQUIRED,
      );
    }

    const profile = await this.prisma.childProfile.create({
      data: { user_id: userId, ...data },
    });

    return this.toResponse(profile);
  }

  async update(
    userId: string,
    profileId: string,
    tier: 'free' | 'premium',
    data: UpdateProfileRequest,
  ): Promise<ChildProfile> {
    const profile = await this.prisma.childProfile.findFirst({
      where: { id: profileId, user_id: userId },
    });
    if (!profile) {
      throw createHttpError(404, 'Profile not found', ERROR_CODES.NOT_FOUND);
    }

    if (data.eating_detection === true && tier !== 'premium') {
      throw createHttpError(403, 'Eating detection requires Premium tier', ERROR_CODES.TIER_REQUIRED);
    }

    const updated = await this.prisma.childProfile.update({
      where: { id: profileId },
      data,
    });

    return this.toResponse(updated);
  }

  async delete(userId: string, profileId: string): Promise<void> {
    const profile = await this.prisma.childProfile.findFirst({
      where: { id: profileId, user_id: userId },
    });
    if (!profile) {
      throw createHttpError(404, 'Profile not found', ERROR_CODES.NOT_FOUND);
    }
    await this.prisma.childProfile.delete({ where: { id: profileId } });
  }

  private toResponse(profile: {
    id: string;
    name: string;
    age_group: string;
    distance_threshold_cm: number;
    eating_detection: boolean;
    sensitivity: string;
    created_at: Date;
  }): ChildProfile {
    return {
      id: profile.id,
      name: profile.name,
      age_group: profile.age_group as ChildProfile['age_group'],
      distance_threshold_cm: profile.distance_threshold_cm,
      eating_detection: profile.eating_detection,
      sensitivity: profile.sensitivity as ChildProfile['sensitivity'],
      created_at: profile.created_at.toISOString(),
    };
  }
}
