/** Comptes agents du dashboard intégré à l'application mobile. */

export type AgentPermission =
  /** Enregistrer un nouveau colis */
  | 'parcel.create'
  /** Valider la préparation en agence */
  | 'status.preparation'
  /** Valider la réception à l'entrepôt */
  | 'status.received'
  /** Confirmer le départ */
  | 'status.departed'
  /** Confirmer l'arrivée */
  | 'status.arrived'
  /** Valider le retrait par le destinataire */
  | 'status.collected'
  /** Modifier la tarification d'un colis (remise, prix forcé) */
  | 'pricing.edit'
  /** Enregistrer un paiement */
  | 'payment.record'
  /** Modifier les tarifs par défaut */
  | 'tariffs.edit'
  /** Appliquer une opération groupée */
  | 'batch.apply'
  /** Consulter les comptes agents et leurs permissions */
  | 'users.view'
  /**
   * Enregistrer les armateurs proposés au client pour suivre son bateau.
   * Accordée à l'agent comme à l'administrateur : c'est l'agent qui
   * découvre une compagnie au moment de charger un conteneur.
   */
  | 'carrier.manage'
  /** Voir les colis de toutes les agences, pas seulement la sienne */
  | 'scope.all';

/**
 * Deux rôles, et deux seulement — les mêmes que le Dashboard Web.
 *
 * « superviseur » a été supprimé : ses permissions sont passées à `agent`,
 * qui couvre désormais tout l'opérationnel d'une agence. Les comptes qui
 * portaient encore l'ancien rôle en base sont ramenés vers `agent` (voir
 * `STAFF_ROLES` dans store/app-store.tsx et la migration de l'API).
 */
export type AgentRole = 'agent' | 'admin';

export interface Agent {
  id: string;
  name: string;
  /** Identifiant de connexion */
  email: string;
  /** Code d'accès au dashboard intégré (6 chiffres) — sert aussi de mot de passe */
  accessCode: string;
  agencyId: string;
  role: AgentRole;
  permissions: AgentPermission[];
  phone: string;
}

export const ROLE_PERMISSIONS: Record<AgentRole, AgentPermission[]> = {
  /**
   * Opérationnel d'une agence : enregistre, fait avancer le cycle, encaisse,
   * traite par lot, et consulte les comptes.
   *
   * Cette liste est celle de l'ancien rôle « superviseur », qui lui a été
   * transférée : l'agent d'aujourd'hui fait ce que faisaient les deux.
   * Elle est alignée sur le rôle `agent` du Dashboard Web (`lib/roles.js`),
   * pour qu'une même personne ait les mêmes droits sur les deux produits.
   */
  agent: [
    'parcel.create',
    'status.preparation',
    'status.received',
    'status.departed',
    'status.arrived',
    'status.collected',
    'payment.record',
    'batch.apply',
    'users.view',
    'carrier.manage',
  ],

  /** Administration : tout le réseau, tarifs et comptes compris */
  admin: [
    'parcel.create',
    'status.preparation',
    'status.received',
    'status.departed',
    'status.arrived',
    'status.collected',
    'pricing.edit',
    'payment.record',
    'tariffs.edit',
    'batch.apply',
    'users.view',
    'carrier.manage',
    'scope.all',
  ],
};

export function can(agent: Agent | null, permission: AgentPermission): boolean {
  return !!agent && agent.permissions.includes(permission);
}

export const ROLE_LABEL_KEY = {
  agent: 'roleAgent',
  admin: 'roleAdmin',
} as const;
