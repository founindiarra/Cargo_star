import type { Localized } from '@/types/parcel';

export type AgencyRole = 'origin' | 'destination' | 'both';

export interface Agency {
  id: string;
  name: string;
  description: Localized;
  country: string;
  city: string;
  /** Adresse exacte */
  address: string;
  email: string;
  /** Contact téléphonique par défaut */
  phone: string;
  /** Nom du responsable / contact par défaut */
  contactName: string;
  contactRole: Localized;
  role: AgencyRole;
  zone: Localized;
  /** Horaires d'ouverture affichés dans la fiche */
  hours: Localized;
  /** Modes de transport opérés depuis cette agence */
  modes: ('sea' | 'air' | 'groupage')[];
}
