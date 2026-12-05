export * from './districts.ts';
export * from './phone.ts';
export * from './validation.ts';
export type { Database, Json } from './database.types.ts';

import type { Database } from './database.types.ts';

type PublicSchema = Database['public'];
export type Profile = PublicSchema['Tables']['profiles']['Row'];
export type CoachProfile = PublicSchema['Tables']['coach_profiles']['Row'];
export type UserRole = PublicSchema['Enums']['user_role'];
export type CoachStatus = PublicSchema['Enums']['coach_status'];
export type AppLocale = PublicSchema['Enums']['app_locale'];
