/** 150000 → "150 000" (разделитель тысяч — неразрывный пробел). */
export function formatAmount(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Цена с валютой: "150 000 сум" / "150 000 so'm", 0 → null (бесплатно, текст решает UI). */
export function formatPrice(value: number, locale: 'uz' | 'ru'): string {
  return `${formatAmount(value)} ${locale === 'uz' ? "so'm" : 'сум'}`;
}

/** Из пользовательского ввода "150 000" → 150000. */
export function parseAmount(input: string): number | null {
  const digits = input.replace(/\D/g, '');
  return digits ? Number(digits) : null;
}
