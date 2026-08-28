import type { Recipient } from '@/types/parcel';

/**
 * Comptes clients CARGO STAR (démonstration).
 * Un agent recherche un destinataire par identifiant de compte, téléphone
 * ou e-mail ; si aucun compte ne correspond, le colis est enregistré en
 * mode invité avec une référence de suivi unique.
 */
export interface Customer {
  accountId: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  country: string;
}

export const CUSTOMERS: Customer[] = [
  {
    accountId: 'CS-CLI-0001',
    name: 'Amadou Traoré',
    phone: '+223 76 55 12 08',
    email: 'amadou.traore@example.com',
    city: 'Bamako',
    country: 'Mali',
  },
  {
    accountId: 'CS-CLI-0002',
    name: 'Kouassi Distribution',
    phone: '+225 07 08 44 21',
    email: 'contact@kouassi-distribution.ci',
    city: 'Abidjan',
    country: "Côte d'Ivoire",
  },
  {
    accountId: 'CS-CLI-0003',
    name: 'Fatou Diallo',
    phone: '+221 77 412 60 33',
    email: 'fatou.diallo@example.com',
    city: 'Dakar',
    country: 'Sénégal',
  },
  {
    accountId: 'CS-CLI-0004',
    name: 'Moussa Tech Sarl',
    phone: '+223 66 21 47 90',
    email: 'moussa.tech@example.com',
    city: 'Bamako',
    country: 'Mali',
  },
];

/** Compte utilisé lorsque l'utilisateur se connecte avec un e-mail de démonstration */
export const DEMO_CUSTOMER = CUSTOMERS[0];

export function findCustomer(query: string, source: Customer[] = CUSTOMERS): Customer | undefined {
  const q = query.trim().toLowerCase().replace(/\s+/g, '');
  if (!q) return undefined;
  return source.find(
    (c) =>
      c.accountId.toLowerCase() === q ||
      c.email.toLowerCase() === q ||
      c.phone.toLowerCase().replace(/\s+/g, '') === q,
  );
}

export function customerToRecipient(customer: Customer): Recipient {
  return {
    kind: 'account',
    accountId: customer.accountId,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    city: customer.city,
    country: customer.country,
  };
}
