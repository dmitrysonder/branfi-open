import { UI_RU } from './locales/ru';
import { UI_EN } from './locales/en';

const locales: Record<string, typeof UI_RU> = {
  ru: UI_RU,
  en: UI_EN,
};

export function getUIByLang(lang: string) {
  return locales[lang] || UI_EN;
}
