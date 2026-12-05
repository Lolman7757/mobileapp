import type { AppLocale, CoachInput } from '@repo/shared';

import { supabase } from '@/lib/supabase';
import { publicAvatarUrl, uploadImage, type PickedImage } from '@/lib/upload';

type OnboardingPayload = {
  userId: string;
  role: 'client' | 'coach';
  firstName: string;
  lastName: string;
  locale: AppLocale;
  avatar: PickedImage | null;
  coach?: CoachInput & { certificate: PickedImage | null };
};

/** Загружает файлы и создает профиль одной транзакцией в БД (RPC complete_onboarding). */
export async function completeOnboarding(p: OnboardingPayload) {
  const avatarUrl = p.avatar ? publicAvatarUrl(await uploadImage('avatars', p.userId, p.avatar)) : null;
  const certificatePath = p.coach?.certificate
    ? await uploadImage('certificates', p.userId, p.coach.certificate)
    : null;

  const { error } = await supabase.rpc('complete_onboarding', {
    p_role: p.role,
    p_first_name: p.firstName,
    p_last_name: p.lastName,
    p_locale: p.locale,
    p_avatar_url: avatarUrl ?? undefined,
    p_experience_years: p.coach?.experienceYears,
    p_bio: p.coach?.bio,
    p_districts: p.coach?.districts,
    p_certificate_path: certificatePath ?? undefined,
  });
  if (error) throw error;
}
