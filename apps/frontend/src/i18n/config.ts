import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import type { Translations } from './types';

import en from './locales/en.json';
import enSimple from './locales/en-simple.json';
import ru from './locales/ru.json';
import ruSimple from './locales/ru-simple.json';
import fr from './locales/fr.json';
import frSimple from './locales/fr-simple.json';
import id from './locales/id.json';
import idSimple from './locales/id-simple.json';
import pt from './locales/pt.json';
import ptSimple from './locales/pt-simple.json';
import vi from './locales/vi.json';
import viSimple from './locales/vi-simple.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    returnNull: false;
    defaultNS: false;
    resources: {
      en: Translations;
      'en-simple': Translations;
      ru: Translations;
      'ru-simple': Translations;
      fr: Translations;
      'fr-simple': Translations;
      id: Translations;
      'id-simple': Translations;
      pt: Translations;
      'pt-simple': Translations;
      vi: Translations;
      'vi-simple': Translations;
    };
  }
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      'en-simple': { translation: enSimple },
      ru: { translation: ru },
      'ru-simple': { translation: ruSimple },
      fr: { translation: fr },
      'fr-simple': { translation: frSimple },
      id: { translation: id },
      'id-simple': { translation: idSimple },
      pt: { translation: pt },
      'pt-simple': { translation: ptSimple },
      vi: { translation: vi },
      'vi-simple': { translation: viSimple },
    },
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    returnNull: false,
  });

export default i18n; 