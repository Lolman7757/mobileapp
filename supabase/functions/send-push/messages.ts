// Тексты push-уведомлений на языке получателя. Без зависимостей: тестируется и в Node, и в Deno.

export type Locale = 'ru' | 'uz';
export type NotificationKind =
  | 'booking_new'
  | 'booking_cancelled'
  | 'training_cancelled'
  | 'reminder'
  | 'coach_approved'
  | 'coach_rejected';

export type NotificationData = {
  training_id?: string;
  title?: string;
  starts_at?: string;
  venue?: string;
  reason?: string | null;
  client?: string;
};

export type PushContent = { title: string; body: string; url: string };

const pad = (n: number) => String(n).padStart(2, '0');

/** Дата "06.12" и время "18:00" в Ташкенте (UTC+5 круглый год). */
export function tashkentDateTime(iso: string): { date: string; time: string } {
  const d = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return {
    date: `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}`,
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  };
}

type Template = (d: Required<Pick<NotificationData, 'title' | 'venue' | 'client'>> & {
  date: string;
  time: string;
  reason: string;
}) => { title: string; body: string };

const TEXTS: Record<Locale, Record<NotificationKind, Template>> = {
  ru: {
    // Имя в заголовке, чтобы не согласовывать глагол по роду.
    booking_new: (d) => ({ title: `Новая запись: ${d.client}`, body: `«${d.title}», ${d.date} в ${d.time}.` }),
    booking_cancelled: (d) => ({ title: `Отмена записи: ${d.client}`, body: `«${d.title}», ${d.date} в ${d.time}.` }),
    training_cancelled: (d) => ({
      title: 'Тренировка отменена',
      body: `«${d.title}», ${d.date} в ${d.time}.${d.reason ? ` Причина: ${d.reason}` : ''}`,
    }),
    reminder: (d) => ({ title: 'Скоро тренировка', body: `«${d.title}» начнется в ${d.time}, ${d.venue}. Не опаздывайте!` }),
    coach_approved: () => ({ title: 'Анкета одобрена', body: 'Теперь вы можете публиковать тренировки.' }),
    coach_rejected: (d) => ({
      title: 'Анкета отклонена',
      body: `${d.reason ? `Причина: ${d.reason}. ` : ''}Исправьте данные в профиле, и анкета уйдет на повторную проверку.`,
    }),
  },
  uz: {
    booking_new: (d) => ({ title: `Yangi yozilish: ${d.client}`, body: `«${d.title}», ${d.date} soat ${d.time}.` }),
    booking_cancelled: (d) => ({
      title: `Yozilish bekor qilindi: ${d.client}`,
      body: `«${d.title}», ${d.date} soat ${d.time}.`,
    }),
    training_cancelled: (d) => ({
      title: "Mashg'ulot bekor qilindi",
      body: `«${d.title}», ${d.date} soat ${d.time}.${d.reason ? ` Sabab: ${d.reason}` : ''}`,
    }),
    reminder: (d) => ({
      title: "Mashg'ulot yaqinlashmoqda",
      body: `«${d.title}» soat ${d.time} da boshlanadi, ${d.venue}. Kechikmang!`,
    }),
    coach_approved: () => ({ title: 'Anketa tasdiqlandi', body: "Endi mashg'ulotlarni e'lon qilishingiz mumkin." }),
    coach_rejected: (d) => ({
      title: 'Anketa rad etildi',
      body: `${d.reason ? `Sabab: ${d.reason}. ` : ''}Profildagi ma'lumotlarni tuzating, anketa qayta tekshiriladi.`,
    }),
  },
};

export function renderNotification(kind: NotificationKind, data: NotificationData, locale: string): PushContent {
  const texts = TEXTS[locale === 'uz' ? 'uz' : 'ru'];
  const { date, time } = data.starts_at ? tashkentDateTime(data.starts_at) : { date: '', time: '' };
  const content = texts[kind]({
    title: data.title ?? '',
    venue: data.venue ?? '',
    client: data.client ?? '',
    reason: data.reason ?? '',
    date,
    time,
  });
  // По нажатию приложение открывает тренировку, а уведомления об анкете — главный экран.
  const url = data.training_id ? `/training/${data.training_id}` : '/';
  return { ...content, url };
}
