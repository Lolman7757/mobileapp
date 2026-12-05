// Районы Ташкента. Ключи совпадают с public.tashkent_districts() в БД.
export const TASHKENT_DISTRICTS = [
  { key: 'bektemir', uz: 'Bektemir', ru: 'Бектемир' },
  { key: 'chilonzor', uz: 'Chilonzor', ru: 'Чиланзар' },
  { key: 'mirobod', uz: 'Mirobod', ru: 'Мирабад' },
  { key: 'mirzo_ulugbek', uz: "Mirzo Ulug'bek", ru: 'Мирзо-Улугбек' },
  { key: 'olmazor', uz: 'Olmazor', ru: 'Алмазар' },
  { key: 'sergeli', uz: 'Sergeli', ru: 'Сергели' },
  { key: 'shayxontohur', uz: 'Shayxontohur', ru: 'Шайхантахур' },
  { key: 'uchtepa', uz: 'Uchtepa', ru: 'Учтепа' },
  { key: 'yakkasaroy', uz: 'Yakkasaroy', ru: 'Яккасарай' },
  { key: 'yangihayot', uz: 'Yangihayot', ru: 'Янгихаёт' },
  { key: 'yashnobod', uz: 'Yashnobod', ru: 'Яшнабад' },
  { key: 'yunusobod', uz: 'Yunusobod', ru: 'Юнусабад' },
] as const;

export type DistrictKey = (typeof TASHKENT_DISTRICTS)[number]['key'];

export const DISTRICT_KEYS = TASHKENT_DISTRICTS.map((d) => d.key) as [DistrictKey, ...DistrictKey[]];

export function districtLabel(key: string, locale: 'uz' | 'ru'): string {
  return TASHKENT_DISTRICTS.find((d) => d.key === key)?.[locale] ?? key;
}
