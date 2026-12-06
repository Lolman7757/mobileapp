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
  if (message.includes('not_editable') || message.includes('not_cancellable')) return i18n.t('errors.notEditable');
  if (message.includes('coach_not_approved')) return i18n.t('errors.coachNotApproved');
  if (message.includes('starts_in_past')) return i18n.t('errors.startsInPast');
  if (message.includes('already_booked')) return i18n.t('errors.alreadyBooked');
  if (message.includes('training_full')) return i18n.t('errors.trainingFull');
  if (message.includes('cancel_deadline_passed')) return i18n.t('errors.cancelDeadlinePassed');
  if (message.includes('booking_not_active')) return i18n.t('errors.bookingNotActive');
  if (message.includes('not_bookable') || message.includes('not_found')) return i18n.t('errors.notBookable');
  if (message.includes('own_training')) return i18n.t('errors.ownTraining');
  if (message.includes('venue_has_bookings')) return i18n.t('errors.venueHasBookings');
  if (message.includes('has_bookings')) return i18n.t('errors.hasBookings');
  if (message.includes('capacity_below_booked')) return i18n.t('errors.capacityBelowBooked');
  if (message.includes('price_increase')) return i18n.t('errors.priceIncrease');
  if (message.includes('phone_required')) return i18n.t('errors.phoneRequired');
  if (message.includes('attendance_closed')) return i18n.t('errors.attendanceClosed');
  if (message.includes('Network request failed') || message.includes('Failed to fetch')) {
    return i18n.t('errors.network');
  }
  return i18n.t('errors.generic');
}
