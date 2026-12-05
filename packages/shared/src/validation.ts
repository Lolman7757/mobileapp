import { z } from 'zod';
import { DISTRICT_KEYS } from './districts.ts';

// Ограничения совпадают с CHECK-ограничениями в БД.
export const nameSchema = z.string().trim().min(1).max(50);

export const profileSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
});

export const coachSchema = z.object({
  experienceYears: z.coerce.number().int().min(0).max(60),
  bio: z.string().trim().min(10).max(1000),
  districts: z.array(z.enum(DISTRICT_KEYS)).min(1).max(12),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type CoachInput = z.infer<typeof coachSchema>;
