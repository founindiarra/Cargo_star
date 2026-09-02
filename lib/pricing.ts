import type { Pricing, Tariffs, TransportMode } from '@/types/parcel';
import { unitForMode } from '@/types/parcel';

const round2 = (n: number) => Number(n.toFixed(2));

/** Tarif unitaire applicable selon le mode de transport */
export function rateFor(mode: TransportMode, tariffs: Tariffs): number {
  if (mode === 'air') return tariffs.airPerKg;
  if (mode === 'groupage') return tariffs.groupagePerCbm;
  return tariffs.seaPerCbm;
}

/**
 * Calcule la tarification d'un colis.
 * Maritime et groupage : volume en CBM × tarif au CBM.
 * Aérien : poids en kg × tarif au kilogramme.
 * La décomposition complète est conservée pour justifier le montant final.
 */
export function computePricing(params: {
  mode: TransportMode;
  cbm?: number;
  weightKg?: number;
  tariffs: Tariffs;
  /** Remise spécifique au client, remplace la remise globale si fournie */
  discountPercent?: number;
  discountReason?: string;
  computedBy?: string;
  now?: string;
}): Pricing {
  const { mode, tariffs } = params;
  const unit = unitForMode(mode);
  const measure = round2(Math.max(0, (unit === 'kg' ? params.weightKg : params.cbm) ?? 0));
  const unitRate = rateFor(mode, tariffs);
  const baseAmount = round2(measure * unitRate);
  const handlingFee = tariffs.handlingFee;

  const discountPercent =
    params.discountPercent !== undefined ? params.discountPercent : tariffs.globalDiscountPercent;
  const discountAmount = round2(((baseAmount + handlingFee) * discountPercent) / 100);
  const computedTotal = round2(Math.max(0, baseAmount + handlingFee - discountAmount));

  return {
    mode,
    unit,
    measure,
    unitRate,
    baseAmount,
    handlingFee,
    discountPercent,
    discountAmount,
    discountReason: params.discountReason,
    computedTotal,
    total: computedTotal,
    // La monnaie du BARÈME, jamais une constante : la ligne dessert la
    // Côte d'Ivoire en francs CFA, et un montant calculé au tarif du
    // serveur doit porter la monnaie de ce serveur.
    currency: tariffs.currency,
    tariffRevision: tariffs.revision,
    computedAt: params.now ?? new Date().toISOString(),
    computedBy: params.computedBy,
  };
}

/** Applique une remise spécifique en conservant la trace du calcul d'origine */
export function applyDiscount(
  pricing: Pricing,
  discountPercent: number,
  reason: string,
  by: string,
  now = new Date().toISOString(),
): Pricing {
  const discountAmount = round2(((pricing.baseAmount + pricing.handlingFee) * discountPercent) / 100);
  const computedTotal = round2(Math.max(0, pricing.baseAmount + pricing.handlingFee - discountAmount));
  return {
    ...pricing,
    discountPercent,
    discountAmount,
    discountReason: reason,
    computedTotal,
    // Une remise annule un éventuel prix forcé antérieur
    manualTotal: undefined,
    manualReason: undefined,
    manualBy: undefined,
    total: computedTotal,
    computedAt: now,
    computedBy: by,
  };
}

/** Force le prix final ; le calcul d'origine reste consultable */
export function overrideTotal(
  pricing: Pricing,
  manualTotal: number,
  reason: string,
  by: string,
  now = new Date().toISOString(),
): Pricing {
  const value = round2(Math.max(0, manualTotal));
  return {
    ...pricing,
    manualTotal: value,
    manualReason: reason,
    manualBy: by,
    total: value,
    computedAt: now,
  };
}

/** Retire le prix forcé et revient au montant calculé */
export function clearOverride(pricing: Pricing): Pricing {
  return {
    ...pricing,
    manualTotal: undefined,
    manualReason: undefined,
    manualBy: undefined,
    total: pricing.computedTotal,
  };
}

/** Lignes d'explication du montant final, prêtes à être affichées ou imprimées */
export function pricingBreakdown(pricing: Pricing): {
  key: string;
  amount: number;
  emphasis?: 'total' | 'discount';
}[] {
  const lines: { key: string; amount: number; emphasis?: 'total' | 'discount' }[] = [
    { key: 'base', amount: pricing.baseAmount },
  ];
  if (pricing.handlingFee > 0) lines.push({ key: 'handling', amount: pricing.handlingFee });
  if (pricing.discountAmount > 0)
    lines.push({ key: 'discount', amount: -pricing.discountAmount, emphasis: 'discount' });
  if (pricing.manualTotal !== undefined) {
    lines.push({ key: 'computed', amount: pricing.computedTotal });
    lines.push({ key: 'manual', amount: pricing.manualTotal, emphasis: 'total' });
  } else {
    lines.push({ key: 'total', amount: pricing.total, emphasis: 'total' });
  }
  return lines;
}
