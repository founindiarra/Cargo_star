/**
 * Expédition CARGO STAR — conteneur / lot regroupant des colis.
 * Partage le même cycle de vie en 5 étapes que les colis (voir types/parcel.ts).
 */

import type { Localized, ParcelStatus, TransportMode } from '@/types/parcel';
import { LIFECYCLE } from '@/types/parcel';

export type { Localized, TransportMode };
/** Conservé pour la lisibilité : le statut d'une expédition suit le même cycle qu'un colis */
export type ShipmentStatus = ParcelStatus;
export const STATUS_ORDER = LIFECYCLE;

export type PackingUnit = 'CTN' | 'PCS' | 'PKG' | 'BOX';

/** Une ligne du tableau de colisage / manifeste */
export interface PackingItem {
  lotNumber: string;
  billOfLading: string;
  goods: Localized;
  quantity: number;
  unit: PackingUnit;
  cbm: number;
  amount: number;
}

export interface TrackingEvent {
  status: ShipmentStatus;
  date: string;
  location: Localized;
  note?: Localized;
  done: boolean;
}

export interface Party {
  name: string;
  phone: string;
  city: string;
  country: string;
}

export interface Shipment {
  id: string;
  billOfLading: string;
  containerNumber: string;
  mode: TransportMode;
  status: ShipmentStatus;
  carrier: string;
  vessel?: string;
  consignee: Party;
  shipper: Party;
  origin: Localized;
  destination: Localized;
  loadingDate: string;
  eta: string;
  /** Identifiant de l'agence de rattachement */
  agencyId: string;
  totalCbm: number;
  totalAmount: number;
  totalPackages: number;
  packing: PackingItem[];
  events: TrackingEvent[];
  subscribed: boolean;
}
