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

/**
 * Monnaie par défaut de la ligne.
 *
 * La ligne dessert la Côte d'Ivoire : les montants sont en francs CFA, et
 * ils l'étaient déjà côté serveur et côté Dashboard Web. Seule
 * l'application mobile continuait d'écrire un « $ » en dur — ce qui donnait
 * un colis facturé 250 000 F CFA affiché « $250,000 » sur le téléphone du
 * client.
 */
export const DEFAULT_CURRENCY = 'XOF';

/**
 * Un montant, dans la monnaie où il a été calculé.
 *
 * La monnaie est un ARGUMENT et non une constante : c'est le barème du
 * serveur qui décide, et chaque tarification porte la sienne. Le jour où la
 * ligne ouvre une seconde destination avec une autre monnaie, rien ici n'a
 * à changer.
 *
 * `Intl` place le symbole et les séparateurs selon la langue : « 250 000 F CFA »
 * en français, « XOF 250,000 » en anglais. C'est ce que fait déjà le
 * Dashboard, et les deux doivent se lire pareil.
 */
export function formatCurrency(
  value: number,
  lang: Language = 'fr',
  currency: string = DEFAULT_CURRENCY,
): string {
  const code = currency && currency.trim() !== '' ? currency : DEFAULT_CURRENCY;

  try {
    return value.toLocaleString(LOCALES[lang], {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 0,
    });
  } catch {
    // Un code monnaie inconnu ferait lever `Intl`. Plutôt que de casser
    // l'écran, on affiche le nombre suivi du code tel quel.
    return `${formatNumber(value, lang, 0)} ${code}`;
  }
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
