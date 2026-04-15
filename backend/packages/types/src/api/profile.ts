import { z } from 'zod';

export const AgeGroupSchema = z.enum(['toddler', 'child', 'preteen']);
export type AgeGroup = z.infer<typeof AgeGroupSchema>;

export const SensitivitySchema = z.enum(['low', 'medium', 'high']);
export type Sensitivity = z.infer<typeof SensitivitySchema>;

export const CreateProfileRequestSchema = z.object({
  name: z.string().min(1).max(50),
  age_group: AgeGroupSchema,
  distance_threshold_cm: z.number().int().min(60).max(150).default(100),
  eating_detection: z.boolean().default(false),
  sensitivity: SensitivitySchema.default('medium'),
});

export type CreateProfileRequest = z.infer<typeof CreateProfileRequestSchema>;

export const UpdateProfileRequestSchema = CreateProfileRequestSchema.partial().omit({
  name: true,
}).extend({
  name: z.string().min(1).max(50).optional(),
});

export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export interface ChildProfile {
  id: string;
  name: string;
  age_group: AgeGroup;
  distance_threshold_cm: number;
  eating_detection: boolean;
  sensitivity: Sensitivity;
  created_at: string;
}
