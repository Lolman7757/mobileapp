import { z } from 'zod';

// Ограничения совпадают с CHECK в таблице trainings.
export const TRAINING_TYPES = ['group', 'individual'] as const;
export const TRAINING_LEVELS = ['beginner', 'amateur', 'advanced'] as const;
export const AGE_GROUPS = ['kids', 'adults'] as const;
export const DURATIONS = [60, 90, 120] as const;

export const venueSchema = z.object({
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().min(3).max(200),
  district: z.string().min(1),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
});

export const trainingSchema = z
  .object({
    venueId: z.string().uuid(),
    title: z.string().trim().min(3).max(80),
    description: z.string().trim().max(1000),
    type: z.enum(TRAINING_TYPES),
    level: z.enum(TRAINING_LEVELS),
    ageGroup: z.enum(AGE_GROUPS),
    ageMin: z.number().int().min(4).max(80),
    ageMax: z.number().int().min(4).max(80),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    durationMin: z.number().int().min(30).max(240),
    capacity: z.number().int().min(1).max(100),
    priceUzs: z.number().int().min(0).max(10_000_000),
    repeatWeeks: z.number().int().min(1).max(12),
  })
  .refine((v) => v.ageMin <= v.ageMax, { path: ['ageMax'] })
  .refine((v) => v.type === 'group' || v.capacity === 1, { path: ['capacity'] });

export type VenueInput = z.infer<typeof venueSchema>;
export type TrainingInput = z.infer<typeof trainingSchema>;
