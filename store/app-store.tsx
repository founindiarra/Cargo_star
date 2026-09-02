import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { AGENTS } from '@/data/agents';
import { CUSTOMERS, type Customer, findCustomer } from '@/data/customers';
import {
  ApiError,
  authApi,
  claimsApi,
  clearTokens,
  hasSession,
  parcelsApi,
  restoreTokens,
  tariffsApi,
  type ApiClaim,
  type ApiUser,
  type ClaimSubject,
} from '@/lib/api';
import { parcelFromApi } from '@/lib/parcel-adapter';
import { applyDiscount, computePricing, overrideTotal } from '@/lib/pricing';
import { generateBatchId, generateReference, normalizeQuery, parseScanned } from '@/lib/references';
import { statusRank } from '@/lib/status';
import type { Agent, AgentPermission, AgentRole } from '@/types/agent';
import { ROLE_PERMISSIONS, can as agentCan } from '@/types/agent';
import type {
  AppNotification,
  Parcel,
  ParcelEvent,
  ParcelStatus,
  Payment,
  PaymentEntry,
  PaymentMethod,
  Pricing,
  RecentSearch,
  Recipient,
  Tariffs,
  TransportMode,
} from '@/types/parcel';
import { buildPayment, lifecycleFor } from '@/types/parcel';
import type { Shipment } from '@/types/shipment';

/* ------------------------------------------------------------------ */
/*  Session unique, porteuse du rôle                                   */
/* ------------------------------------------------------------------ */

/**
 * Une seule session pour toute l'application. C'est elle qui porte le rôle,
 * et c'est le rôle qui détermine l'espace d'arrivée après connexion ainsi
 * que les colis visibles.
 *
 *  - 'guest'  : suivi par référence, sans compte
 *  - 'client' : destinataire disposant d'un compte CARGO STAR
 *  - 'staff'  : personnel CARGO STAR (agent, superviseur, administrateur)
 *
 * La session est désormais issue de l'API : c'est le serveur qui vérifie les
 * identifiants et attribue le rôle. La session porte tout ce dont l'interface
 * a besoin, sans aller rechercher un compte dans les données locales.
 */
export type Session =
  | { kind: 'none' }
  | { kind: 'guest' }
  | {
      kind: 'client';
      accountId: string;
      name: string;
      email: string;
      phone?: string;
      avatar?: string;
    }
  | {
      kind: 'staff';
      agentId: string;
      name: string;
      email: string;
      role: AgentRole;
      agencyId: string;
      permissions: AgentPermission[];
      phone?: string;
      avatar?: string;
    };

export type SessionRole = 'none' | 'guest' | 'client' | AgentRole;

export function roleOf(session: Session): SessionRole {
  if (session.kind === 'staff') return session.role;
  if (session.kind === 'client') return 'client';
  if (session.kind === 'guest') return 'guest';
  return 'none';
}

export function isStaff(session: Session): boolean {
  return session.kind === 'staff';
}

/** Route d'accueil correspondant au rôle — utilisée par toutes les redirections */
export const CLIENT_HOME = '/(tabs)' as const;
export const STAFF_HOME = '/agent' as const;
export const AUTH_HOME = '/(auth)/welcome' as const;

export function homeRouteFor(session: Session): typeof CLIENT_HOME | typeof STAFF_HOME | typeof AUTH_HOME {
  if (session.kind === 'staff') return STAFF_HOME;
  if (session.kind === 'none') return AUTH_HOME;
  return CLIENT_HOME;
}

/** Agence de repli lorsque le compte serveur n'en précise aucune */
const DEFAULT_AGENCY = 'abidjan';

/**
 * Motif d'échec d'une connexion.
 *  - 'credentials' : identifiant ou mot de passe refusé par le serveur
 *  - 'locked'      : compte verrouillé après trop de tentatives
 *  - 'inactive'    : compte suspendu, inactif ou en attente
 *  - 'validation'  : données du formulaire refusées (inscription)
 *  - 'offline'     : serveur injoignable
 *  - 'server'      : le serveur a répondu autre chose qu'un refus attendu
 */
export type SignInFailure = 'credentials' | 'locked' | 'inactive' | 'validation' | 'offline' | 'server';

/** Résultat d'une tentative de connexion */
export type SignInResult =
  | { ok: true; session: Session; home: string; user: ApiUser }
  | {
      ok: false;
      reason: SignInFailure;
      message: string;
      errors?: Record<string, string>;
      /**
       * Résumé technique : adresse appelée, statut HTTP, message brut du
       * serveur. Affiché derrière « détails techniques » pour que
       * l'utilisateur puisse rapporter la vraie cause plutôt que le
       * message générique.
       */
      detail?: string;
    };

/* ------------------------------------------------------------------ */
/*  Traduction API → session                                           */
/* ------------------------------------------------------------------ */

/**
 * Les rôles serveur qui ouvrent l'espace personnel ; `client` et
 * `transporteur` ouvrent l'espace client.
 *
 * CARGO STAR n'a plus que deux rôles : `admin` et `agent`. `supervisor`
 * n'est pas réintroduit — il figure ici uniquement pour qu'un compte encore
 * marqué ainsi en base ouvre l'espace agent au lieu d'être renvoyé côté
 * client. L'API le migre de son côté ; cette ligne couvre l'intervalle.
 */
const STAFF_ROLES: Record<string, AgentRole> = {
  admin: 'admin',
  agent: 'agent',
  supervisor: 'agent',
};

export function sessionFromApiUser(user: ApiUser): Session {
  const staffRole = STAFF_ROLES[user.role];
  const name = user.nom_complet?.trim() || user.nom;

  if (staffRole) {
    return {
      kind: 'staff',
      agentId: user.uuid,
      name,
      email: user.email,
      role: staffRole,
      agencyId: user.agence || DEFAULT_AGENCY,
      // Les permissions restent définies par l'application : le serveur
      // n'attribue qu'un rôle, la matrice de droits vit dans types/agent.ts.
      permissions: ROLE_PERMISSIONS[staffRole],
      phone: user.telephone ?? undefined,
      avatar: user.avatar ?? undefined,
    };
  }

  return {
    kind: 'client',
    accountId: user.uuid,
    name,
    email: user.email,
    phone: user.telephone ?? undefined,
    avatar: user.avatar ?? undefined,
  };
}

/** Transforme une erreur du client HTTP en échec exploitable par l'interface. */
function failureFrom(error: unknown): {
  reason: SignInFailure;
  message: string;
  errors?: Record<string, string>;
  detail?: string;
} {
  if (!(error instanceof ApiError)) {
    const brut = error instanceof Error ? `${error.name} : ${error.message}` : String(error);
    // Erreur qui ne vient pas du client HTTP : bug côté application.
    // On la trace, sinon elle disparaît derrière le message générique.
    console.error('[auth] erreur non gérée', error);
    return { reason: 'server', message: 'Une erreur inattendue est survenue.', detail: brut };
  }

  console.warn('[auth] échec', error.technical);

  if (error.offline) return { reason: 'offline', message: error.message, detail: error.technical };

  switch (error.code) {
    case 'identifiants_invalides':
    case 'code_invalide':
      return { reason: 'credentials', message: error.message, detail: error.technical };
    case 'compte_bloque':
    case 'trop_de_tentatives':
      return { reason: 'locked', message: error.message, detail: error.technical };
    case 'compte_inactif':
      return { reason: 'inactive', message: error.message, detail: error.technical };
    default:
      break;
  }

  if (error.status === 422 || error.status === 409) {
    return { reason: 'validation', message: error.message, errors: error.errors, detail: error.technical };
  }

  return { reason: 'server', message: error.message, detail: error.technical };
}

/* ------------------------------------------------------------------ */
/*  Entrées                                                            */
/* ------------------------------------------------------------------ */

/** Champs du formulaire d'inscription, tels qu'attendus par l'API */
export interface SignUpInput {
  /** Nom complet saisi par l'utilisateur — découpé en prénom + nom */
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  city?: string;
  country?: string;
}

export interface NewParcelInput {
  productName?: string;
  description: string;
  quantity: number;
  declaredCost: number;
  photos: string[];
  recipientIdentifier: string;
  recipientName?: string;
  recipientPhone?: string;
  recipientEmail?: string;
  recipientCity?: string;
  recipientCountry?: string;
  originAgencyId: string;
  destinationAgencyId: string;
  mode: TransportMode;
  cbm?: number;
  weightKg?: number;
  preparationSkipped: boolean;
  shipmentId?: string;
}

export interface StatusUpdate {
  status: ParcelStatus;
  date?: string;
  note?: string;
  scheduledDeparture?: string;
  viaScan?: boolean;
  viaBatch?: boolean;
}

export interface BatchResult {
  applied: string[];
  skipped: { reference: string; reason: 'permission' | 'already' | 'notFound' }[];
  batchId: string;
}

type AppState = {
  /* — Session et rôle — */
  session: Session;
  role: SessionRole;
  /** Vrai pour un agent, un superviseur ou un administrateur */
  staff: boolean;
  /** Compte agent dérivé de la session — null pour un client ou un invité */
  agent: Agent | null;
  /** Route d'accueil correspondant au rôle courant */
  homeRoute: string;
  /**
   * Faux tant que la session persistée n'a pas été vérifiée auprès du
   * serveur. Permet d'éviter un passage par l'écran de connexion alors
   * que l'utilisateur est déjà authentifié.
   */
  authReady: boolean;
  signIn: (identifier: string, secret: string) => Promise<SignInResult>;
  /** Connexion rapide en entrepôt par code à 6 chiffres */
  signInWithCode: (code: string) => Promise<SignInResult>;
  signUp: (input: SignUpInput) => Promise<SignInResult>;
  continueAsGuest: () => void;
  signOut: () => Promise<void>;
  languageChosen: boolean;
  markLanguageChosen: () => void;
  can: (permission: AgentPermission) => boolean;

  /* — Colis — */
  parcels: Parcel[];
  getParcel: (id: string) => Parcel | undefined;
  getParcelByReference: (reference: string) => Parcel | undefined;
  /** Colis du client connecté (ses propres colis) */
  myParcels: Parcel[];
  /** Colis que la session courante est autorisée à consulter / gérer */
  visibleParcels: Parcel[];
  /** Libellé de la portée appliquée (agence de l'agent, ou réseau entier) */
  scopeLabel: string | null;
  searchParcels: (query: string) => Parcel[];
  resolveScan: (raw: string) => Parcel | undefined;

  /* — Suivi par référence — */
  trackedReferences: string[];
  trackReference: (reference: string) => void;
  untrackReference: (reference: string) => void;

  /* — Expéditions — */
  shipments: Shipment[];
  getShipment: (id: string) => Shipment | undefined;
  searchShipments: (query: string) => Shipment[];
  parcelsOfShipment: (shipmentId: string) => Parcel[];

  /* — Recherches récentes — */
  recentSearches: RecentSearch[];
  addRecentSearch: (query: string, found: boolean) => void;
  clearRecentSearches: () => void;

  /* — Notifications — */
  notifications: AppNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  pushEnabled: boolean;
  setPushEnabled: (value: boolean) => void;

  /* — Actions agent — */
  createParcel: (input: NewParcelInput) => Parcel;
  updateStatus: (parcelId: string, update: StatusUpdate) => boolean;
  applyBatch: (parcelIds: string[], update: StatusUpdate) => BatchResult;
  recordPayment: (parcelId: string, amount: number, method: PaymentMethod, reference?: string) => boolean;
  setParcelDiscount: (parcelId: string, percent: number, reason: string) => boolean;
  setParcelManualTotal: (parcelId: string, total: number, reason: string) => boolean;
  addParcelPhotos: (parcelId: string, uris: string[]) => void;

  /* — Ce que le client fait lui-même — */
  /** Vrai pendant le chargement des colis depuis le serveur */
  parcelsLoading: boolean;
  /** Vrai quand le serveur n'a pas répondu : une liste vide n'a pas la même cause */
  parcelsFailed: boolean;
  /** Relit colis et réclamations — le geste « tirer pour rafraîchir » */
  refresh: () => Promise<void>;
  declareParcel: (input: {
    produit: string;
    quantite: number;
    prix: number;
    photos: string[];
  }) => Promise<{ ok: true; parcel: Parcel } | { ok: false; message: string }>;
  updateParcelDetails: (
    parcelId: string,
    input: { produit?: string; description?: string; quantite?: number; prix?: number; photos?: string[] },
  ) => Promise<{ ok: true; parcel: Parcel } | { ok: false; message: string }>;

  /* — Réclamations — */
  claims: ApiClaim[];
  claimsLoading: boolean;
  /** Celles qui attendent encore une réponse de l'agence */
  openClaimCount: number;
  createClaim: (input: {
    sujet: ClaimSubject;
    message: string;
    colis?: string;
    photos?: string[];
  }) => Promise<{ ok: true; claim: ApiClaim } | { ok: false; message: string }>;
  withdrawClaim: (id: string) => Promise<{ ok: true } | { ok: false; message: string }>;

  /* — Tarifs — */
  tariffs: Tariffs;
  updateTariffs: (next: Partial<Omit<Tariffs, 'revision' | 'updatedAt' | 'updatedBy'>>) => boolean;

  /* — Annuaires — */
  customers: Customer[];
  lookupRecipient: (identifier: string) => Customer | undefined;
  agents: Agent[];
};

const AppContext = createContext<AppState | null>(null);

/* ------------------------------------------------------------------ */

let seq = 1000;
const nextId = (prefix: string) => `${prefix}-${(seq += 1)}`;

/**
 * Le barème avant que le serveur n'ait répondu.
 *
 * Tout à zéro, et c'est le point : `DEFAULT_TARIFFS` portait des tarifs
 * d'exemple en dollars, qui s'affichaient pendant la seconde de chargement
 * puis pour toujours si le serveur était injoignable. Un client voyait un
 * prix que l'agence ne pratique pas. Zéro se lit comme « pas encore
 * connu » — et les écrans affichent déjà un tiret plutôt qu'un montant
 * quand la mesure vaut zéro.
 */
const TARIFS_EN_ATTENTE: Tariffs = {
  seaPerCbm: 0,
  groupagePerCbm: 0,
  airPerKg: 0,
  handlingFee: 0,
  globalDiscountPercent: 0,
  currency: 'XOF',
  revision: 0,
  updatedAt: null,
  updatedBy: null,
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session>({ kind: 'none' });
  const [authReady, setAuthReady] = useState(false);
  const [languageChosen, setLanguageChosen] = useState(false);
  /*
   * Tout part de vide, et se remplit depuis le serveur.
   *
   * Ces états portaient des jeux d'exemple — quinze colis inventés, des
   * notifications d'un mois de mars imaginaire, un barème en dollars. Ils
   * ont rendu service tant que le serveur n'existait pas ; ils sont devenus
   * un piège dès qu'il a existé, parce qu'un écran plein ne se distingue
   * pas d'un écran chargé. Un client voyait des colis qui n'étaient pas les
   * siens et n'avait aucun moyen de s'en douter.
   *
   * Le vide, lui, se voit : les écrans affichent leur état vide, et
   * `parcelsFailed` dit si c'est parce qu'il n'y a rien ou parce que le
   * serveur n'a pas répondu. Ce sont deux situations différentes, et le
   * client a le droit de savoir laquelle.
   */
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [parcelsLoading, setParcelsLoading] = useState(false);
  const [parcelsFailed, setParcelsFailed] = useState(false);

  /*
   * Les expéditions ne sont plus servies à l'espace client.
   *
   * Le client n'a pas besoin d'un objet « conteneur » : il a besoin de
   * savoir où en est SON colis, et le colis porte déjà son armateur, son
   * numéro de conteneur, ses dates et le lien de suivi. L'écran
   * « Mes conteneurs » regroupe d'ailleurs ses propres colis par conteneur,
   * à partir des vraies données — il ne lit pas cette liste.
   *
   * Elle reste dans le contexte parce que la recherche l'interroge ; vide,
   * elle ne ramène rien, et la page de résultats n'affiche que des colis.
   */
  const [shipments] = useState<Shipment[]>([]);

  const [customers, setCustomers] = useState<Customer[]>(CUSTOMERS);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);

  /*
   * Les alertes lues, par identifiant.
   *
   * Les notifications elles-mêmes ne sont plus une liste à part : elles se
   * déduisent des étapes réellement enregistrées sur les colis du client
   * (voir plus bas). Il n'y a donc rien à stocker sinon ce que la personne
   * a déjà lu — et c'est le seul état que le serveur ne connaît pas.
   */
  const [readNotifications, setReadNotifications] = useState<string[]>([]);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [tariffs, setTariffs] = useState<Tariffs>(TARIFS_EN_ATTENTE);
  const [trackedReferences, setTrackedReferences] = useState<string[]>([]);

  /* Réclamations du client connecté. */
  const [claims, setClaims] = useState<ApiClaim[]>([]);
  const [claimsLoading, setClaimsLoading] = useState(false);

  /**
   * Le compte agent découle de la session, elle-même issue de l'API :
   * une seule source de vérité, plus aucune recherche dans les données
   * locales.
   */
  const agent = useMemo<Agent | null>(() => {
    if (session.kind !== 'staff') return null;
    return {
      id: session.agentId,
      name: session.name,
      email: session.email,
      accessCode: '',
      agencyId: session.agencyId,
      role: session.role,
      permissions: session.permissions,
      phone: session.phone ?? '',
    };
  }, [session]);

  const role = useMemo(() => roleOf(session), [session]);
  const staff = session.kind === 'staff';
  const homeRoute = useMemo(() => homeRouteFor(session), [session]);
  const can = useCallback((permission: AgentPermission) => agentCan(agent, permission), [agent]);

  /* ---------------------------- Connexion --------------------------- */

  /**
   * Ouvre la session à partir de l'utilisateur renvoyé par l'API et
   * complète l'annuaire client local, pour que la recherche de
   * destinataire retrouve immédiatement le compte fraîchement connecté.
   */
  const openSession = useCallback((user: ApiUser): SignInResult => {
    const next = sessionFromApiUser(user);
    setSession(next);

    if (next.kind === 'client') {
      setCustomers((prev) =>
        prev.some((c) => c.accountId === next.accountId)
          ? prev
          : [
              ...prev,
              {
                accountId: next.accountId,
                name: next.name,
                email: next.email,
                phone: user.telephone ?? '',
                city: user.ville ?? '',
                country: user.pays ?? '',
              },
            ],
      );
    }

    return { ok: true, session: next, home: homeRouteFor(next), user };
  }, []);

  /**
   * Connexion. C'est le serveur qui vérifie les identifiants et attribue
   * le rôle ; l'application ne fait que traduire ce rôle en espace
   * d'arrivée. L'identifiant accepte indifféremment l'e-mail ou le
   * numéro de téléphone.
   */
  const signIn = useCallback(
    async (identifier: string, secret: string): Promise<SignInResult> => {
      try {
        const { user } = await authApi.login(identifier.trim(), secret);
        return openSession(user);
      } catch (error) {
        return { ok: false, ...failureFrom(error) };
      }
    },
    [openSession],
  );

  /** Connexion rapide du personnel par code à 6 chiffres. */
  const signInWithCode = useCallback(
    async (code: string): Promise<SignInResult> => {
      try {
        const { user } = await authApi.loginWithCode(code);
        return openSession(user);
      } catch (error) {
        return { ok: false, ...failureFrom(error) };
      }
    },
    [openSession],
  );

  /**
   * Inscription d'un client. Le nom saisi en un seul champ est découpé :
   * le premier mot devient le prénom, le reste le nom de famille — c'est
   * la convention retenue par l'API.
   */
  const signUp = useCallback(
    async (input: SignUpInput): Promise<SignInResult> => {
      const parts = input.fullName.trim().split(/\s+/).filter(Boolean);
      const prenom = parts.length > 1 ? parts[0] : '';
      const nom = parts.length > 1 ? parts.slice(1).join(' ') : parts[0] || '';

      try {
        const { user } = await authApi.register({
          nom,
          prenom: prenom || undefined,
          email: input.email.trim(),
          telephone: input.phone?.trim() || undefined,
          password: input.password,
          ville: input.city?.trim() || undefined,
          pays: input.country?.trim() || undefined,
        });
        return openSession(user);
      } catch (error) {
        return { ok: false, ...failureFrom(error) };
      }
    },
    [openSession],
  );

  const continueAsGuest = useCallback(() => {
    clearTokens();
    setSession({ kind: 'guest' });
  }, []);

  /** Déconnexion : le serveur invalide les jetons, puis on vide la session. */
  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Serveur injoignable : on se déconnecte quand même localement.
      clearTokens();
    }
    setSession({ kind: 'none' });
  }, []);

  const markLanguageChosen = useCallback(() => setLanguageChosen(true), []);

  /**
   * Au démarrage : si un jeton a été conservé, on demande au serveur à qui
   * il appartient. Un jeton révoqué ou expiré est simplement oublié.
   */
  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      if (!restoreTokens() || !hasSession()) {
        if (!cancelled) setAuthReady(true);
        return;
      }

      try {
        const user = await authApi.me();
        if (!cancelled) openSession(user);
      } catch {
        clearTokens();
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    };

    void restore();
    return () => {
      cancelled = true;
    };
  }, [openSession]);

  /**
   * LES COLIS « À RECEVOIR », RAPATRIÉS POUR LE PERSONNEL
   *
   * Ceux-là sont annoncés par des clients depuis leur espace : ils vivent en
   * base, pas dans le store. Sans ce rapatriement, l'agent qui doit les
   * réceptionner ne les verrait nulle part — ni dans sa liste, ni dans ses
   * compteurs — et le statut « À recevoir » n'aurait aucun effet utile de
   * son côté.
   *
   * On ne rapatrie QUE cette étape. Le reste du Dashboard continue de lire
   * ce qu'il lisait : l'objet ici est de faire apparaître une catégorie
   * nouvelle, pas de rebrancher ce qui fonctionne.
   */
  /**
   * Le chargement des colis, selon qui regarde.
   *
   *   CLIENT   `colis/mes` — le serveur rapproche sur quatre clés (compte,
   *            déclaration, numéro de téléphone, adresse électronique), de
   *            sorte qu'une inscription du jour révèle les colis
   *            enregistrés au comptoir le mois dernier. L'application n'a
   *            rien à rattacher : elle demande.
   *
   *   AGENT    `colis` — tout ce que son périmètre l'autorise à voir. Le
   *            cloisonnement par agence se fait ensuite, dans
   *            `visibleParcels`, sur les vraies lignes.
   *
   *   INVITÉ   rien. Un invité n'a pas de colis à lui : il passe par la
   *            recherche par téléphone, qui a son propre écran.
   *
   * L'échec est un état, pas un silence. L'ancienne version avalait
   * l'erreur pour « garder ce qu'elle avait » — mais ce qu'elle avait,
   * c'étaient des colis d'exemple, et l'utilisateur ne pouvait pas
   * distinguer une liste chargée d'une liste inventée. Maintenant qu'il n'y
   * a plus rien à garder, un échec doit se dire.
   */
  const chargerColis = useCallback(async () => {
    if (session.kind !== 'client' && session.kind !== 'staff') {
      setParcels([]);
      return;
    }

    setParcelsLoading(true);
    setParcelsFailed(false);

    try {
      const liste =
        session.kind === 'client'
          ? await parcelsApi.mine()
          : await parcelsApi.list({ perPage: 200 });

      // `parcelFromApi` pose une tarification neutre : un colis annoncé
      // n'est pas encore mesuré, et un `pricing` nul traversant jusqu'aux
      // listes ferait tomber l'écran au lieu d'afficher un tiret.
      setParcels(liste.map(parcelFromApi));
    } catch {
      setParcelsFailed(true);
      setParcels([]);
    } finally {
      setParcelsLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void chargerColis();
  }, [chargerColis]);

  /**
   * Le barème, depuis le serveur.
   *
   * Il ne change presque jamais, et c'est justement pourquoi il ne doit pas
   * être figé dans l'application : le jour où il change, une copie en dur
   * afficherait l'ancien prix à tous ceux qui n'ont pas mis à jour.
   */
  useEffect(() => {
    if (session.kind === 'none') return;

    let vivant = true;

    tariffsApi
      .current()
      .then((recu) => {
        if (!vivant || !recu) return;
        setTariffs({
          seaPerCbm: Number(recu.seaPerCbm) || 0,
          groupagePerCbm: Number(recu.groupagePerCbm) || 0,
          airPerKg: Number(recu.airPerKg) || 0,
          handlingFee: Number(recu.handlingFee) || 0,
          globalDiscountPercent: Number(recu.globalDiscountPercent) || 0,
          currency: recu.currency || 'XOF',
          revision: Number(recu.revision) || 0,
          updatedAt: recu.updatedAt,
          updatedBy: recu.updatedBy,
        });
      })
      .catch(() => {
        // Barème injoignable : on garde celui à zéro, qui affiche des
        // tirets. Mieux qu'un montant faux.
      });

    return () => {
      vivant = false;
    };
  }, [session]);

  /** Les réclamations du client connecté. */
  const chargerReclamations = useCallback(async () => {
    if (session.kind !== 'client') {
      setClaims([]);
      return;
    }

    setClaimsLoading(true);

    try {
      setClaims(await claimsApi.mine());
    } catch {
      setClaims([]);
    } finally {
      setClaimsLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void chargerReclamations();
  }, [chargerReclamations]);

  /* ---------------------------- Lecture ---------------------------- */

  const getParcel = useCallback((id: string) => parcels.find((p) => p.id === id), [parcels]);

  const getParcelByReference = useCallback(
    (reference: string) => {
      const ref = normalizeQuery(reference);
      return parcels.find((p) => p.reference === ref || p.trackingCode === ref);
    },
    [parcels],
  );

  const resolveScan = useCallback(
    (raw: string) => {
      const ref = parseScanned(raw);
      return ref ? getParcelByReference(ref) : undefined;
    },
    [getParcelByReference],
  );

  /**
   * Colis du client connecté : ceux qui lui sont adressés, plus ceux qu'il
   * suit manuellement par référence (destinataire sans compte).
   */
  const myParcels = useMemo(() => {
    const accountId = session.kind === 'client' ? session.accountId : null;
    const tracked = new Set(trackedReferences);
    return parcels
      .filter(
        (p) =>
          (accountId && p.recipient.kind === 'account' && p.recipient.accountId === accountId) ||
          tracked.has(p.reference),
      )
      .sort((a, b) => statusRank(a.status) - statusRank(b.status) || a.reference.localeCompare(b.reference));
  }, [parcels, session, trackedReferences]);

  /**
   * Colis visibles selon le rôle — c'est ici que se joue la distinction
   * demandée entre un client (ses propres colis) et un agent (les colis
   * qu'il est autorisé à gérer).
   *
   *  - administrateur / permission scope.all → tout le réseau ;
   *  - agent et superviseur → les colis touchant leur agence, au départ
   *    comme à l'arrivée ;
   *  - client et invité → leurs propres colis.
   */
  const visibleParcels = useMemo(() => {
    if (session.kind !== 'staff' || !agent) return myParcels;
    if (agentCan(agent, 'scope.all')) return parcels;

    return parcels.filter(
      (p) =>
        p.originAgencyId === agent.agencyId ||
        p.destinationAgencyId === agent.agencyId ||
        // Un colis annoncé par un client n'a encore aucune agence : il
        // n'est entré dans aucun entrepôt. Le cloisonner par agence le
        // rendrait invisible à TOUT LE MONDE, et personne ne viendrait le
        // réceptionner. Il reste donc visible jusqu'à sa prise en charge,
        // qui lui donnera son agence.
        (!p.originAgencyId && !p.destinationAgencyId),
    );
  }, [session, agent, parcels, myParcels]);

  const scopeLabel = useMemo(() => {
    if (session.kind !== 'staff' || !agent) return null;
    return agentCan(agent, 'scope.all') ? 'all' : agent.agencyId;
  }, [session, agent]);

  /** La recherche agent porte sur les colis visibles, la recherche client sur les siens */
  const searchParcelsFn = useCallback(
    (query: string) => {
      const q = normalizeQuery(query);
      if (!q) return [];
      // Un client peut retrouver n'importe quel colis par sa référence exacte
      // (c'est le principe du suivi) ; un agent cherche dans son périmètre.
      const source = session.kind === 'staff' ? visibleParcels : parcels;
      return source.filter((p) =>
        [
          p.reference,
          p.trackingCode,
          p.recipient.name,
          p.recipient.phone,
          p.recipient.accountId ?? '',
          p.productName ?? '',
          p.description,
        ]
          .join('|')
          .toUpperCase()
          .replace(/\s+/g, '')
          .includes(q),
      );
    },
    [parcels, visibleParcels, session],
  );

  const trackReference = useCallback((reference: string) => {
    const ref = normalizeQuery(reference);
    setTrackedReferences((prev) => (prev.includes(ref) ? prev : [ref, ...prev].slice(0, 40)));
  }, []);

  const untrackReference = useCallback((reference: string) => {
    const ref = normalizeQuery(reference);
    setTrackedReferences((prev) => prev.filter((r) => r !== ref));
  }, []);

  const getShipment = useCallback((id: string) => shipments.find((s) => s.id === id), [shipments]);
  /*
   * La recherche d'expéditions ne ramène plus rien côté client.
   *
   * `shipments` est vide (voir plus haut) : le client cherche des colis,
   * pas des conteneurs, et son colis porte déjà son conteneur. La fonction
   * reste exposée pour que la page de résultats n'ait pas à savoir cela —
   * elle affiche la section « expéditions » quand il y en a, et rien
   * quand il n'y en a pas.
   */
  const searchShipmentsFn = useCallback((_q: string) => shipments, [shipments]);
  const parcelsOfShipment = useCallback(
    (shipmentId: string) => parcels.filter((p) => p.shipmentId === shipmentId),
    [parcels],
  );

  /* ------------------------ Recherches récentes -------------------- */

  const addRecentSearch = useCallback((query: string, found: boolean) => {
    const clean = query.trim();
    if (!clean) return;
    setRecentSearches((prev) =>
      [{ query: clean, date: new Date().toISOString(), found }, ...prev.filter((r) => r.query !== clean)].slice(
        0,
        8,
      ),
    );
  }, []);

  const clearRecentSearches = useCallback(() => setRecentSearches([]), []);

  /* --------------------------- Notifications ----------------------- */

  /**
   * Les alertes ne sont plus une liste : ce sont les étapes du colis.
   *
   * L'ancienne version tenait un tableau à part, alimenté par les gestes
   * faits DANS l'application. Deux défauts, et le second est le vrai :
   *
   *   • une étape posée au comptoir de Foshan n'y figurait jamais, alors
   *     que c'est exactement celle que le client attend ;
   *   • la liste démarrait sur des alertes d'exemple, qui parlaient de
   *     colis qui n'existaient pas.
   *
   * Une alerte n'est rien d'autre qu'« il s'est passé quelque chose sur ce
   * colis ». Cette chose est déjà en base : c'est un événement de cycle de
   * vie, écrit par qui l'a constaté. On la lit donc plutôt que de la
   * fabriquer — et le jour où un agent scanne un carton à l'entrepôt, le
   * client le voit sans qu'aucune notification n'ait eu à être envoyée.
   *
   * Ce que le serveur ne sait pas, c'est ce que la personne a DÉJÀ LU :
   * cela reste local, et c'est le seul état qu'on garde.
   */
  const notifications = useMemo<AppNotification[]>(() => {
    const lues = new Set(readNotifications);

    return myParcels
      .flatMap((parcel) =>
        (parcel.events ?? []).map((event) => ({
          // L'identifiant vient du colis et de l'étape : stable d'un
          // chargement à l'autre, sinon « déjà lu » ne tiendrait pas une
          // seconde ouverture de l'application.
          id: `${parcel.id}:${event.id ?? event.status + event.date}`,
          parcelId: parcel.id,
          reference: parcel.reference,
          status: event.status,
          date: event.date,
          read: lues.has(`${parcel.id}:${event.id ?? event.status + event.date}`),
          fromAgent: Boolean(event.agentName),
        })),
      )
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, 60);
  }, [myParcels, readNotifications]);

  const markNotificationRead = useCallback((id: string) => {
    setReadNotifications((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setReadNotifications(notifications.map((n) => n.id));
  }, [notifications]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const lookupRecipient = useCallback(
    (identifier: string) => findCustomer(identifier, customers),
    [customers],
  );

  /* ------------------------ Création de colis ---------------------- */

  const createParcel = useCallback(
    (input: NewParcelInput): Parcel => {
      const now = new Date().toISOString();
      const matched = findCustomer(input.recipientIdentifier, customers);

      const recipient: Recipient = matched
        ? {
            kind: 'account',
            accountId: matched.accountId,
            name: matched.name,
            phone: matched.phone,
            email: matched.email,
            city: matched.city,
            country: matched.country,
          }
        : {
            kind: 'guest',
            name: input.recipientName?.trim() || input.recipientIdentifier.trim(),
            phone: input.recipientPhone?.trim() || input.recipientIdentifier.trim(),
            email: input.recipientEmail?.trim() || undefined,
            city: input.recipientCity?.trim() || '',
            country: input.recipientCountry?.trim() || '',
          };

      const reference = generateReference(parcels.map((p) => p.reference));
      const pricing = computePricing({
        mode: input.mode,
        cbm: input.cbm,
        weightKg: input.weightKg,
        tariffs,
        computedBy: agent?.name,
        now,
      });

      const firstStatus: ParcelStatus = input.preparationSkipped ? 'received' : 'preparation';
      const firstEvent: ParcelEvent = {
        id: nextId('ev'),
        status: firstStatus,
        date: now,
        recordedAt: now,
        agencyId: input.originAgencyId,
        agentId: agent?.id,
        agentName: agent?.name,
      };

      const parcel: Parcel = {
        id: nextId('p'),
        reference,
        trackingCode: reference,
        productName: input.productName?.trim() || undefined,
        description: input.description.trim(),
        quantity: input.quantity,
        declaredCost: input.declaredCost,
        photos: input.photos,
        recipient,
        senderName: agent?.name ?? 'CARGO STAR',
        originAgencyId: input.originAgencyId,
        destinationAgencyId: input.destinationAgencyId,
        mode: input.mode,
        cbm: input.cbm,
        weightKg: input.weightKg,
        status: firstStatus,
        preparationSkipped: input.preparationSkipped,
        events: [firstEvent],
        pricing,
        payment: buildPayment(pricing.total, []),
        shipmentId: input.shipmentId,
        createdAt: now,
        createdBy: agent?.name,
      };

      setParcels((prev) => [parcel, ...prev]);
      return parcel;
    },
    [agent, customers, parcels, tariffs],
  );

  /* --------------------- Changement de statut ---------------------- */

  const applyStatusTo = useCallback(
    (parcel: Parcel, update: StatusUpdate, batchId?: string): Parcel | null => {
      const cycle = lifecycleFor(parcel.preparationSkipped);
      if (!cycle.includes(update.status)) return null;
      if (parcel.events.some((e) => e.status === update.status)) return null;

      const date = update.date ?? new Date().toISOString();
      const event: ParcelEvent = {
        id: batchId ? `${batchId}-${parcel.id}` : nextId('ev'),
        status: update.status,
        date,
        recordedAt: new Date().toISOString(),
        agencyId:
          update.status === 'arrived' || update.status === 'collected'
            ? parcel.destinationAgencyId
            : parcel.originAgencyId,
        agentId: agent?.id,
        agentName: agent?.name,
        note: update.note,
        scheduledDeparture: update.status === 'received' ? update.scheduledDeparture : undefined,
        viaScan: update.viaScan,
        viaBatch: update.viaBatch,
      };

      const events = [...parcel.events, event].sort((a, b) => statusRank(a.status) - statusRank(b.status));
      const status = events[events.length - 1].status;
      return { ...parcel, events, status };
    },
    [agent],
  );

  /** Un agent ne peut agir que sur un colis de son périmètre */
  const inScope = useCallback(
    (parcel: Parcel) => {
      if (!agent) return false;
      if (agentCan(agent, 'scope.all')) return true;
      return parcel.originAgencyId === agent.agencyId || parcel.destinationAgencyId === agent.agencyId;
    },
    [agent],
  );

  const updateStatus = useCallback(
    (parcelId: string, update: StatusUpdate) => {
      if (!agentCan(agent, `status.${update.status}` as AgentPermission)) return false;
      const target = parcels.find((p) => p.id === parcelId);
      if (!target || !inScope(target)) return false;

      let changed: Parcel | null = null;
      setParcels((prev) =>
        prev.map((p) => {
          if (p.id !== parcelId) return p;
          const next = applyStatusTo(p, update);
          if (next) changed = next;
          return next ?? p;
        }),
      );
      if (changed) {
        return true;
      }
      return false;
    },
    [agent, applyStatusTo, inScope, parcels],
  );

  /* ---------------------- Traitement par lot ----------------------- */

  const applyBatch = useCallback(
    (parcelIds: string[], update: StatusUpdate): BatchResult => {
      const batchId = generateBatchId();
      const result: BatchResult = { applied: [], skipped: [], batchId };

      if (!agentCan(agent, 'batch.apply') || !agentCan(agent, `status.${update.status}` as AgentPermission)) {
        return {
          ...result,
          skipped: parcelIds.map((id) => ({
            reference: parcels.find((p) => p.id === id)?.reference ?? id,
            reason: 'permission' as const,
          })),
        };
      }

      const allowedIds = parcelIds.filter((id) => {
        const p = parcels.find((x) => x.id === id);
        return p ? inScope(p) : false;
      });

      const touched: Parcel[] = [];
      setParcels((prev) =>
        prev.map((p) => {
          if (!allowedIds.includes(p.id)) return p;
          const next = applyStatusTo(p, { ...update, viaBatch: true }, batchId);
          if (next) {
            touched.push(next);
            return next;
          }
          return p;
        }),
      );

      const appliedIds = new Set(touched.map((p) => p.id));
      result.applied = touched.map((p) => p.reference);
      result.skipped = parcelIds
        .filter((id) => !appliedIds.has(id))
        .map((id) => {
          const p = parcels.find((x) => x.id === id);
          if (!p) return { reference: id, reason: 'notFound' as const };
          return {
            reference: p.reference,
            reason: inScope(p) ? ('already' as const) : ('permission' as const),
          };
        });

      const date = update.date ?? new Date().toISOString();
      return result;
    },
    [agent, applyStatusTo, inScope, parcels],
  );

  /* --------------------------- Paiement ---------------------------- */

  const recordPayment = useCallback(
    (parcelId: string, amount: number, method: PaymentMethod, reference?: string) => {
      if (!agentCan(agent, 'payment.record') || amount <= 0) return false;
      const target = parcels.find((p) => p.id === parcelId);
      if (!target || !inScope(target)) return false;

      setParcels((prev) =>
        prev.map((p) => {
          if (p.id !== parcelId) return p;
          const entry: PaymentEntry = {
            id: nextId('pay'),
            amount: Number(amount.toFixed(2)),
            date: new Date().toISOString(),
            method,
            agentId: agent?.id,
            agentName: agent?.name,
            reference,
          };
          const payment: Payment = buildPayment(p.pricing.total, [...p.payment.entries, entry]);
          return { ...p, payment };
        }),
      );
      return true;
    },
    [agent, inScope, parcels],
  );

  /* -------------------------- Tarification ------------------------- */

  const repriceParcel = useCallback(
    (parcel: Parcel, pricing: Pricing): Parcel => ({
      ...parcel,
      pricing,
      payment: buildPayment(pricing.total, parcel.payment.entries),
    }),
    [],
  );

  const setParcelDiscount = useCallback(
    (parcelId: string, percent: number, reason: string) => {
      if (!agentCan(agent, 'pricing.edit')) return false;
      setParcels((prev) =>
        prev.map((p) =>
          p.id === parcelId
            ? repriceParcel(p, applyDiscount(p.pricing, percent, reason, agent?.name ?? 'agent'))
            : p,
        ),
      );
      return true;
    },
    [agent, repriceParcel],
  );

  const setParcelManualTotal = useCallback(
    (parcelId: string, total: number, reason: string) => {
      if (!agentCan(agent, 'pricing.edit')) return false;
      setParcels((prev) =>
        prev.map((p) =>
          p.id === parcelId
            ? repriceParcel(p, overrideTotal(p.pricing, total, reason, agent?.name ?? 'agent'))
            : p,
        ),
      );
      return true;
    },
    [agent, repriceParcel],
  );

  const addParcelPhotos = useCallback((parcelId: string, uris: string[]) => {
    if (!uris.length) return;
    setParcels((prev) => prev.map((p) => (p.id === parcelId ? { ...p, photos: [...p.photos, ...uris] } : p)));
  }, []);

  /* ------------------- Ce que le client fait lui-même ---------------- */

  /**
   * Le client déclare un colis qu'il vient de commander.
   *
   * Il part au serveur, et non dans le store : c'est un colis réel, que
   * l'agent verra apparaître dans sa file « À recevoir » à Foshan. La
   * version précédente le créait en local — il n'existait que sur ce
   * téléphone-là, et disparaissait à la déconnexion sans que personne ne
   * l'ait jamais vu.
   */
  const declareParcel = useCallback(
    async (input: { produit: string; quantite: number; prix: number; photos: string[] }) => {
      try {
        const cree = await parcelsApi.declare(input);
        const colis = parcelFromApi(cree);

        setParcels((prev) => [colis, ...prev.filter((p) => p.id !== colis.id)]);

        return { ok: true as const, parcel: colis };
      } catch (error) {
        return {
          ok: false as const,
          message: error instanceof ApiError ? error.message : 'Déclaration impossible.',
        };
      }
    },
    [],
  );

  /**
   * Le client complète le descriptif de son colis, et y joint des photos.
   *
   * Les photos sont déjà téléversées quand on arrive ici : l'écran s'en
   * charge et ne transmet que des adresses. Le serveur les AJOUTE à celles
   * de l'agent, qui montrent le carton tel qu'il est arrivé à l'entrepôt —
   * un client ne les efface pas.
   */
  const updateParcelDetails = useCallback(
    async (
      parcelId: string,
      input: { produit?: string; description?: string; quantite?: number; prix?: number; photos?: string[] },
    ) => {
      try {
        const maj = await parcelsApi.updateDetails(parcelId, input);
        const colis = parcelFromApi(maj);

        setParcels((prev) => prev.map((p) => (p.id === colis.id ? colis : p)));

        return { ok: true as const, parcel: colis };
      } catch (error) {
        return {
          ok: false as const,
          message: error instanceof ApiError ? error.message : 'Enregistrement impossible.',
        };
      }
    },
    [],
  );

  /* --------------------------- Réclamations ------------------------- */

  const createClaim = useCallback(
    async (input: { sujet: ClaimSubject; message: string; colis?: string; photos?: string[] }) => {
      try {
        const creee = await claimsApi.create(input);
        setClaims((prev) => [creee, ...prev]);

        return { ok: true as const, claim: creee };
      } catch (error) {
        return {
          ok: false as const,
          message: error instanceof ApiError ? error.message : 'Envoi impossible.',
        };
      }
    },
    [],
  );

  const withdrawClaim = useCallback(async (id: string) => {
    try {
      const retiree = await claimsApi.withdraw(id);
      setClaims((prev) => prev.map((c) => (c.id === retiree.id ? retiree : c)));

      return { ok: true as const };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof ApiError ? error.message : 'Retrait impossible.',
      };
    }
  }, []);

  /** Réclamations qui attendent encore une réponse de l'agence. */
  const openClaimCount = useMemo(
    () => claims.filter((c) => c.status === 'open' || c.status === 'in_progress').length,
    [claims],
  );

  /**
   * Tout relire depuis le serveur.
   *
   * Le geste « tirer pour rafraîchir » des listes : il ne suffit pas de
   * recharger les colis, parce que la fiche d'une réclamation change
   * indépendamment d'eux.
   */
  const refresh = useCallback(async () => {
    await Promise.all([chargerColis(), chargerReclamations()]);
  }, [chargerColis, chargerReclamations]);

  const updateTariffs = useCallback(
    (next: Partial<Omit<Tariffs, 'revision' | 'updatedAt' | 'updatedBy'>>) => {
      if (!agentCan(agent, 'tariffs.edit')) return false;
      setTariffs((prev) => ({
        ...prev,
        ...next,
        revision: prev.revision + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: agent?.name,
      }));
      return true;
    },
    [agent],
  );

  /* ---------------------------- Valeur ----------------------------- */

  const value = useMemo<AppState>(
    () => ({
      session,
      role,
      staff,
      agent,
      homeRoute,
      authReady,
      signIn,
      signInWithCode,
      signUp,
      continueAsGuest,
      signOut,
      languageChosen,
      markLanguageChosen,
      can,

      parcels,
      getParcel,
      getParcelByReference,
      myParcels,
      visibleParcels,
      scopeLabel,
      searchParcels: searchParcelsFn,
      resolveScan,

      trackedReferences,
      trackReference,
      untrackReference,

      shipments,
      getShipment,
      searchShipments: searchShipmentsFn,
      parcelsOfShipment,

      recentSearches,
      addRecentSearch,
      clearRecentSearches,

      notifications,
      unreadCount,
      markNotificationRead,
      markAllNotificationsRead,
      pushEnabled,
      setPushEnabled,

      createParcel,
      updateStatus,
      applyBatch,
      recordPayment,
      setParcelDiscount,
      setParcelManualTotal,
      addParcelPhotos,

      parcelsLoading,
      parcelsFailed,
      refresh,
      declareParcel,
      updateParcelDetails,

      claims,
      claimsLoading,
      openClaimCount,
      createClaim,
      withdrawClaim,

      tariffs,
      updateTariffs,

      customers,
      lookupRecipient,
      agents: AGENTS,
    }),
    [
      session,
      role,
      staff,
      agent,
      homeRoute,
      authReady,
      signIn,
      signInWithCode,
      signUp,
      continueAsGuest,
      signOut,
      languageChosen,
      markLanguageChosen,
      can,
      parcels,
      getParcel,
      getParcelByReference,
      myParcels,
      visibleParcels,
      scopeLabel,
      searchParcelsFn,
      resolveScan,
      trackedReferences,
      trackReference,
      untrackReference,
      shipments,
      getShipment,
      searchShipmentsFn,
      parcelsOfShipment,
      recentSearches,
      addRecentSearch,
      clearRecentSearches,
      notifications,
      unreadCount,
      markNotificationRead,
      markAllNotificationsRead,
      pushEnabled,
      createParcel,
      updateStatus,
      applyBatch,
      recordPayment,
      setParcelDiscount,
      setParcelManualTotal,
      addParcelPhotos,
      parcelsLoading,
      parcelsFailed,
      refresh,
      declareParcel,
      updateParcelDetails,
      claims,
      claimsLoading,
      openClaimCount,
      createClaim,
      withdrawClaim,
      tariffs,
      updateTariffs,
      customers,
      lookupRecipient,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé à l’intérieur de <AppProvider>');
  return ctx;
}

export { AGENTS };
