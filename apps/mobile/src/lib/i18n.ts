import 'expo-sqlite/localStorage/install';

import type { AppLocale } from '@repo/shared';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ru from '@/locales/ru.json';
import uz from '@/locales/uz.json';

const STORAGE_KEY = 'locale';

function initialLocale(): AppLocale {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'uz' || saved === 'ru') return saved;
  return getLocales()[0]?.languageCode === 'uz' ? 'uz' : 'ru';
}

i18n.use(initReactI18next).init({
  resources: { ru: { translation: ru }, uz: { translation: uz } },
  lng: initialLocale(),
  fallbackLng: 'ru',
  interpolation: { escapeValue: false },
});

export function currentLocale(): AppLocale {
  return i18n.language === 'uz' ? 'uz' : 'ru';
}

export async function setLocale(locale: AppLocale) {
  localStorage.setItem(STORAGE_KEY, locale);
  await i18n.changeLanguage(locale);
}

export default i18n;
