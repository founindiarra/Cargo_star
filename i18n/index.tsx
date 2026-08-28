import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import {
  LANGUAGES,
  translations,
  type Language,
  type TranslationKey,
} from '@/i18n/translations';

export { LANGUAGES };
export type { Language, TranslationKey };

/** Champ localisé porté par les données mockées */
export type Localized = { fr: string; zh: string; en: string };

type I18nValue = {
  lang: Language;
  setLang: (lang: Language) => void;
  /** Traduit une clé, avec interpolation simple `{name}` */
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  /** Résout un champ localisé provenant des données */
  L: (value: Localized) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  children,
  initialLang = 'fr',
}: {
  children: React.ReactNode;
  initialLang?: Language;
}) {
  const [lang, setLang] = useState<Language>(initialLang);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      const raw = translations[lang][key] ?? translations.fr[key] ?? key;
      if (!vars) return raw;
      return Object.keys(vars).reduce(
        (acc, k) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k])),
        raw,
      );
    },
    [lang],
  );

  const L = useCallback((value: Localized) => value?.[lang] ?? value?.fr ?? '', [lang]);

  const value = useMemo<I18nValue>(() => ({ lang, setLang, t, L }), [lang, t, L]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n doit être utilisé à l’intérieur de <I18nProvider>');
  return ctx;
}
