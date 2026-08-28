import { DEFAULT_TARIFFS } from '@/data/agents';
import { CUSTOMERS, customerToRecipient } from '@/data/customers';
import { computePricing } from '@/lib/pricing';
import type {
  AppNotification,
  Parcel,
  ParcelEvent,
  ParcelStatus,
  PaymentEntry,
  RecentSearch,
  Recipient,
  TransportMode,
} from '@/types/parcel';
import { LIFECYCLE, buildPayment, lifecycleFor } from '@/types/parcel';

/* ------------------------------------------------------------------ */
/*  Fabrique                                                           */
/* ------------------------------------------------------------------ */

type Seed = {
  id: string;
  reference: string;
  productName?: string;
  description: string;
  quantity: number;
  declaredCost: number;
  photos?: string[];
  recipient: Recipient;
  senderName: string;
  originAgencyId: string;
  destinationAgencyId: string;
  mode: TransportMode;
  cbm?: number;
  weightKg?: number;
  status: ParcelStatus;
  preparationSkipped: boolean;
  /** Dates des étapes atteintes, dans l'ordre du cycle effectif */
  dates: string[];
  scheduledDeparture?: string;
  agentName: string;
  payments?: { amount: number; date: string; method: PaymentEntry['method'] }[];
  discountPercent?: number;
  discountReason?: string;
  shipmentId?: string;
  createdAt: string;
};

function buildEvents(seed: Seed): ParcelEvent[] {
  const cycle = lifecycleFor(seed.preparationSkipped);
  const reachedIndex = cycle.indexOf(seed.status);
  const events: ParcelEvent[] = [];
  for (let i = 0; i <= reachedIndex; i++) {
    const status = cycle[i];
    const date = seed.dates[i] ?? seed.dates[seed.dates.length - 1];
    events.push({
      id: `${seed.id}-ev${i}`,
      status,
      date,
      recordedAt: date,
      agencyId:
        status === 'arrived' || status === 'collected' ? seed.destinationAgencyId : seed.originAgencyId,
      agentName: seed.agentName,
      scheduledDeparture: status === 'received' ? seed.scheduledDeparture : undefined,
    });
  }
  return events;
}

function makeParcel(seed: Seed): Parcel {
  const pricing = computePricing({
    mode: seed.mode,
    cbm: seed.cbm,
    weightKg: seed.weightKg,
    tariffs: DEFAULT_TARIFFS,
    discountPercent: seed.discountPercent,
    discountReason: seed.discountReason,
    computedBy: seed.agentName,
    now: seed.createdAt,
  });
  const entries: PaymentEntry[] = (seed.payments ?? []).map((p, i) => ({
    id: `${seed.id}-pay${i}`,
    amount: p.amount,
    date: p.date,
    method: p.method,
    agentName: seed.agentName,
  }));

  return {
    id: seed.id,
    reference: seed.reference,
    trackingCode: seed.reference,
    productName: seed.productName,
    description: seed.description,
    quantity: seed.quantity,
    declaredCost: seed.declaredCost,
    photos: seed.photos ?? [],
    recipient: seed.recipient,
    senderName: seed.senderName,
    originAgencyId: seed.originAgencyId,
    destinationAgencyId: seed.destinationAgencyId,
    mode: seed.mode,
    cbm: seed.cbm,
    weightKg: seed.weightKg,
    status: seed.status,
    preparationSkipped: seed.preparationSkipped,
    events: buildEvents(seed),
    pricing,
    payment: buildPayment(pricing.total, entries),
    shipmentId: seed.shipmentId,
    createdAt: seed.createdAt,
    createdBy: seed.agentName,
  };
}

/* ------------------------------------------------------------------ */
/*  Destinataires sans compte CARGO STAR                               */
/* ------------------------------------------------------------------ */

const guest = (
  name: string,
  phone: string,
  city: string,
  country: string,
  email?: string,
): Recipient => ({ kind: 'guest', name, phone, city, country, email });

/* ------------------------------------------------------------------ */
/*  Jeu de colis                                                       */
/* ------------------------------------------------------------------ */

const SEEDS: Seed[] = [
  {
    id: 'p-0001',
    reference: 'CS-2026-8F3K2Q',
    productName: 'Prêt-à-porter femme',
    description: 'Cartons de robes et hauts assortis, tailles S à XL',
    quantity: 12,
    declaredCost: 2400,
    recipient: customerToRecipient(CUSTOMERS[0]),
    senderName: 'Cargo Star Foshan',
    originAgencyId: 'foshan',
    destinationAgencyId: 'bamako',
    mode: 'sea',
    cbm: 4.2,
    status: 'departed',
    preparationSkipped: false,
    dates: ['2026-07-09', '2026-07-15', '2026-07-18'],
    scheduledDeparture: '2026-07-18',
    agentName: 'Li Wei',
    payments: [{ amount: 700, date: '2026-07-16T10:20:00Z', method: 'mobile_money' }],
    shipmentId: 'shp-0481',
    createdAt: '2026-07-09T08:10:00Z',
  },
  {
    id: 'p-0002',
    reference: 'CS-2026-QW7T4N',
    productName: 'Chaussures de ville',
    description: 'Chaussures homme cuir synthétique, pointures 40 à 45',
    quantity: 8,
    declaredCost: 1600,
    recipient: customerToRecipient(CUSTOMERS[0]),
    senderName: 'Cargo Star Foshan',
    originAgencyId: 'foshan',
    destinationAgencyId: 'bamako',
    mode: 'sea',
    cbm: 2.8,
    status: 'departed',
    preparationSkipped: true,
    dates: ['2026-07-15', '2026-07-18'],
    scheduledDeparture: '2026-07-18',
    agentName: 'Li Wei',
    shipmentId: 'shp-0481',
    createdAt: '2026-07-15T09:00:00Z',
  },
  {
    id: 'p-0003',
    reference: 'CS-2026-M2X9DB',
    productName: 'Accessoires téléphonie',
    description: 'Accessoires de téléphonie : coques, chargeurs, écouteurs',
    quantity: 3,
    declaredCost: 3200,
    recipient: customerToRecipient(CUSTOMERS[3]),
    senderName: 'Cargo Star Shenzhen',
    originAgencyId: 'guangzhou',
    destinationAgencyId: 'bamako',
    mode: 'air',
    weightKg: 46,
    status: 'arrived',
    preparationSkipped: true,
    dates: ['2026-08-12', '2026-08-14', '2026-08-17'],
    scheduledDeparture: '2026-08-14',
    agentName: 'Chen Hao',
    payments: [{ amount: 590, date: '2026-08-13T14:05:00Z', method: 'transfer' }],
    createdAt: '2026-08-12T07:30:00Z',
  },
  {
    id: 'p-0004',
    reference: 'CS-2026-R6VJ5P',
    description: 'Ustensiles de cuisine en inox, lot mixte',
    quantity: 20,
    declaredCost: 1900,
    recipient: guest('Mariam Cissé', '+225 05 47 33 11', 'Abidjan', "Côte d'Ivoire"),
    senderName: 'Cargo Star Guangzhou',
    originAgencyId: 'guangzhou',
    destinationAgencyId: 'abidjan',
    mode: 'groupage',
    cbm: 3.6,
    status: 'received',
    preparationSkipped: false,
    dates: ['2026-08-10', '2026-08-16'],
    scheduledDeparture: '2026-09-02',
    agentName: 'Chen Hao',
    createdAt: '2026-08-10T11:45:00Z',
  },
  {
    id: 'p-0005',
    reference: 'CS-2026-T4HN8Z',
    productName: 'Tissu wax au rouleau',
    description: 'Rouleaux de tissu imprimé, 6 yards par rouleau',
    quantity: 30,
    declaredCost: 5400,
    recipient: customerToRecipient(CUSTOMERS[1]),
    senderName: 'Cargo Star Guangzhou',
    originAgencyId: 'guangzhou',
    destinationAgencyId: 'abidjan',
    mode: 'sea',
    cbm: 7.5,
    status: 'collected',
    preparationSkipped: false,
    dates: ['2026-05-03', '2026-05-09', '2026-05-12', '2026-06-25', '2026-07-01'],
    scheduledDeparture: '2026-05-12',
    agentName: 'Kouassi N’Guessan',
    payments: [{ amount: 2415, date: '2026-06-26T09:15:00Z', method: 'cash' }],
    discountPercent: 5,
    discountReason: 'Client fidèle — volume trimestriel',
    shipmentId: 'shp-0377',
    createdAt: '2026-05-03T06:20:00Z',
  },
  {
    id: 'p-0006',
    reference: 'CS-2026-K9BW3L',
    productName: 'Carrelage 60×60',
    description: 'Carrelage grès cérame, palettes filmées',
    quantity: 40,
    declaredCost: 4800,
    recipient: guest('Ets Sylla Construction', '+221 78 900 14 52', 'Dakar', 'Sénégal', 'sylla.btp@example.com'),
    senderName: 'Cargo Star Istanbul',
    originAgencyId: 'istanbul',
    destinationAgencyId: 'dakar',
    mode: 'sea',
    cbm: 11.2,
    status: 'arrived',
    preparationSkipped: false,
    dates: ['2026-06-24', '2026-06-30', '2026-07-02', '2026-08-18'],
    scheduledDeparture: '2026-07-02',
    agentName: 'Mehmet Aydın',
    shipmentId: 'shp-0512',
    createdAt: '2026-06-24T10:00:00Z',
  },
  {
    id: 'p-0007',
    reference: 'CS-2026-D5PC7X',
    productName: 'Cosmétiques',
    description: 'Crèmes et soins capillaires, cartons scellés',
    quantity: 6,
    declaredCost: 1450,
    recipient: customerToRecipient(CUSTOMERS[2]),
    senderName: 'Cargo Star Istanbul',
    originAgencyId: 'istanbul',
    destinationAgencyId: 'dakar',
    mode: 'air',
    weightKg: 62,
    status: 'received',
    preparationSkipped: true,
    dates: ['2026-08-18'],
    scheduledDeparture: '2026-08-24',
    agentName: 'Mehmet Aydın',
    createdAt: '2026-08-18T08:40:00Z',
  },
  {
    id: 'p-0008',
    reference: 'CS-2026-Y3JG6W',
    description: 'Pièces détachées automobiles, références mixtes',
    quantity: 15,
    declaredCost: 6200,
    recipient: guest('Garage Konaté', '+223 66 88 40 12', 'Bamako', 'Mali'),
    senderName: 'Cargo Star Foshan',
    originAgencyId: 'foshan',
    destinationAgencyId: 'bamako',
    mode: 'sea',
    cbm: 5.4,
    status: 'preparation',
    preparationSkipped: false,
    dates: ['2026-08-17'],
    agentName: 'Li Wei',
    createdAt: '2026-08-17T09:05:00Z',
  },
  {
    id: 'p-0009',
    reference: 'CS-2026-N8QF2V',
    productName: 'Panneaux solaires',
    description: 'Panneaux photovoltaïques 550 W, emballage renforcé',
    quantity: 24,
    declaredCost: 9600,
    recipient: customerToRecipient(CUSTOMERS[1]),
    senderName: 'Cargo Star Foshan',
    originAgencyId: 'foshan',
    destinationAgencyId: 'abidjan',
    mode: 'sea',
    cbm: 9.8,
    status: 'preparation',
    preparationSkipped: false,
    dates: ['2026-08-19'],
    agentName: 'Li Wei',
    shipmentId: 'shp-0298',
    createdAt: '2026-08-19T07:15:00Z',
  },
  {
    id: 'p-0010',
    reference: 'CS-2026-B7LS4C',
    productName: 'Jouets',
    description: 'Jouets plastiques assortis, cartons de 24 pièces',
    quantity: 18,
    declaredCost: 2100,
    recipient: guest('Boutique Awa', '+225 01 22 76 40', 'Abidjan', "Côte d'Ivoire"),
    senderName: 'Cargo Star Guangzhou',
    originAgencyId: 'guangzhou',
    destinationAgencyId: 'abidjan',
    mode: 'groupage',
    cbm: 4.9,
    status: 'departed',
    preparationSkipped: true,
    dates: ['2026-08-05', '2026-08-12'],
    scheduledDeparture: '2026-08-12',
    agentName: 'Chen Hao',
    payments: [{ amount: 1000, date: '2026-08-06T12:00:00Z', method: 'mobile_money' }],
    shipmentId: 'shp-0703',
    createdAt: '2026-08-05T10:30:00Z',
  },
  {
    id: 'p-0011',
    reference: 'CS-2026-H4ZK9M',
    description: 'Mobilier démonté : 4 armoires et 2 tables',
    quantity: 6,
    declaredCost: 3300,
    recipient: guest('Ibrahim Sow', '+221 76 340 22 18', 'Dakar', 'Sénégal'),
    senderName: 'Cargo Star Istanbul',
    originAgencyId: 'istanbul',
    destinationAgencyId: 'dakar',
    mode: 'sea',
    cbm: 6.7,
    status: 'received',
    preparationSkipped: false,
    dates: ['2026-08-11', '2026-08-19'],
    scheduledDeparture: '2026-08-28',
    agentName: 'Mehmet Aydın',
    shipmentId: 'shp-0512',
    createdAt: '2026-08-11T13:20:00Z',
  },
  {
    id: 'p-0012',
    reference: 'CS-2026-V2RD8T',
    productName: 'Quincaillerie',
    description: 'Serrures, charnières et visserie en vrac',
    quantity: 22,
    declaredCost: 2750,
    recipient: customerToRecipient(CUSTOMERS[0]),
    senderName: 'Cargo Star Foshan',
    originAgencyId: 'foshan',
    destinationAgencyId: 'bamako',
    mode: 'groupage',
    cbm: 3.1,
    status: 'received',
    preparationSkipped: false,
    dates: ['2026-08-14', '2026-08-20'],
    scheduledDeparture: '2026-09-02',
    agentName: 'Li Wei',
    payments: [{ amount: 1193, date: '2026-08-20T11:10:00Z', method: 'cash' }],
    shipmentId: 'shp-0298',
    createdAt: '2026-08-14T08:00:00Z',
  },
];

export const PARCELS: Parcel[] = SEEDS.map(makeParcel);

/* ------------------------------------------------------------------ */
/*  Notifications et recherches initiales                              */
/* ------------------------------------------------------------------ */

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n1',
    parcelId: 'p-0003',
    reference: 'CS-2026-M2X9DB',
    status: 'arrived',
    date: '2026-08-17T09:12:00Z',
    read: false,
    fromAgent: true,
  },
  {
    id: 'n2',
    parcelId: 'p-0012',
    reference: 'CS-2026-V2RD8T',
    status: 'received',
    date: '2026-08-20T06:40:00Z',
    read: false,
    fromAgent: true,
  },
  {
    id: 'n3',
    parcelId: 'p-0001',
    reference: 'CS-2026-8F3K2Q',
    status: 'departed',
    date: '2026-07-18T14:05:00Z',
    read: true,
    fromAgent: true,
  },
];

export const INITIAL_RECENT_SEARCHES: RecentSearch[] = [
  { query: 'CS-2026-8F3K2Q', date: '2026-08-19T18:22:00Z', found: true },
  { query: 'CS-2026-M2X9DB', date: '2026-08-17T08:05:00Z', found: true },
];

/* ------------------------------------------------------------------ */
/*  Statistiques                                                       */
/* ------------------------------------------------------------------ */

export function countByStatus(parcels: Parcel[]): Record<ParcelStatus, number> {
  const base = Object.fromEntries(LIFECYCLE.map((s) => [s, 0])) as Record<ParcelStatus, number>;
  for (const p of parcels) base[p.status] += 1;
  return base;
}
