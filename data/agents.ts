import type { Agent } from '@/types/agent';
import { ROLE_PERMISSIONS } from '@/types/agent';
import type { Tariffs } from '@/types/parcel';

/**
 * Comptes agents du dashboard intégré.
 * Ils se connectent depuis le même écran que les clients : l'application
 * reconnaît l'e-mail (ou le code d'accès) et ouvre l'espace correspondant
 * au rôle. Le clavier à code reste disponible pour une connexion rapide
 * en entrepôt.
 */
export const AGENTS: Agent[] = [
  {
    id: 'agt-001',
    name: 'Kouassi N’Guessan',
    email: 'kouassi.nguessan@cargostar.com',
    accessCode: '482913',
    agencyId: 'abidjan',
    role: 'admin',
    permissions: ROLE_PERMISSIONS.admin,
    phone: '+225 07 08 44 21',
  },
  {
    id: 'agt-002',
    name: 'Li Wei',
    email: 'li.wei@cargostar.com',
    accessCode: '731046',
    agencyId: 'foshan',
    role: 'agent',
    permissions: ROLE_PERMISSIONS.agent,
    phone: '+86 757 8888 1204',
  },
  {
    id: 'agt-003',
    name: 'Fatou Ndiaye',
    email: 'fatou.ndiaye@cargostar.com',
    accessCode: '905172',
    agencyId: 'dakar',
    role: 'agent',
    permissions: ROLE_PERMISSIONS.agent,
    phone: '+221 77 412 60 33',
  },
];

export function agentById(id: string | undefined): Agent | undefined {
  return id ? AGENTS.find((a) => a.id === id) : undefined;
}

export function agentByCode(code: string): Agent | undefined {
  const clean = code.trim();
  return clean ? AGENTS.find((a) => a.accessCode === clean) : undefined;
}

/**
 * Résout un compte agent à partir des identifiants saisis dans l'écran de
 * connexion commun : e-mail + code d'accès, ou code d'accès seul.
 */
export function agentByCredentials(identifier: string, secret: string): Agent | undefined {
  const id = identifier.trim().toLowerCase();
  const code = secret.trim();
  if (!id) return undefined;
  const byEmail = AGENTS.find((a) => a.email.toLowerCase() === id);
  if (byEmail) return byEmail.accessCode === code ? byEmail : undefined;
  // Saisie du code d'accès dans le champ identifiant
  return AGENTS.find((a) => a.accessCode === id);
}

/** Vrai si cet identifiant appartient au personnel CARGO STAR */
export function isStaffIdentifier(identifier: string): boolean {
  const id = identifier.trim().toLowerCase();
  return AGENTS.some((a) => a.email.toLowerCase() === id || a.accessCode === id);
}

/** Barème par défaut, modifiable depuis les réglages du dashboard agent */
export const DEFAULT_TARIFFS: Tariffs = {
  seaPerCbm: 320,
  groupagePerCbm: 380,
  airPerKg: 12.5,
  handlingFee: 15,
  globalDiscountPercent: 0,
  currency: 'USD',
  revision: 1,
  updatedAt: '2026-01-05T09:00:00Z',
  updatedBy: 'Direction CARGO STAR',
};
