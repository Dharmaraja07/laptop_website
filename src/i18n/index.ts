import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import ta from './ta.json';

const LOCALE_STORAGE_KEY = 'smarttech_locale';

const savedLocale =
  typeof window !== 'undefined' ? window.localStorage.getItem(LOCALE_STORAGE_KEY) : null;

const defaultLocale =
  savedLocale === 'ta' || savedLocale === 'en'
    ? savedLocale
    : (import.meta.env.VITE_DEFAULT_LOCALE as string) === 'ta'
      ? 'ta'
      : 'en';

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ta: { translation: ta },
  },
  lng: defaultLocale,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLocale(locale: 'en' | 'ta') {
  void i18n.changeLanguage(locale);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }
}

export default i18n;
