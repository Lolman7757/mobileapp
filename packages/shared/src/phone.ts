// Номера Узбекистана: +998 и 9 цифр (код оператора + номер).
const UZ_PREFIX = '998';

/** Оставляет только 9 национальных цифр из любого ввода ("+998 90 123-45-67" → "901234567"). */
export function nationalDigits(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith(UZ_PREFIX) && digits.length > 9) digits = digits.slice(UZ_PREFIX.length);
  return digits.slice(0, 9);
}

export function isValidUzPhone(input: string): boolean {
  return /^\d{9}$/.test(nationalDigits(input));
}

/** Формат E.164 для Supabase Auth: "+998901234567". */
export function toE164(input: string): string {
  return `+${UZ_PREFIX}${nationalDigits(input)}`;
}

/** Маска для поля ввода: "90 123 45 67" (без +998). */
export function formatNational(input: string): string {
  const d = nationalDigits(input);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');
}

/** Для показа: "+998 90 123 45 67". Принимает и "998901234567" из БД. */
export function formatPhone(input: string | null | undefined): string {
  if (!input) return '';
  return `+${UZ_PREFIX} ${formatNational(input)}`;
}
