import i18n from '@/lib/i18n';

type MaybeError = { code?: string; message?: string; status?: number } | null | undefined;

// Переводит ошибку Supabase в понятный пользователю текст.
export function errorText(error: MaybeError): string {
  const code = error?.code ?? '';
  const message = error?.message ?? '';
  if (code === 'otp_expired' || code === 'invalid_credentials') return i18n.t('errors.wrongCode');
  if (code.startsWith('over_') || error?.status === 429) return i18n.t('errors.tooMany');
  if (code === 'sms_send_failed' || code === 'hook_timeout') return i18n.t('errors.smsFailed');
  if (message.includes('already_onboarded')) return i18n.t('errors.alreadyOnboarded');
  if (message.includes('Network request failed') || message.includes('Failed to fetch')) {
    return i18n.t('errors.network');
  }
  return i18n.t('errors.generic');
}
