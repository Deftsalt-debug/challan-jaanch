'use client';

import { LANGUAGE_STORAGE_KEY, type Language, isLanguage } from './i18n';
import { preference } from './preference';

const useChoice = preference<Language>(LANGUAGE_STORAGE_KEY, 'en', isLanguage);

export function useLanguage() {
  const [language, setLanguage] = useChoice();
  return [language, () => setLanguage(language === 'en' ? 'hi' : 'en')] as const;
}
