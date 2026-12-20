'use client';

import { useEffect } from 'react';
import { localeTag, LANGUAGE_STORAGE_KEY, type Language, isLanguage } from './i18n';
import { preference } from './preference';

const useChoice = preference<Language>(LANGUAGE_STORAGE_KEY, 'en', isLanguage);

export function useLanguage() {
  const [language, setLanguage] = useChoice();
  useEffect(() => {
    document.documentElement.lang = localeTag[language];
  }, [language]);
  return [language, () => setLanguage(language === 'en' ? 'hi' : 'en')] as const;
}
