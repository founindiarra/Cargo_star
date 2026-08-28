import type { PackingItem, Shipment, ShipmentStatus } from '@/types/shipment';
import { STATUS_ORDER } from '@/types/shipment';
import type { Localized } from '@/types/parcel';

/* ------------------------------------------------------------------ */
/*  Libellés localisés                                                 */
/* ------------------------------------------------------------------ */

const goods = {
  textile: { fr: 'Textile — prêt-à-porter', zh: '纺织品 — 成衣', en: 'Textile — ready-to-wear' },
  shoes: { fr: 'Chaussures', zh: '鞋类', en: 'Footwear' },
  hardware: { fr: 'Quincaillerie', zh: '五金件', en: 'Hardware' },
  phones: { fr: 'Accessoires téléphonie', zh: '手机配件', en: 'Phone accessories' },
  kitchen: { fr: 'Ustensiles de cuisine', zh: '厨房用具', en: 'Kitchenware' },
  tiles: { fr: 'Carrelage', zh: '瓷砖', en: 'Ceramic tiles' },
  cosmetics: { fr: 'Cosmétiques', zh: '化妆品', en: 'Cosmetics' },
  furniture: { fr: 'Mobilier démonté', zh: '拆装家具', en: 'Flat-pack furniture' },
  toys: { fr: 'Jouets', zh: '玩具', en: 'Toys' },
  fabric: { fr: 'Tissu au rouleau', zh: '卷装面料', en: 'Roll fabric' },
  solar: { fr: 'Panneaux solaires', zh: '太阳能板', en: 'Solar panels' },
  spare: { fr: 'Pièces détachées auto', zh: '汽车配件', en: 'Auto spare parts' },
} as const;

const cities = {
  foshan: { fr: 'Foshan, Chine', zh: '中国佛山', en: 'Foshan, China' },
  guangzhou: { fr: 'Guangzhou, Chine', zh: '中国广州', en: 'Guangzhou, China' },
  shenzhen: { fr: 'Shenzhen, Chine', zh: '中国深圳', en: 'Shenzhen, China' },
  istanbul: { fr: 'Istanbul, Turquie', zh: '土耳其伊斯坦布尔', en: 'Istanbul, Turkey' },
  ningbo: { fr: 'Port de Ningbo', zh: '宁波港', en: 'Port of Ningbo' },
  yantian: { fr: 'Port de Yantian', zh: '盐田港', en: 'Port of Yantian' },
  abidjan: { fr: 'Abidjan, Côte d’Ivoire', zh: '科特迪瓦阿比让', en: 'Abidjan, Côte d’Ivoire' },
  dakar: { fr: 'Dakar, Sénégal', zh: '塞内加尔达喀尔', en: 'Dakar, Senegal' },
  bamako: { fr: 'Bamako, Mali', zh: '马里巴马科', en: 'Bamako, Mali' },
  suez: { fr: 'Canal de Suez', zh: '苏伊士运河', en: 'Suez Canal' },
} as const;

type CityKey = keyof typeof cities;

/* ------------------------------------------------------------------ */
/*  Fabrique                                                           */
/* ------------------------------------------------------------------ */

function makeEvents(
  status: ShipmentStatus,
  path: { status: ShipmentStatus; date: string; city: CityKey }[],
) {
  const currentIndex = STATUS_ORDER.indexOf(status);
  return path.map((step) => ({
    status: step.status,
    date: step.date,
    location: cities[step.city] as Localized,
    done: STATUS_ORDER.indexOf(step.status) <= currentIndex,
  }));
}

function totals(packing: PackingItem[]) {
  return {
    totalPackages: packing.reduce((s, p) => s + p.quantity, 0),
    totalCbm: Number(packing.reduce((s, p) => s + p.cbm, 0).toFixed(2)),
    totalAmount: Number(packing.reduce((s, p) => s + p.amount, 0).toFixed(2)),
  };
}

/* ------------------------------------------------------------------ */
/*  Colisage                                                           */
/* ------------------------------------------------------------------ */

const packingA: PackingItem[] = [
  { lotNumber: 'BL-0481-001', billOfLading: 'CSBL-2026-0481', goods: goods.textile, quantity: 120, unit: 'CTN', cbm: 14.4, amount: 9840 },
  { lotNumber: 'BL-0481-002', billOfLading: 'CSBL-2026-0481', goods: goods.shoes, quantity: 84, unit: 'CTN', cbm: 11.76, amount: 7560 },
  { lotNumber: 'BL-0481-003', billOfLading: 'CSBL-2026-0481', goods: goods.phones, quantity: 42, unit: 'BOX', cbm: 3.15, amount: 12600 },
  { lotNumber: 'BL-0481-004', billOfLading: 'CSBL-2026-0481', goods: goods.cosmetics, quantity: 36, unit: 'CTN', cbm: 2.88, amount: 5400 },
  { lotNumber: 'BL-0481-005', billOfLading: 'CSBL-2026-0481', goods: goods.kitchen, quantity: 60, unit: 'PKG', cbm: 8.4, amount: 4200 },
];

const packingB: PackingItem[] = [
  { lotNumber: 'BL-0512-001', billOfLading: 'CSBL-2026-0512', goods: goods.tiles, quantity: 480, unit: 'PKG', cbm: 22.08, amount: 15360 },
  { lotNumber: 'BL-0512-002', billOfLading: 'CSBL-2026-0512', goods: goods.hardware, quantity: 96, unit: 'CTN', cbm: 6.72, amount: 8640 },
  { lotNumber: 'BL-0512-003', billOfLading: 'CSBL-2026-0512', goods: goods.furniture, quantity: 55, unit: 'PKG', cbm: 5.5, amount: 19250 },
];

const packingC: PackingItem[] = [
  { lotNumber: 'BL-0377-001', billOfLading: 'CSBL-2026-0377', goods: goods.fabric, quantity: 210, unit: 'PCS', cbm: 18.9, amount: 21000 },
  { lotNumber: 'BL-0377-002', billOfLading: 'CSBL-2026-0377', goods: goods.furniture, quantity: 44, unit: 'PKG', cbm: 13.2, amount: 11440 },
  { lotNumber: 'BL-0377-003', billOfLading: 'CSBL-2026-0377', goods: goods.toys, quantity: 130, unit: 'CTN', cbm: 15.6, amount: 6500 },
];

const packingD: PackingItem[] = [
  { lotNumber: 'BL-0298-001', billOfLading: 'CSBL-2026-0298', goods: goods.solar, quantity: 64, unit: 'PKG', cbm: 19.2, amount: 32000 },
  { lotNumber: 'BL-0298-002', billOfLading: 'CSBL-2026-0298', goods: goods.hardware, quantity: 110, unit: 'CTN', cbm: 7.7, amount: 9900 },
];

const packingE: PackingItem[] = [
  { lotNumber: 'BL-0703-001', billOfLading: 'CSBL-2026-0703', goods: goods.toys, quantity: 150, unit: 'CTN', cbm: 18, amount: 12300 },
  { lotNumber: 'BL-0703-002', billOfLading: 'CSBL-2026-0703', goods: goods.spare, quantity: 92, unit: 'CTN', cbm: 12.88, amount: 8280 },
];

/* ------------------------------------------------------------------ */
/*  Expéditions                                                        */
/* ------------------------------------------------------------------ */

export const SHIPMENTS: Shipment[] = [
  {
    id: 'shp-0481',
    billOfLading: 'CSBL-2026-0481',
    containerNumber: 'MSKU7841203',
    mode: 'sea',
    status: 'departed',
    carrier: 'Maersk Line',
    vessel: 'MAERSK SENTOSA / 214W',
    shipper: { name: 'Cargo Star Foshan', phone: '+86 757 8888 1204', city: 'Foshan', country: 'Chine' },
    consignee: { name: 'Ets Traoré & Fils', phone: '+223 76 55 12 08', city: 'Bamako', country: 'Mali' },
    origin: cities.foshan,
    destination: cities.bamako,
    loadingDate: '2026-07-18',
    eta: '2026-09-04',
    agencyId: 'foshan',
    ...totals(packingA),
    packing: packingA,
    events: makeEvents('departed', [
      { status: 'preparation', date: '2026-07-09', city: 'foshan' },
      { status: 'received', date: '2026-07-15', city: 'foshan' },
      { status: 'departed', date: '2026-07-18', city: 'yantian' },
      { status: 'arrived', date: '2026-08-29', city: 'abidjan' },
      { status: 'collected', date: '2026-09-04', city: 'bamako' },
    ]),
    subscribed: true,
  },
  {
    id: 'shp-0512',
    billOfLading: 'CSBL-2026-0512',
    containerNumber: 'CMAU4419876',
    mode: 'sea',
    status: 'arrived',
    carrier: 'CMA CGM',
    vessel: 'CMA CGM LAGOS / 0PB2W',
    shipper: { name: 'Cargo Star Istanbul', phone: '+90 212 555 0142', city: 'Istanbul', country: 'Turquie' },
    consignee: { name: 'Société Diallo Import', phone: '+221 77 412 60 33', city: 'Dakar', country: 'Sénégal' },
    origin: cities.istanbul,
    destination: cities.dakar,
    loadingDate: '2026-07-02',
    eta: '2026-08-22',
    agencyId: 'istanbul',
    ...totals(packingB),
    packing: packingB,
    events: makeEvents('arrived', [
      { status: 'preparation', date: '2026-06-24', city: 'istanbul' },
      { status: 'received', date: '2026-06-30', city: 'istanbul' },
      { status: 'departed', date: '2026-07-02', city: 'istanbul' },
      { status: 'arrived', date: '2026-08-18', city: 'dakar' },
      { status: 'collected', date: '2026-08-22', city: 'dakar' },
    ]),
    subscribed: true,
  },
  {
    id: 'shp-0377',
    billOfLading: 'CSBL-2026-0377',
    containerNumber: 'TGHU9032517',
    mode: 'groupage',
    status: 'collected',
    carrier: 'Hapag-Lloyd',
    vessel: 'AFRICA EXPRESS / 118S',
    shipper: { name: 'Cargo Star Guangzhou', phone: '+86 20 3877 5510', city: 'Guangzhou', country: 'Chine' },
    consignee: { name: 'Kouassi Distribution', phone: '+225 07 08 44 21', city: 'Abidjan', country: "Côte d'Ivoire" },
    origin: cities.guangzhou,
    destination: cities.abidjan,
    loadingDate: '2026-05-12',
    eta: '2026-07-01',
    agencyId: 'guangzhou',
    ...totals(packingC),
    packing: packingC,
    events: makeEvents('collected', [
      { status: 'preparation', date: '2026-05-03', city: 'guangzhou' },
      { status: 'received', date: '2026-05-09', city: 'guangzhou' },
      { status: 'departed', date: '2026-05-12', city: 'yantian' },
      { status: 'arrived', date: '2026-06-25', city: 'abidjan' },
      { status: 'collected', date: '2026-07-01', city: 'abidjan' },
    ]),
    subscribed: false,
  },
  {
    id: 'shp-0298',
    billOfLading: 'CSBL-2026-0298',
    containerNumber: 'OOLU6672401',
    mode: 'sea',
    status: 'preparation',
    carrier: 'OOCL',
    vessel: 'À confirmer',
    shipper: { name: 'Cargo Star Foshan', phone: '+86 757 8888 1204', city: 'Foshan', country: 'Chine' },
    consignee: { name: 'Energie Plus SARL', phone: '+225 05 47 33 11', city: 'Abidjan', country: "Côte d'Ivoire" },
    origin: cities.foshan,
    destination: cities.abidjan,
    loadingDate: '2026-09-02',
    eta: '2026-10-20',
    agencyId: 'foshan',
    ...totals(packingD),
    packing: packingD,
    events: makeEvents('preparation', [
      { status: 'preparation', date: '2026-08-17', city: 'foshan' },
      { status: 'received', date: '2026-08-28', city: 'foshan' },
      { status: 'departed', date: '2026-09-02', city: 'yantian' },
      { status: 'arrived', date: '2026-10-15', city: 'abidjan' },
      { status: 'collected', date: '2026-10-20', city: 'abidjan' },
    ]),
    subscribed: false,
  },
  {
    id: 'shp-0703',
    billOfLading: 'CSBL-2026-0703',
    containerNumber: 'HLXU3358094',
    mode: 'groupage',
    status: 'departed',
    carrier: 'Hapag-Lloyd',
    vessel: 'NINGBO STAR / 042W',
    shipper: { name: 'Cargo Star Guangzhou', phone: '+86 20 3877 5510', city: 'Guangzhou', country: 'Chine' },
    consignee: { name: 'Ndiaye Négoce', phone: '+221 78 900 14 52', city: 'Dakar', country: 'Sénégal' },
    origin: cities.guangzhou,
    destination: cities.dakar,
    loadingDate: '2026-08-12',
    eta: '2026-09-30',
    agencyId: 'guangzhou',
    ...totals(packingE),
    packing: packingE,
    events: makeEvents('departed', [
      { status: 'preparation', date: '2026-08-01', city: 'guangzhou' },
      { status: 'received', date: '2026-08-08', city: 'guangzhou' },
      { status: 'departed', date: '2026-08-12', city: 'ningbo' },
      { status: 'arrived', date: '2026-09-26', city: 'dakar' },
      { status: 'collected', date: '2026-09-30', city: 'dakar' },
    ]),
    subscribed: false,
  },
];

export function shipmentById(id: string | undefined): Shipment | undefined {
  return id ? SHIPMENTS.find((s) => s.id === id) : undefined;
}

export function searchShipments(query: string, source: Shipment[] = SHIPMENTS): Shipment[] {
  const q = query.trim().toUpperCase().replace(/\s+/g, '');
  if (!q) return [];
  return source.filter((s) =>
    [s.billOfLading, s.containerNumber, s.consignee.name, s.shipper.name, ...s.packing.map((p) => p.lotNumber)]
      .join('|')
      .toUpperCase()
      .replace(/\s+/g, '')
      .includes(q),
  );
}
