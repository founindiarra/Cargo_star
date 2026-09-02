/**
 * Modèle métier CARGO STAR — colis, cycle de vie, tarification, paiement.
 * Application front-end : aucune persistance serveur, l'état vit dans le store.
 */

export type Localized = { fr: string; zh: string; en: string };

/* ------------------------------------------------------------------ */
/*  Cycle de vie du colis — 5 étapes                                   */
/* ------------------------------------------------------------------ */

/**
 * 1. preparation — facultative : sautée lorsque l'agence ne prépare pas le colis.
 * 2. received    — pris en charge à l'entrepôt / en agence, envoi programmable.
 * 3. departed    — départ confirmé depuis la Chine / le lieu d'origine.
 * 4. arrived     — arrivé dans la ville de destination (Abidjan, Bamako, Dakar…).
 * 5. collected   — remis au destinataire.
 */
export type ParcelStatus =
  /**
   * Étape zéro, réservée aux colis annoncés par un client depuis
   * l'application : il dit ce qu'il a commandé, le colis existe dans son
   * suivi, mais rien n'est encore entre nos mains. L'agent le fait passer
   * en « received » quand il le constate à l'entrepôt.
   *
   * Elle ne s'insère dans la frise que pour ces colis-là : un colis
   * enregistré par un agent garde les cinq étapes, inchangées.
   */
  | 'awaiting'
  | 'preparation'
  | 'received'
  | 'departed'
  | 'arrived'
  | 'collected';

/** Ordre canonique du cycle de vie */
export const LIFECYCLE: ParcelStatus[] = [
  'preparation',
  'received',
  'departed',
  'arrived',
  'collected',
];

/**
 * Le cycle complet, étape zéro comprise.
 *
 * `LIFECYCLE` reste à cinq étapes : c'est la frise, celle qui s'affiche sur
 * la fiche d'un colis, et « À recevoir » ne concerne que les colis annoncés
 * par un client.
 *
 * `ALL_STATUSES` sert là où il faut ÉNUMÉRER les états possibles — les
 * filtres et les compteurs du Dashboard. L'agent doit pouvoir isoler les
 * colis qu'il n'a pas encore reçus ; les omettre de la liste des filtres les
 * rendrait introuvables autrement qu'en faisant défiler tout le reste.
 *
 * Miroir de `Lifecycle::allStatuses()` côté serveur.
 */
export const ALL_STATUSES: ParcelStatus[] = ['awaiting', ...LIFECYCLE];

/** Étape à partir de laquelle le suivi commence lorsque la préparation est sautée */
export const FIRST_MANDATORY_STATUS: ParcelStatus = 'received';

export function lifecycleFor(
  preparationSkipped: boolean,
  declaredByClient = false,
): ParcelStatus[] {
  const cycle = preparationSkipped ? LIFECYCLE.slice(1) : LIFECYCLE;

  return declaredByClient ? (['awaiting', ...cycle] as ParcelStatus[]) : cycle;
}

export function statusIndex(status: ParcelStatus): number {
  return LIFECYCLE.indexOf(status);
}

/** Étape suivante possible, ou null si le colis est retiré */
export function nextStatus(status: ParcelStatus): ParcelStatus | null {
  /*
   * Un colis « À recevoir » a une suite, même s'il ne figure pas dans
   * `LIFECYCLE` : il attend précisément d'être constaté à l'entrepôt.
   * Sans ce cas, `statusIndex` rend -1, aucune action ne s'affiche sur la
   * fiche agent, et le colis annoncé reste bloqué là pour toujours.
   *
   * C'est bien « Réception » et non « Préparation » : la préparation est
   * facultative, et un colis qui arrive de Chine chez nous est d'abord reçu.
   */
  if (status === 'awaiting') return FIRST_MANDATORY_STATUS;

  const i = statusIndex(status);
  return i >= 0 && i < LIFECYCLE.length - 1 ? LIFECYCLE[i + 1] : null;
}

/* ------------------------------------------------------------------ */
/*  Transport et mesure                                                */
/* ------------------------------------------------------------------ */

export type TransportMode = 'sea' | 'air' | 'groupage';

/** Maritime et groupage facturés au CBM, aérien facturé au kilogramme */
export type PricingUnit = 'cbm' | 'kg';

export function unitForMode(mode: TransportMode): PricingUnit {
  return mode === 'air' ? 'kg' : 'cbm';
}

/* ------------------------------------------------------------------ */
/*  Destinataire                                                       */
/* ------------------------------------------------------------------ */

/**
 * Deux cas prévus par le cahier des charges :
 *  - 'account' : le destinataire possède un compte CARGO STAR, le colis est
 *    automatiquement rattaché à son profil et visible dans son espace ;
 *  - 'guest'   : pas de compte, une référence de suivi unique est générée
 *    et communiquée au destinataire.
 */
export interface Recipient {
  kind: 'account' | 'guest';
  /** Identifiant du compte CARGO STAR lorsqu'il existe (ex. CS-CLI-0042) */
  accountId?: string;
  name: string;
  phone: string;
  email?: string;
  city: string;
  country: string;
}

/* ------------------------------------------------------------------ */
/*  Historique                                                         */
/* ------------------------------------------------------------------ */

export interface ParcelEvent {
  id: string;
  status: ParcelStatus;
  /** Date effective de l'étape (ISO) */
  date: string;
  /** Horodatage de l'enregistrement dans le système (ISO) */
  recordedAt: string;
  agencyId: string;
  agentId?: string;
  agentName?: string;
  note?: string;
  /** Renseigné à la réception : date d'envoi programmée */
  scheduledDeparture?: string;
  /** Vrai lorsque l'étape a été appliquée via une opération groupée */
  viaBatch?: boolean;
  /** Vrai lorsque l'étape a été déclenchée par un scan de QR Code */
  viaScan?: boolean;
}

/* ------------------------------------------------------------------ */
/*  Tarification                                                       */
/* ------------------------------------------------------------------ */

export interface Tariffs {
  /** Tarif maritime au CBM */
  seaPerCbm: number;
  /** Tarif groupage au CBM */
  groupagePerCbm: number;
  /** Tarif aérien au kilogramme */
  airPerKg: number;
  /** Frais de dossier fixes appliqués à chaque colis */
  handlingFee: number;
  /** Remise globale appliquée à toutes les nouvelles tarifications (%) */
  globalDiscountPercent: number;
  /**
   * La monnaie du barème, telle que le serveur la donne.
   *
   * Elle était figée à `'USD'` — un type littéral, donc impossible à
   * changer sans que le compilateur ne refuse. La ligne dessert désormais
   * la Côte d'Ivoire en francs CFA, et c'est le serveur qui décide : la
   * figer ici obligeait l'application à afficher des dollars quel que soit
   * le barème réellement appliqué.
   */
  currency: string;
  /** Incrémenté à chaque modification, tracé dans chaque tarification */
  revision: number;
  /** Nul tant que le barème n'a pas encore été chargé */
  updatedAt: string | null;
  updatedBy?: string | null;
}

/**
 * Décomposition conservée pour chaque colis afin de pouvoir expliquer
 * précisément comment le montant final a été obtenu.
 */
export interface Pricing {
  mode: TransportMode;
  unit: PricingUnit;
  /** Volume en CBM ou poids en kg selon le mode */
  measure: number;
  /** Tarif unitaire appliqué au moment du calcul */
  unitRate: number;
  /** measure × unitRate */
  baseAmount: number;
  handlingFee: number;
  /** Remise appliquée (globale ou spécifique au client) */
  discountPercent: number;
  discountAmount: number;
  discountReason?: string;
  /** baseAmount + handlingFee − discountAmount */
  computedTotal: number;
  /** Prix final forcé manuellement par un administrateur autorisé */
  manualTotal?: number;
  manualReason?: string;
  manualBy?: string;
  /** Montant réellement dû : manualTotal ?? computedTotal */
  total: number;
  /** Monnaie du montant — celle du barème au moment du calcul */
  currency: string;
  tariffRevision: number;
  computedAt: string;
  computedBy?: string;
}

/* ------------------------------------------------------------------ */
/*  Paiement                                                           */
/* ------------------------------------------------------------------ */

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

export type PaymentMethod = 'cash' | 'mobile_money' | 'transfer' | 'card';

export interface PaymentEntry {
  id: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  agentId?: string;
  agentName?: string;
  reference?: string;
}

export interface Payment {
  /** Montant dû, recopié de Pricing.total */
  total: number;
  paidAmount: number;
  /** total − paidAmount, jamais négatif */
  balance: number;
  status: PaymentStatus;
  entries: PaymentEntry[];
}

export function paymentStatusOf(total: number, paidAmount: number): PaymentStatus {
  if (paidAmount <= 0) return 'unpaid';
  if (paidAmount + 0.001 >= total) return 'paid';
  return 'partial';
}

export function buildPayment(total: number, entries: PaymentEntry[]): Payment {
  const paidAmount = Number(entries.reduce((s, e) => s + e.amount, 0).toFixed(2));
  const balance = Number(Math.max(0, total - paidAmount).toFixed(2));
  return { total, paidAmount, balance, status: paymentStatusOf(total, paidAmount), entries };
}

/* ------------------------------------------------------------------ */
/*  Colis                                                              */
/* ------------------------------------------------------------------ */

export interface Parcel {
  id: string;
  /** Référence unique CARGO STAR, encodée dans le QR Code — ex. CS-2026-8F3K2Q */
  reference: string;
  /**
   * Code de suivi remis au destinataire sans compte. Identique à `reference`
   * pour les destinataires disposant d'un compte (le colis apparaît alors
   * automatiquement dans leur espace).
   */
  trackingCode: string;

  /** Nom du produit — facultatif */
  productName?: string;
  /** Description de la marchandise — obligatoire */
  description: string;
  quantity: number;
  /** Coût / valeur déclarée de la marchandise (USD) */
  declaredCost: number;
  /** Photos du produit (URI locales fournies par la caméra ou la galerie) */
  photos: string[];

  recipient: Recipient;
  senderName: string;
  originAgencyId: string;
  destinationAgencyId: string;

  mode: TransportMode;
  /** Volume en CBM — maritime et groupage */
  cbm?: number;
  /** Poids en kg — aérien */
  weightKg?: number;

  status: ParcelStatus;
  /** Vrai lorsque l'agence n'a pas préparé le colis : le suivi démarre à la réception */
  preparationSkipped: boolean;
  /**
   * Vrai lorsque le colis a été annoncé par le client depuis l'application.
   * C'est ce qui fait apparaître l'étape « À recevoir » devant la frise —
   * et seulement pour ces colis-là.
   */
  declaredByClient?: boolean;
  events: ParcelEvent[];

  pricing: Pricing;
  payment: Payment;

  /** Expédition / lot de rattachement, support du traitement groupé */
  shipmentId?: string;

  createdAt: string;
  createdBy?: string;
}

/** Date enregistrée pour une étape donnée, ou null si non atteinte */
export function dateOf(parcel: Parcel, status: ParcelStatus): string | null {
  const event = parcel.events.find((e) => e.status === status);
  return event ? event.date : null;
}

export function isDone(parcel: Parcel, status: ParcelStatus): boolean {
  return parcel.events.some((e) => e.status === status);
}

/* ------------------------------------------------------------------ */
/*  Notifications                                                      */
/* ------------------------------------------------------------------ */

export interface AppNotification {
  id: string;
  parcelId: string;
  reference: string;
  status: ParcelStatus;
  date: string;
  read: boolean;
  /** Vrai lorsque l'alerte provient d'une action agent (scan, lot, saisie) */
  fromAgent?: boolean;
}

export interface RecentSearch {
  query: string;
  date: string;
  found: boolean;
}
