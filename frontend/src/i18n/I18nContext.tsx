import React, { createContext, useContext, useEffect, useState } from 'react';
import { en } from './en';
import { ta } from './ta';
import type { SupportedLanguage, TranslationDictionary } from './types';

interface I18nContextValue {
  lang: SupportedLanguage;
  t: TranslationDictionary;
  setLang: (lang: SupportedLanguage) => void;
  toggleLang: () => void;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

const LANG_KEY = 'tm_ui_lang';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<SupportedLanguage>(() => {
    const saved = window.localStorage.getItem(LANG_KEY);
    return saved === 'ta' ? 'ta' : 'en';
  });

  const setLang = (next: SupportedLanguage) => {
    setLangState(next);
    window.localStorage.setItem(LANG_KEY, next);
    document.documentElement.lang = next;
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const toggleLang = () => setLang(lang === 'en' ? 'ta' : 'en');

  return (
    <I18nContext.Provider value={{ lang, t: lang === 'ta' ? ta : en, setLang, toggleLang }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
