import type { Parcel, Pricing } from '@/types/parcel';

/**
 * NORMALISATION D'UN COLIS VENU DE L'API COMMUNE
 *
 * Le serveur rend déjà le colis à la forme du modèle métier — les deux
 * produits décrivaient le même objet avant même qu'il n'existe en base. Une
 * seule chose diffère, et elle compte :
 *
 *   **un colis annoncé par un client n'a pas de tarification.**
 *
 * Ses mesures sont constatées à l'entrepôt ; tant qu'on ne les a pas, le
 * serveur renvoie `pricing: null` plutôt qu'un total calculé sur des
 * dimensions inconnues. C'est le bon choix côté serveur, mais l'interface,
 * elle, lit `parcel.pricing.total` à une quinzaine d'endroits — une liste,
 * un tableau de colisage, une ligne de paiement. Un `null` qui traverse
 * jusque-là ne donne pas un tiret : il fait tomber l'écran.
 *
 * On pose donc ici une tarification à zéro, une fois, à l'entrée. Les écrans
 * qui affichent un montant restent libres de montrer un tiret plutôt qu'un
 * « 0 » — un colis à recevoir n'est pas un colis gratuit — mais aucun ne
 * peut plus tomber.
 */

/** Tarification neutre d'un colis pas encore mesuré. */
function unpriced(mode: Parcel['mode']): Pricing {
  return {
    mode,
    unit: mode === 'air' ? 'kg' : 'cbm',
    measure: 0,
    unitRate: 0,
    baseAmount: 0,
    handlingFee: 0,
    discountPercent: 0,
    discountAmount: 0,
    computedTotal: 0,
    total: 0,
    // Le franc CFA, comme le reste du système. Ce colis n'a de toute
    // façon aucun montant : la monnaie ne sert qu'à ne pas laisser un
    // champ vide traverser jusqu'aux écrans.
    currency: 'XOF',
    // Aucune révision de barème ne s'applique : le colis n'a jamais été
    // tarifé. Zéro le dit mieux que la révision courante, qui laisserait
    // croire qu'un calcul a eu lieu.
    tariffRevision: 0,
    computedAt: '',
  };
}

/**
 * Vrai quand le colis n'a pas encore été tarifé.
 *
 * Sert aux écrans qui affichent un montant : ils montrent un tiret plutôt
 * qu'un zéro, qui se lirait « gratuit ».
 */
export function isUnpriced(parcel: Parcel): boolean {
  return parcel.status === 'awaiting' || parcel.pricing.measure === 0;
}

/** Un colis de l'API, rendu sûr à afficher. */
export function parcelFromApi(brut: unknown): Parcel {
  const colis = brut as Parcel & { pricing: Pricing | null };

  return {
    ...colis,
    pricing: colis.pricing ?? unpriced(colis.mode ?? 'sea'),
    photos: colis.photos ?? [],
    events: colis.events ?? [],
  };
}
