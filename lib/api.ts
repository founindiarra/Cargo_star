/**
 * Client HTTP de l'API CARGO STAR.
 *
 * Un seul endroit sait parler au serveur : l'URL de base, le jeton porteur,
 * le renouvellement automatique et la forme des réponses sont traités ici.
 * Le reste de l'application ne manipule que des objets typés et des
 * `ApiError` lisibles.
 *
 * L'application appelle désormais l'API qui lui est dédiée, dans le backend
 * central :
 *
 *   Application Mobile  →  api-cargo/api_mobile  →  MySQL
 *
 * `api_mobile` reprend exactement les points d'entrée de l'ancienne API —
 * mêmes actions, mêmes réponses — depuis son nouveau dossier. Seule l'URL de
 * base a changé : les chemins ci-dessous (`/api/login.php?action=…`) sont
 * inchangés.
 *
 * L'URL se règle sans toucher au code, par ordre de priorité :
 *   1. la variable d'environnement EXPO_PUBLIC_API_URL
 *   2. `expo.extra.apiUrl` dans app.json
 *   3. la valeur de repli ci-dessous
 *
 * Sur un téléphone physique, l'adresse doit être joignable depuis le
 * téléphone : `localhost` y désigne le téléphone lui-même, jamais le poste
 * de développement. Voir `assertReachableUrl()` plus bas.
 */

import Constants from 'expo-constants';

/* ------------------------------------------------------------------ */
/*  Configuration                                                      */
/* ------------------------------------------------------------------ */

const FALLBACK_URL = 'https://api-cargo.aeemci-ce.ci/api_mobile';

/** Délai au-delà duquel on considère le serveur injoignable (ms) */
const TIMEOUT_MS = 15000;

declare const __DEV__: boolean | undefined;

function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  const fromConfig = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;
  return String(fromEnv || fromConfig || FALLBACK_URL).replace(/\/+$/, '');
}

export const API_BASE_URL = resolveBaseUrl();

/**
 * L'adresse configurée est-elle joignable depuis un téléphone ?
 *
 * Sur un téléphone, `localhost` et `127.0.0.1` désignent le téléphone
 * lui-même : une API servie sur le poste de développement y est
 * inatteignable, et l'application affiche « Serveur injoignable » sans autre
 * explication. Dans ce cas il faut l'adresse du poste sur le réseau local
 * (ex. `http://192.168.1.12:8000/api-cargo/api_mobile`), ou tout simplement
 * l'adresse publique du serveur.
 *
 * Renvoie null quand tout va bien, sinon le message à afficher.
 */
export function apiUrlWarning(): string | null {
  const url = API_BASE_URL;

  if (!/^https?:\/\//i.test(url)) {
    return `L'adresse de l'API doit commencer par http:// ou https:// — reçu « ${url} ».`;
  }

  const local = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?/i.test(url);
  // Sur le web, « localhost » désigne bien la machine qui affiche la page :
  // c'est le cas normal du développement, il n'y a rien à signaler.
  const surLeWeb = typeof document !== 'undefined';

  if (local && !surLeWeb) {
    return (
      `L'API est configurée sur « ${url} ». Sur un téléphone, localhost désigne le téléphone ` +
      `lui-même : le serveur ne sera jamais trouvé. Utilisez l'adresse du poste sur le réseau ` +
      `local (ex. http://192.168.1.12/api-cargo/api_mobile) ou celle du serveur.`
    );
  }

  if (!/\/api_mobile$/i.test(url)) {
    return (
      `L'adresse de l'API ne se termine pas par « /api_mobile » : ${url}. ` +
      `L'application appelle api-cargo/api_mobile ; sans ce suffixe, chaque requête tombe à côté.`
    );
  }

  return null;
}

/**
 * Traces console. Actives en développement, ou en production en posant
 * EXPO_PUBLIC_API_DEBUG=1 — utile pour diagnostiquer un serveur déjà déployé.
 */
export const API_DEBUG =
  process.env.EXPO_PUBLIC_API_DEBUG === '1' || (typeof __DEV__ !== 'undefined' && __DEV__ === true);

/* ------------------------------------------------------------------ */
/*  Journal des échanges                                               */
/* ------------------------------------------------------------------ */

/**
 * Les 25 derniers échanges avec le serveur, gardés en mémoire.
 *
 * Sur téléphone la console n'est pas visible : ce journal permet
 * d'afficher la cause réelle d'un échec directement dans l'interface,
 * au lieu du « une erreur inattendue est survenue » qui ne dit rien.
 */
export interface ApiLogEntry {
  at: string;
  method: string;
  url: string;
  /** null lorsque la requête n'a jamais atteint le serveur */
  status: number | null;
  ok: boolean;
  ms: number;
  /** Corps envoyé, mots de passe masqués */
  sent?: string;
  /** Début de la réponse brute, tronqué */
  received?: string;
  note?: string;
}

const LOG_MAX = 25;
const apiLog: ApiLogEntry[] = [];

/** Champs jamais écrits dans le journal. */
const SECRET_FIELDS = [
  'password',
  'password_confirmation',
  'ancien_password',
  'nouveau_password',
  'code',
  'code_acces',
  'access_token',
  'refresh_token',
];

function redact(value: unknown): string {
  if (value === undefined) return '';
  if (typeof FormData !== 'undefined' && value instanceof FormData) return '[FormData]';

  try {
    const clone = JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
    for (const field of SECRET_FIELDS) {
      if (clone && typeof clone === 'object' && field in clone) clone[field] = '••••';
    }
    return JSON.stringify(clone);
  } catch {
    return '[illisible]';
  }
}

/** Tronque un corps de réponse pour le journal. */
function snippet(raw: string, max = 400): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function record(entry: ApiLogEntry): void {
  apiLog.unshift(entry);
  if (apiLog.length > LOG_MAX) apiLog.length = LOG_MAX;

  if (!API_DEBUG) return;

  const head = `[API] ${entry.method} ${entry.url} → ${entry.status ?? 'aucune réponse'} (${entry.ms} ms)`;
  if (entry.ok) console.log(head);
  else console.warn(head, '\n  envoyé :', entry.sent || '—', '\n  reçu   :', entry.received || entry.note || '—');
}

/** Journal des derniers échanges, du plus récent au plus ancien. */
export function getApiLog(): ApiLogEntry[] {
  return [...apiLog];
}

export function clearApiLog(): void {
  apiLog.length = 0;
}

/** Version lisible du journal, à afficher ou à copier dans un rapport. */
export function formatApiLog(limit = 5): string {
  if (apiLog.length === 0) return 'Aucun échange enregistré.';

  return apiLog
    .slice(0, limit)
    .map((e) => {
      const lines = [`${e.at} · ${e.method} ${e.url}`, `  statut : ${e.status ?? 'aucune réponse'} (${e.ms} ms)`];
      if (e.sent) lines.push(`  envoyé : ${e.sent}`);
      if (e.received) lines.push(`  reçu   : ${e.received}`);
      if (e.note) lines.push(`  note   : ${e.note}`);
      return lines.join('\n');
    })
    .join('\n\n');
}

/* ------------------------------------------------------------------ */
/*  Types renvoyés par l'API                                           */
/* ------------------------------------------------------------------ */

/**
 * Rôles que le serveur peut renvoyer.
 *
 * Côté personnel, CARGO STAR n'en a plus que deux : `admin` et `agent`.
 * `supervisor` reste listé parce que d'anciens comptes peuvent encore le
 * porter en base le temps que la migration passe — il n'est ni proposé ni
 * attribué nulle part, et `STAFF_ROLES` le ramène sur `agent`.
 */
export type ApiRole = 'admin' | 'agent' | 'client' | 'transporteur' | 'supervisor';
export type ApiStatut = 'actif' | 'inactif' | 'suspendu' | 'en_attente';

/** Utilisateur tel que le renvoie `userPublic()` côté PHP */
export interface ApiUser {
  id: number;
  uuid: string;
  nom: string;
  prenom: string | null;
  nom_complet: string;
  email: string;
  telephone: string | null;
  role: ApiRole;
  statut: ApiStatut;
  avatar: string | null;
  agence: string | null;
  /** Le code d'accès entrepôt n'est jamais transmis, seulement son existence */
  a_code_acces: boolean;
  pays: string | null;
  ville: string | null;
  langue: string;
  derniere_connexion: string | null;
  created_at: string;
}

export interface ApiTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  expire_le: string;
}

export interface AuthPayload {
  user: ApiUser;
  tokens: ApiTokens;
}

/** Enveloppe commune à toutes les réponses PHP */
interface ApiEnvelope {
  success: boolean;
  message?: string;
  code?: string;
  errors?: Record<string, string>;
  [key: string]: unknown;
}

/* ------------------------------------------------------------------ */
/*  Erreurs                                                            */
/* ------------------------------------------------------------------ */

/**
 * `kind` distingue ce sur quoi l'interface peut agir :
 *  - 'network' : pas de réseau ou serveur injoignable → proposer de réessayer
 *  - 'timeout' : le serveur n'a pas répondu à temps
 *  - 'api'     : le serveur a répondu et a refusé (401, 422, 423…)
 */
export type ApiErrorKind = 'network' | 'timeout' | 'api';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number;
  readonly code: string | null;
  readonly errors: Record<string, string>;
  /** Adresse appelée — la première chose à vérifier en cas de 404 */
  readonly url: string;
  /** Champ `detail` renvoyé par le PHP sur une erreur 500 */
  readonly detail: string | null;
  /** Début de la réponse brute lorsqu'elle n'était pas du JSON */
  readonly body: string | null;

  constructor(
    message: string,
    options: {
      kind?: ApiErrorKind;
      status?: number;
      code?: string | null;
      errors?: Record<string, string>;
      url?: string;
      detail?: string | null;
      body?: string | null;
    } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = options.kind ?? 'api';
    this.status = options.status ?? 0;
    this.code = options.code ?? null;
    this.errors = options.errors ?? {};
    this.url = options.url ?? '';
    this.detail = options.detail ?? null;
    this.body = options.body ?? null;
  }

  /** Vrai si le serveur n'a pas pu être atteint du tout */
  get offline(): boolean {
    return this.kind === 'network' || this.kind === 'timeout';
  }

  /**
   * Résumé technique destiné à l'affichage « détails » et aux rapports
   * de bug : tout ce qu'il faut pour comprendre, rien de secret.
   */
  get technical(): string {
    const lines = [this.url || '(adresse inconnue)'];
    lines.push(`statut : ${this.status || 'aucune réponse'}${this.code ? ` · code : ${this.code}` : ''}`);
    lines.push(`message : ${this.message}`);
    if (this.detail) lines.push(`détail serveur : ${this.detail}`);
    for (const [champ, texte] of Object.entries(this.errors)) lines.push(`${champ} : ${texte}`);
    if (this.body) lines.push(`réponse brute : ${this.body}`);
    return lines.join('\n');
  }
}

/* ------------------------------------------------------------------ */
/*  Jetons                                                             */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = 'cargostar.auth';

let accessToken: string | null = null;
let refreshToken: string | null = null;

/**
 * Stockage navigateur, uniquement sur le web.
 * Sur mobile, la session vit en mémoire : installer
 * `@react-native-async-storage/async-storage` permettrait de la conserver
 * entre deux lancements (il suffirait alors de brancher `persist`/`restore`).
 */
function webStorage(): Storage | null {
  try {
    const store = (globalThis as { localStorage?: Storage }).localStorage;
    return store && typeof store.getItem === 'function' ? store : null;
  } catch {
    return null;
  }
}

function persistTokens(): void {
  const store = webStorage();
  if (!store) return;
  try {
    if (!accessToken || !refreshToken) store.removeItem(STORAGE_KEY);
    else store.setItem(STORAGE_KEY, JSON.stringify({ accessToken, refreshToken }));
  } catch {
    // Stockage indisponible (navigation privée) : on continue en mémoire.
  }
}

/** Recharge les jetons persistés. À appeler une fois au démarrage. */
export function restoreTokens(): boolean {
  const store = webStorage();
  if (!store) return false;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { accessToken?: string; refreshToken?: string };
    accessToken = parsed.accessToken ?? null;
    refreshToken = parsed.refreshToken ?? null;
    return Boolean(accessToken);
  } catch {
    return false;
  }
}

export function setTokens(tokens: ApiTokens | null): void {
  accessToken = tokens?.access_token ?? null;
  refreshToken = tokens?.refresh_token ?? null;
  persistTokens();
}

export function clearTokens(): void {
  setTokens(null);
}

export function hasSession(): boolean {
  return Boolean(accessToken);
}

/* ------------------------------------------------------------------ */
/*  Requête                                                            */
/* ------------------------------------------------------------------ */

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Corps JSON, ou FormData pour un envoi de fichier */
  body?: unknown;
  /** Joindre le jeton porteur (par défaut : oui dès qu'il y en a un) */
  auth?: boolean;
  /** Interdit une seconde tentative après renouvellement du jeton */
  noRetry?: boolean;
}

async function request<T = ApiEnvelope>(path: string, options: RequestOptions = {}): Promise<T & ApiEnvelope> {
  const { method = 'GET', body, auth = true, noRetry = false } = options;

  const url = `${API_BASE_URL}${path}`;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json' };

  // Sur un envoi multipart, on laisse le moteur poser lui-même la limite
  // de séparation ; l'imposer casserait le corps de la requête.
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const sent = redact(body);
  const startedAt = Date.now();
  const at = new Date().toISOString().slice(11, 19);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    const aborted = error instanceof Error && error.name === 'AbortError';
    const raison = error instanceof Error ? error.message : String(error);

    record({
      at,
      method,
      url,
      status: null,
      ok: false,
      ms: Date.now() - startedAt,
      sent,
      note: aborted ? `délai de ${TIMEOUT_MS} ms dépassé` : raison,
    });

    throw new ApiError(
      aborted
        ? 'Le serveur met trop de temps à répondre.'
        : 'Serveur injoignable. Vérifiez votre connexion.',
      { kind: aborted ? 'timeout' : 'network', url, detail: raison },
    );
  } finally {
    clearTimeout(timer);
  }

  const raw = await response.text();
  const ms = Date.now() - startedAt;

  let data: ApiEnvelope;
  try {
    data = raw ? (JSON.parse(raw) as ApiEnvelope) : { success: false };
  } catch {
    // Réponse non-JSON : presque toujours une page d'erreur HTML du serveur
    // (PHP en erreur, mauvaise URL, redirection). On garde le début du corps
    // reçu, c'est lui qui contient la vraie cause.
    record({
      at,
      method,
      url,
      status: response.status,
      ok: false,
      ms,
      sent,
      received: snippet(raw),
      note: 'réponse non-JSON',
    });

    throw new ApiError(
      `Le serveur n'a pas renvoyé du JSON (HTTP ${response.status}). Vérifiez l'adresse de l'API et les erreurs PHP.`,
      { kind: 'api', status: response.status, url, body: snippet(raw, 600) },
    );
  }

  const failed = !response.ok || data.success === false;

  record({
    at,
    method,
    url,
    status: response.status,
    ok: !failed,
    ms,
    sent,
    received: failed ? snippet(raw) : undefined,
  });

  // Jeton expiré : on le renouvelle une fois, puis on rejoue la requête.
  if (response.status === 401 && auth && refreshToken && !noRetry) {
    const renewed = await tryRefresh();
    if (renewed) return request<T>(path, { ...options, noRetry: true });
  }

  if (failed) {
    throw new ApiError(data.message || `Erreur ${response.status}`, {
      kind: 'api',
      status: response.status,
      code: typeof data.code === 'string' ? data.code : null,
      errors: (data.errors as Record<string, string>) ?? {},
      url,
      // Le PHP renvoie `detail` sur une erreur 500 : c'est le message
      // d'exception réel, la seule chose vraiment utile ici.
      detail: typeof data.detail === 'string' ? data.detail : null,
    });
  }

  return data as T & ApiEnvelope;
}

/** Renouvellement silencieux. Retourne false si la session est définitivement perdue. */
async function tryRefresh(): Promise<boolean> {
  if (!refreshToken) return false;
  try {
    const data = await request<{ tokens: ApiTokens }>('/api/auth.php?action=refresh', {
      method: 'POST',
      body: { refresh_token: refreshToken },
      auth: false,
      noRetry: true,
    });
    setTokens(data.tokens);
    return true;
  } catch {
    clearTokens();
    return false;
  }
}

/* ------------------------------------------------------------------ */
/*  Authentification                                                   */
/* ------------------------------------------------------------------ */

export const authApi = {
  /** Connexion par e-mail ou téléphone. */
  async login(identifiant: string, password: string): Promise<AuthPayload> {
    const data = await request<AuthPayload>('/api/login.php?action=login', {
      method: 'POST',
      body: { identifiant, password },
      auth: false,
    });
    setTokens(data.tokens);
    return { user: data.user, tokens: data.tokens };
  },

  /** Connexion rapide du personnel par code à 6 chiffres. */
  async loginWithCode(code: string): Promise<AuthPayload> {
    const data = await request<AuthPayload>('/api/login.php?action=code', {
      method: 'POST',
      body: { code },
      auth: false,
    });
    setTokens(data.tokens);
    return { user: data.user, tokens: data.tokens };
  },

  /** Inscription d'un client. */
  async register(input: {
    nom: string;
    prenom?: string;
    email: string;
    telephone?: string;
    password: string;
    pays?: string;
    ville?: string;
    langue?: string;
  }): Promise<AuthPayload> {
    const data = await request<AuthPayload>('/api/auth.php?action=register', {
      method: 'POST',
      body: input,
      auth: false,
    });
    setTokens(data.tokens);
    return { user: data.user, tokens: data.tokens };
  },

  /** Profil du porteur du jeton courant. */
  async me(): Promise<ApiUser> {
    const data = await request<{ user: ApiUser }>('/api/auth.php?action=me');
    return data.user;
  },

  /** Déconnexion : le serveur invalide tous les jetons du compte. */
  async logout(): Promise<void> {
    try {
      await request('/api/login.php?action=logout', { method: 'POST' });
    } finally {
      clearTokens();
    }
  },

  async changePassword(ancien: string, nouveau: string): Promise<void> {
    const data = await request<{ tokens: ApiTokens }>('/api/auth.php?action=password', {
      method: 'POST',
      body: { ancien_password: ancien, nouveau_password: nouveau },
    });
    // Le serveur a révoqué les anciens jetons : on adopte les nouveaux.
    setTokens(data.tokens);
  },

  async updateProfile(fields: Partial<Record<'nom' | 'prenom' | 'telephone' | 'pays' | 'ville' | 'langue' | 'avatar', string>>): Promise<ApiUser> {
    const data = await request<{ user: ApiUser }>('/api/auth.php?action=profile', {
      method: 'POST',
      body: fields,
    });
    return data.user;
  },
};

/* ------------------------------------------------------------------ */
/*  Gestion des utilisateurs                                           */
/* ------------------------------------------------------------------ */

/**
 * Comptes CARGO STAR, servis par `api_mobile/api/auth.php`.
 *
 * L'écran « Utilisateurs » du Dashboard Agent affichait jusqu'ici la liste
 * fixe de `data/agents.ts` : il ne parlait pas au serveur du tout. C'est ce
 * que ces fonctions corrigent — les points d'entrée, eux, existaient déjà.
 *
 *   GET  auth.php?action=users   liste, filtrable et paginée   (agent, admin)
 *   POST auth.php?action=register création d'un compte         (admin)
 *   POST auth.php?action=statut   actif / inactif / suspendu   (admin)
 *   POST auth.php?action=role     changement de rôle           (admin)
 */

export interface ApiPagination {
  total: number;
  page: number;
  per_page: number;
  dernier_page: number;
}

export interface ApiUserList {
  users: ApiUser[];
  pagination: ApiPagination;
}

/* ------------------------------------------------------------------ */
/*  Colis, armateurs et suivi maritime                                 */
/* ------------------------------------------------------------------ */

/**
 * Ces points d'entrée vivent dans l'API COMMUNE (`api-cargo/api_web`), pas
 * dans `api_mobile` : ce sont les mêmes lignes que celles du Dashboard Web.
 * Un colis annoncé ici apparaît là-bas, et réciproquement.
 *
 * L'adresse se règle par `EXPO_PUBLIC_SHARED_API_URL`. À défaut, elle est
 * déduite de celle de l'API Mobile — les deux dossiers sont voisins dans
 * `api-cargo`, donc remplacer le suffixe suffit et il n'y a qu'une seule
 * adresse à tenir à jour dans le cas courant.
 */
export const SHARED_API_URL = String(
  process.env.EXPO_PUBLIC_SHARED_API_URL ||
    (Constants.expoConfig?.extra as { sharedApiUrl?: string } | undefined)?.sharedApiUrl ||
    API_BASE_URL.replace(/\/api_mobile\/?$/i, '/api_web'),
).replace(/\/+$/, '');

/** Armateur, tel que le sert l'API commune. */
export interface ApiCarrier {
  id: string;
  nom: string;
  code: string;
  /** Contient `{conteneur}`, remplacé par le numéro au moment d'ouvrir */
  tracking_url: string;
  prioritaire: boolean;
  /** Faux quand l'armateur a été retiré du menu, sans être effacé */
  actif?: boolean;
}

/**
 * L'adresse de suivi d'un conteneur chez un armateur donné.
 *
 * Le gabarit vient du serveur ; on n'y insère que le numéro. Composer
 * l'adresse ici permet au client de choisir un autre armateur que celui
 * enregistré sans un aller-retour au serveur.
 */
export function carrierTrackingUrl(carrier: ApiCarrier, conteneur: string): string {
  return carrier.tracking_url.replace('{conteneur}', encodeURIComponent(conteneur.trim()));
}

/** Données SafeCube normalisées, avec champs optionnels pour rester compatible avec l'ancien serveur. */
export interface ApiMaritimeEvent {
  status: string | null;
  description: string | null;
  location: string | null;
  occurred_at: string | null;
}

export interface ApiMaritimeTracking {
  provider: string | null;
  status: string | null;
  eta: string | null;
  predictive_eta: string | null;
  destination: { name: string | null; country: string | null } | null;
  position: {
    lat: number | null;
    lon: number | null;
    location: string | null;
    updated_at: string | null;
    freshness: string | null;
  } | null;
  vessel: { name: string | null; imo: string | null; mmsi: string | null } | null;
  events: ApiMaritimeEvent[];
  availability: string | null;
  message: string | null;
  cached: boolean;
}

/** Volet maritime d'un colis. */
export interface ApiShipping {
  carrier: string | null;
  carrierName: string | null;
  containerNumber: string | null;
  /** Date d'arrivée annoncée par l'armateur */
  eta: string | null;
  etaSource: string | null;
  /** Date d'arrivée réellement constatée */
  arrivedAt: string | null;
  /** Page de suivi publique de l'armateur, conteneur pré-rempli */
  trackingUrl: string | null;
}

export interface ApiTracking {
  reference: string;
  statut: string;
  armateur: { id: string; nom: string; code: string } | null;
  conteneur: string | null;
  eta: string | null;
  eta_source: string | null;
  arrivee_reelle: string | null;
  tracking_url: string | null;
  /** Champs historiques, conservés pendant la transition. */
  position: { lat: number; lon: number; navire?: string; maj?: string } | null;
  position_indisponible: string | null;
  /** Objet maritime normalisé enrichi par SafeCube. */
  maritime: ApiMaritimeTracking | null;
}

/**
 * Appel de l'API commune.
 *
 * Elle répond dans l'enveloppe `{ success, message, data, meta }` — celle du
 * Dashboard Web, différente de celle d'`api_mobile`. On la déballe ici pour
 * que les écrans n'aient pas à connaître deux formes de réponse.
 */
async function shared<T>(
  route: string,
  options: { method?: RequestOptions['method']; body?: unknown } = {},
): Promise<T> {
  const { method = 'GET', body } = options;
  const url = `${SHARED_API_URL}/index.php?route=${route}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    // L'API commune journalise l'origine de chaque écriture : c'est ce qui
    // permet de voir, depuis le Dashboard Web, qu'un geste vient du mobile.
    'X-Cargo-Source': 'mobile',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const startedAt = Date.now();
  const at = new Date().toISOString().slice(11, 19);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    const aborted = error instanceof Error && error.name === 'AbortError';
    record({ at, method, url, status: null, ok: false, ms: Date.now() - startedAt, sent: redact(body) });

    throw new ApiError(
      aborted ? 'Le serveur met trop de temps à répondre.' : 'Serveur injoignable. Vérifiez votre connexion.',
      { kind: aborted ? 'timeout' : 'network', url },
    );
  } finally {
    clearTimeout(timer);
  }

  const raw = await response.text();
  let data: ApiEnvelope;
  try {
    data = raw ? (JSON.parse(raw) as ApiEnvelope) : { success: false };
  } catch {
    record({ at, method, url, status: response.status, ok: false, ms: Date.now() - startedAt, received: snippet(raw) });
    throw new ApiError(
      `L'API commune n'a pas renvoyé du JSON (HTTP ${response.status}). Vérifiez ${SHARED_API_URL}.`,
      { kind: 'api', status: response.status, url, body: snippet(raw, 600) },
    );
  }

  const failed = !response.ok || data.success === false;
  record({
    at,
    method,
    url,
    status: response.status,
    ok: !failed,
    ms: Date.now() - startedAt,
    sent: redact(body),
    received: failed ? snippet(raw) : undefined,
  });

  if (failed) {
    throw new ApiError(data.message || `Erreur ${response.status}`, {
      kind: 'api',
      status: response.status,
      code: typeof data.code === 'string' ? data.code : null,
      errors: (data.errors as Record<string, string>) ?? {},
      url,
    });
  }

  return data.data as T;
}

export const parcelsApi = {
  /**
   * Déclaration d'un colis par le client.
   *
   * Quatre champs seulement : le produit, la quantité, ce qu'il l'a payé,
   * et une photo. Le colis naît « à recevoir » ; tout le reste — poids,
   * volume, agence, tarif, conteneur — est constaté à l'entrepôt.
   */
  declare(input: { produit: string; quantite: number; prix: number; photos: string[] }) {
    return shared<Record<string, unknown>>('colis/declaration', { method: 'POST', body: input });
  },

  /**
   * Les colis du client connecté, du plus récent au plus ancien.
   *
   * Le serveur rapproche sur quatre clés — compte, déclaration, numéro de
   * téléphone, adresse électronique — de sorte qu'une inscription du jour
   * révèle les colis enregistrés au comptoir le mois dernier. L'application
   * n'a donc rien à rattacher : elle demande, et elle reçoit.
   */
  mine() {
    return shared<Record<string, unknown>[]>('colis/mes');
  },

  /**
   * Le destinataire complète le descriptif de SON colis.
   *
   * L'agent de Foshan enregistre un carton, un nom, un numéro : il ne sait
   * pas ce qu'il y a dedans et n'a pas à le deviner. Le client, lui, le
   * sait — c'est lui qui a commandé.
   *
   * Ce qui part d'ici ne touche que la marchandise. Le poids, le volume, le
   * statut, le conteneur et le tarif se constatent à l'entrepôt : le
   * serveur les refuserait, et il a raison de le faire.
   */
  updateDetails(
    id: string,
    input: {
      produit?: string;
      description?: string;
      quantite?: number;
      prix?: number;
      /** Adresses des photos déjà téléversées — elles s'ajoutent, jamais ne remplacent */
      photos?: string[];
    },
  ) {
    return shared<Record<string, unknown>>(`colis/${id}/details`, { method: 'PATCH', body: input });
  },

  /** Suivi maritime d'un colis, enrichi par SafeCube quand disponible. */
  async tracking(id: string) {
    const data = await shared<ApiTracking & Record<string, unknown>>(`colis/${id}/suivi`);
    const candidate = data.maritime ?? data.suivi_maritime ?? data.maritime_tracking;
    const raw = (candidate && typeof candidate === 'object' ? candidate : {}) as Record<string, any>;
    const rawPosition = (raw.position ?? data.position ?? null) as Record<string, any> | null;
    const rawVessel = (raw.vessel ?? raw.navire ?? data.vessel ?? null) as Record<string, any> | string | null;
    const destination = raw.destination ?? data.destination;
    const events = Array.isArray(raw.events ?? raw.evenements) ? (raw.events ?? raw.evenements) : [];

    return {
      ...data,
      maritime: {
        provider: raw.provider ?? null,
        status: raw.status ?? raw.statut ?? data.statut ?? null,
        eta: raw.eta ?? data.eta ?? null,
        predictive_eta: raw.predictive_eta ?? raw.predictiveEta ?? data.predictive_eta ?? null,
        destination: destination
          ? typeof destination === 'string'
            ? { name: destination, country: null }
            : { name: destination.name ?? destination.nom ?? destination.location ?? null, country: destination.country ?? destination.pays ?? null }
          : null,
        position: rawPosition
          ? {
              lat: Number.isFinite(Number(rawPosition.lat ?? rawPosition.latitude)) ? Number(rawPosition.lat ?? rawPosition.latitude) : null,
              lon: Number.isFinite(Number(rawPosition.lon ?? rawPosition.lng ?? rawPosition.longitude)) ? Number(rawPosition.lon ?? rawPosition.lng ?? rawPosition.longitude) : null,
              location: rawPosition.location ?? rawPosition.lieu ?? null,
              updated_at: rawPosition.updated_at ?? rawPosition.maj ?? rawPosition.timestamp ?? null,
              freshness: rawPosition.freshness ?? rawPosition.fraicheur ?? null,
            }
          : null,
        vessel: rawVessel
          ? typeof rawVessel === 'string'
            ? { name: rawVessel, imo: null, mmsi: null }
            : { name: rawVessel.name ?? rawVessel.nom ?? null, imo: rawVessel.imo ? String(rawVessel.imo) : null, mmsi: rawVessel.mmsi ? String(rawVessel.mmsi) : null }
          : null,
        events: events.map((event: Record<string, any>) => ({
          status: event.status ?? event.statut ?? null,
          description: event.description ?? event.label ?? event.libelle ?? null,
          location: event.location ?? event.lieu ?? null,
          occurred_at: event.occurred_at ?? event.date ?? event.timestamp ?? null,
        })),
        availability: raw.availability ?? raw.state ?? raw.etat ?? null,
        message: raw.message ?? data.position_indisponible ?? null,
        cached: Boolean(raw.cached ?? raw.cache ?? false),
      },
    } as ApiTracking;
  },

  /** La liste des armateurs actifs, pour les menus des deux côtés. */
  carriers() {
    return shared<ApiCarrier[]>('armateurs');
  },

  /**
   * Enregistre un armateur — administrateur et agent.
   *
   * C'est l'agent qui découvre une compagnie au moment de charger un
   * conteneur ; lui refuser l'enregistrement ferait attendre le colis.
   */
  addCarrier(input: { nom: string; code?: string; tracking_url: string; prioritaire?: boolean }) {
    return shared<ApiCarrier>('armateurs', { method: 'POST', body: input });
  },

  /** Corrige un armateur, ou le retire du menu (`actif: false`). */
  updateCarrier(
    id: string,
    input: { nom?: string; code?: string; tracking_url?: string; prioritaire?: boolean; actif?: boolean },
  ) {
    return shared<ApiCarrier>(`armateurs/${id}`, { method: 'PATCH', body: input });
  },

  /**
   * Rattachement à un conteneur — réservé au personnel.
   *
   * `eta` est la date d'arrivée annoncée par l'armateur, `arrivee_reelle`
   * celle constatée à quai. Les deux se saisissent ici et restent
   * distinctes en base.
   */
  setTransport(
    id: string,
    input: { armateur?: string; conteneur?: string; eta?: string; arrivee_reelle?: string },
  ) {
    return shared<Record<string, unknown>>(`colis/${id}/transport`, { method: 'PATCH', body: input });
  },

  /**
   * Les colis du réseau, filtrés — réservé au personnel.
   *
   * Sert à faire remonter les colis « À recevoir » dans le Dashboard :
   * ils sont annoncés par des clients et vivent en base, pas dans le
   * store local.
   */
  list(params: { statut?: string; perPage?: number } = {}) {
    const query = new URLSearchParams();
    if (params.statut) query.set('statut', params.statut);
    query.set('per_page', String(params.perPage ?? 100));

    return shared<Record<string, unknown>[]>(`colis&${query.toString()}`);
  },
};

/* ------------------------------------------------------------------ */
/*  Réclamations                                                       */
/* ------------------------------------------------------------------ */

/** Les motifs, tels que le serveur les accepte. */
export const CLAIM_SUBJECTS = ['damaged', 'missing', 'delay', 'billing', 'wrong', 'other'] as const;
export type ClaimSubject = (typeof CLAIM_SUBJECTS)[number];

export type ClaimStatus = 'open' | 'in_progress' | 'resolved' | 'rejected' | 'withdrawn';

/**
 * Une réclamation, vue par celui qui l'a déposée.
 *
 * Le bloc `client` que reçoit le Dashboard n'est pas ici : le client
 * connaît son propre nom, et le lui renvoyer n'ajoute rien.
 */
export interface ApiClaim {
  id: string;
  reference: string;
  subject: ClaimSubject;
  message: string;
  photos: string[];
  status: ClaimStatus;
  parcelId: string | null;
  parcelReference: string | null;
  response: string | null;
  respondedBy: string | null;
  respondedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const claimsApi = {
  /**
   * Déposer une réclamation.
   *
   * `colis` est facultatif, et c'est voulu : un client qui n'a pas sa
   * référence sous les yeux doit pouvoir réclamer quand même. Une référence
   * inconnue n'est pas refusée non plus — elle est conservée telle qu'il
   * l'a tapée, et l'agence verra que le colis n'a pas été retrouvé.
   */
  create(input: { sujet: ClaimSubject; message: string; colis?: string; photos?: string[] }) {
    return shared<ApiClaim>('reclamations', { method: 'POST', body: input });
  },

  /** Ses propres réclamations, avec les réponses de l'agence. */
  mine() {
    return shared<ApiClaim[]>('reclamations/mes');
  },

  /**
   * Retirer une réclamation déposée par erreur.
   *
   * Le serveur ne l'accepte que tant que personne ne s'en est saisi : une
   * fois qu'un agent y travaille, elle appartient à la conversation.
   */
  withdraw(id: string) {
    return shared<ApiClaim>(`reclamations/${id}/retrait`, { method: 'POST' });
  },
};

/* ------------------------------------------------------------------ */
/*  Barème                                                             */
/* ------------------------------------------------------------------ */

/**
 * Le barème vient du serveur, jamais du téléphone.
 *
 * Un tarif au mètre cube saisi au siège doit s'appliquer au colis
 * enregistré à Foshan et au montant affiché sur le téléphone du client. En
 * garder une copie en dur dans l'application donnerait autant de barèmes
 * que de versions installées, et un client verrait un prix que l'agence ne
 * pratique plus.
 */
export interface ApiTariffs {
  seaPerCbm: number;
  groupagePerCbm: number;
  airPerKg: number;
  handlingFee: number;
  globalDiscountPercent: number;
  currency: string;
  revision: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export const tariffsApi = {
  current() {
    return shared<ApiTariffs>('tarifs');
  },
};

/* ------------------------------------------------------------------ */
/*  Consultation sans compte                                           */
/* ------------------------------------------------------------------ */

/**
 * Un colis vu par quelqu'un qui n'a pas de compte.
 *
 * Ce n'est pas un `Parcel` amputé : c'est un autre objet, et le type le dit.
 * Le serveur ne renvoie ici ni montant, ni photo, ni expéditeur, ni solde —
 * le numéro de téléphone n'est pas un mot de passe, et ce qui passe cette
 * porte doit rester sans conséquence pour qui le lirait par-dessus l'épaule.
 *
 * Les décrire comme un `Parcel` optionnel partout aurait été le plus court
 * chemin vers un écran qui affiche « 0 F » là où le serveur n'a rien dit.
 */
export interface GuestParcel {
  reference: string;
  trackingCode: string;
  productName: string;
  quantity: number;
  status: string;
  /** Libellé déjà traduit côté serveur, en français */
  statusLabel: string;
  mode: string;
  destinationCity: string | null;
  /** Volontairement abrégé : « Kouassi J. » */
  recipientName: string;
  carrierName: string | null;
  containerNumber: string | null;
  trackingUrl: string | null;
  etd: string | null;
  eta: string | null;
  arrivedAt: string | null;
  collectedAt: string | null;
  createdAt: string;
}

export const guestApi = {
  /**
   * Les colis rattachés à un numéro de téléphone, sans connexion.
   *
   * `POST` et non `GET` : le numéro est une donnée personnelle, et un `GET`
   * le déposerait dans les journaux du serveur et l'historique du
   * navigateur. Le serveur limite le débit ; un appel refusé remonte en
   * `ApiError` avec le code `trop_de_recherches`, que l'écran distingue
   * d'une panne réseau.
   */
  lookup(telephone: string) {
    return shared<GuestParcel[]>('colis/recherche', {
      method: 'POST',
      body: { telephone },
    });
  },
};

export const usersApi = {
  /**
   * Liste des comptes. Un agent la reçoit aussi : c'est une consultation,
   * pas une administration — le serveur refuse les écritures de son côté.
   */
  async list(
    params: { role?: string; statut?: string; search?: string; page?: number; perPage?: number } = {},
  ): Promise<ApiUserList> {
    const query = new URLSearchParams({ action: 'users' });
    if (params.role) query.set('role', params.role);
    if (params.statut) query.set('statut', params.statut);
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    query.set('per_page', String(params.perPage ?? 100));

    const data = await request<{ data: ApiUser[]; pagination: ApiPagination }>(
      `/api/auth.php?${query.toString()}`,
    );

    return { users: data.data ?? [], pagination: data.pagination };
  },

  /**
   * Création d'un compte du personnel. Réservée aux administrateurs : le
   * serveur retombe silencieusement sur le rôle `client` si le demandeur
   * n'en est pas un — c'est voulu, et c'est lui qui décide.
   *
   * Aucun écran ne l'utilise aujourd'hui ; la création de comptes du
   * personnel se fait depuis le Dashboard Web.
   */
  async create(input: {
    nom: string;
    prenom?: string;
    email: string;
    telephone?: string;
    password: string;
    role?: 'agent' | 'admin';
    agence?: string;
    code_acces?: string;
  }): Promise<ApiUser> {
    const data = await request<{ user: ApiUser }>('/api/auth.php?action=register', {
      method: 'POST',
      body: input,
    });
    return data.user;
  },

  /** Actif, inactif ou suspendu. Un compte qui n'est plus actif perd ses sessions. */
  async setStatus(id: number, statut: ApiStatut): Promise<ApiUser> {
    const data = await request<{ user: ApiUser }>('/api/auth.php?action=statut', {
      method: 'POST',
      body: { id, statut },
    });
    return data.user;
  },

  /** Changement de rôle. Le serveur révoque les jetons du compte visé. */
  async setRole(id: number, role: 'agent' | 'admin'): Promise<ApiUser> {
    const data = await request<{ user: ApiUser }>('/api/auth.php?action=role', {
      method: 'POST',
      body: { id, role },
    });
    return data.user;
  },
};

/* ------------------------------------------------------------------ */
/*  Fichiers                                                           */
/* ------------------------------------------------------------------ */

export interface ApiFile {
  uuid: string;
  nom: string;
  categorie: string;
  extension: string;
  mime: string;
  taille: number;
  taille_lisible: string;
  url: string;
  reference: string | null;
  user_id: number | null;
  created_at: string;
}

export const filesApi = {
  /**
   * Téléverse un fichier local (URI renvoyée par expo-image-picker
   * ou expo-camera).
   */
  async upload(file: { uri: string; name: string; type: string }, reference?: string): Promise<ApiFile> {
    const form = new FormData();
    // Le cast est nécessaire : la signature web de FormData ne connaît pas
    // la forme { uri, name, type } propre à React Native.
    form.append('fichier', file as unknown as Blob);
    if (reference) form.append('reference', reference);

    const data = await request<{ data: ApiFile }>('/api/upload.php?action=upload', {
      method: 'POST',
      body: form,
    });
    return data.data;
  },

  async list(params: { categorie?: string; reference?: string; page?: number } = {}): Promise<ApiFile[]> {
    const query = new URLSearchParams({ action: 'list' });
    if (params.categorie) query.set('categorie', params.categorie);
    if (params.reference) query.set('reference', params.reference);
    if (params.page) query.set('page', String(params.page));

    const data = await request<{ data: ApiFile[] }>(`/api/upload.php?${query.toString()}`);
    return data.data;
  },

  async remove(uuid: string): Promise<void> {
    await request('/api/upload.php?action=delete', { method: 'POST', body: { uuid } });
  },
};

/* ------------------------------------------------------------------ */
/*  Diagnostic                                                         */
/* ------------------------------------------------------------------ */

/**
 * Vérifie que l'URL de l'API répond. Utile au premier lancement pour
 * distinguer « mauvais mot de passe » de « mauvaise URL ».
 */
export async function pingApi(): Promise<{ ok: boolean; message: string; technical?: string }> {
  // Une adresse mal réglée se voit sans même appeler le serveur.
  const alerte = apiUrlWarning();
  if (alerte) return { ok: false, message: alerte, technical: `URL : ${API_BASE_URL}` };

  try {
    // `index.php` d'api_mobile ne demande pas de jeton et dit tout : version
    // de PHP, connexion MySQL, dossier des fichiers. C'est la réponse la plus
    // utile devant un « Serveur injoignable ».
    const accueil = await request<{
      base?: { connectee?: boolean; erreur?: string; piste?: string };
    }>('/index.php', { auth: false, noRetry: true });

    if (accueil.base && accueil.base.connectee === false) {
      // L'API répond, mais elle ne joint pas la base : la panne est ailleurs
      // que dans le réseau, et le dire évite de chercher au mauvais endroit.
      return {
        ok: false,
        message: 'API joignable, mais la base de données ne répond pas.',
        technical: [accueil.base.erreur, accueil.base.piste].filter(Boolean).join(' · '),
      };
    }

    return { ok: true, message: 'API joignable.' };
  } catch (error) {
    if (error instanceof ApiError) {
      // Un 401 signifie que l'API répond correctement : elle refuse juste
      // une requête sans jeton, ce qui est exactement le comportement attendu.
      if (error.kind === 'api' && error.status === 401) {
        return { ok: true, message: 'API joignable.' };
      }
      return { ok: false, message: error.message, technical: error.technical };
    }
    return { ok: false, message: 'Erreur inconnue.' };
  }
}

/**
 * Cherche où répond réellement l'API.
 *
 * Un « 404 » ou une page HTML signifie presque toujours que le dossier
 * `api-cargo` n'est pas là où on le croit. On essaie donc les
 * emplacements plausibles et on renvoie un rapport lisible, à lire
 * avant de suspecter le mot de passe.
 */
export async function diagnoseApi(): Promise<string> {
  // Le premier candidat est l'adresse attendue ; les suivants sont les
  // erreurs de configuration les plus fréquentes après le déménagement de
  // l'API dans `api_mobile`. Celui qui répond en JSON dit où se trouve
  // réellement le dossier.
  const racine = API_BASE_URL.replace(/\/api_mobile\/?$/i, '');
  const candidats = [
    `${API_BASE_URL}/index.php`,
    `${API_BASE_URL}/api/login.php`,
    `${racine}/api_mobile/api/login.php`,
    `${racine}/api-cargo/api_mobile/api/login.php`,
    // L'ancienne API, laissée en place sur le serveur : si elle seule
    // répond, c'est que `api_mobile` n'a pas encore été déposé.
    `${racine}/api/login.php`,
  ];

  const lignes = [`URL configurée : ${API_BASE_URL}`];

  const alerte = apiUrlWarning();
  if (alerte) lignes.push(`⚠ ${alerte}`);
  lignes.push('');

  for (const cible of candidats) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);

      const reponse = await fetch(cible, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal });
      clearTimeout(timer);

      const brut = await reponse.text();
      let verdict: string;

      try {
        const json = JSON.parse(brut) as ApiEnvelope;
        // Le point d'entrée refuse le GET : c'est exactement le signe
        // qu'on est au bon endroit.
        verdict = json.message?.includes('POST')
          ? 'OK — le point d’entrée répond en JSON'
          : `JSON reçu : ${snippet(brut, 120)}`;
      } catch {
        verdict = `pas du JSON (HTTP ${reponse.status}) : ${snippet(brut, 120)}`;
      }

      lignes.push(`${cible}\n  → ${verdict}`);
    } catch (error) {
      lignes.push(`${cible}\n  → injoignable : ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return lignes.join('\n');
}
