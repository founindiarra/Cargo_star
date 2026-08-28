import type { Language } from '@/i18n/translations';

const LOCALES: Record<Language, string> = {
  fr: 'fr-FR',
  zh: 'zh-CN',
  en: 'en-GB',
};

export function formatDate(iso: string, lang: Language = 'fr'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(LOCALES[lang], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string, lang: Language = 'fr'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleDateString(LOCALES[lang], { day: '2-digit', month: 'short' })} · ${d.toLocaleTimeString(
    LOCALES[lang],
    { hour: '2-digit', minute: '2-digit' },
  )}`;
}

export function formatNumber(value: number, lang: Language = 'fr', decimals = 0): string {
  return value.toLocaleString(LOCALES[lang], {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCurrency(value: number, lang: Language = 'fr'): string {
  return `$${value.toLocaleString(LOCALES[lang], { maximumFractionDigits: 0 })}`;
}

export function formatCbm(value: number, lang: Language = 'fr'): string {
  return `${formatNumber(value, lang, 2)} m³`;
}

/** Nombre de jours restants (négatif si dépassé) */
export function daysUntil(iso: string, now = new Date()): number {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.ceil((d.getTime() - now.getTime()) / 86_400_000);
}
