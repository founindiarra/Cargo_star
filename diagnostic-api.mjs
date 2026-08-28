/**
 * DIAGNOSTIC DE LA CONNEXION À L'API MOBILE — CARGO STAR
 *
 * À lancer depuis VOTRE poste, pas depuis le serveur : c'est le seul moyen
 * de savoir si `api-cargo/api_mobile` est réellement joignable **depuis
 * l'extérieur**. Le dossier peut exister sur le serveur sans être servi.
 *
 *   node diagnostic-api.mjs
 *   node diagnostic-api.mjs https://api-cargo.aeemci-ce.ci/api_mobile
 *
 * Aucune dépendance : Node 18 ou plus suffit.
 *
 * Le script répond, dans l'ordre, aux dix questions à se poser :
 *
 *   1. le nom de domaine se résout-il ?          → DNS
 *   2. le serveur accepte-t-il la connexion ?    → réseau, port, pare-feu
 *   3. le certificat HTTPS est-il valide ?       → SSL
 *   4. quelle est l'adresse publique d'api_mobile ?
 *   5. le serveur exécute-t-il le PHP ?          → ou le renvoie-t-il en texte
 *   6. l'API répond-elle en JSON ?
 *   7. l'API joint-elle MySQL ?
 *   8. les points d'entrée utilisateurs répondent-ils ?
 *   9. l'en-tête Authorization arrive-t-il jusqu'à PHP ?
 *  10. les en-têtes CORS sont-ils présents ?
 *
 * Rien n'est modifié sur le serveur : le script ne fait que lire, plus une
 * tentative de connexion avec un mot de passe volontairement faux.
 */

import { lookup } from 'node:dns/promises';

/* ------------------------------------------------------------------ */
/*  Réglages                                                           */
/* ------------------------------------------------------------------ */

const BASE = (process.argv[2] || 'https://api-cargo.aeemci-ce.ci/api_mobile').replace(/\/+$/, '');
const DELAI = 12000;

/** Compte servant à éprouver le point d'entrée de connexion. */
const COMPTE = process.env.CARGO_TEST_LOGIN || 'admin@cargo-star.com';

const vert = (s) => `\x1b[32m${s}\x1b[0m`;
const rouge = (s) => `\x1b[31m${s}\x1b[0m`;
const jaune = (s) => `\x1b[33m${s}\x1b[0m`;
const gris = (s) => `\x1b[90m${s}\x1b[0m`;

const titre = (s) => console.log(`\n\x1b[1m— ${s} —\x1b[0m`);
const ok = (s, d = '') => console.log(`  ${vert('ok')}   ${s}${d ? gris(` — ${d}`) : ''}`);
const ko = (s, d = '') => console.log(` ${rouge('ÉCHEC')} ${s}${d ? gris(`\n        ${d}`) : ''}`);
const info = (s) => console.log(`  ${gris('·')}    ${s}`);

/** Ce qu'on a appris, pour le verdict final. */
const constats = [];
const note = (cle, valeur) => constats.push([cle, valeur]);

/* ------------------------------------------------------------------ */
/*  Appel HTTP tolérant                                                */
/* ------------------------------------------------------------------ */

/**
 * Appelle une URL et rend tout ce qu'on peut en apprendre, y compris quand
 * ça échoue. La cause exacte d'un échec réseau est dans `error.cause.code` :
 * c'est elle qui distingue un DNS mort d'un certificat invalide.
 */
async function appeler(url, options = {}) {
  const debut = Date.now();
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), DELAI);

  try {
    const reponse = await fetch(url, { ...options, signal: controle.signal, redirect: 'manual' });
    const brut = await reponse.text();

    let json = null;
    try {
      json = JSON.parse(brut);
    } catch {
      /* pas du JSON — on garde le texte brut */
    }

    return {
      joignable: true,
      statut: reponse.status,
      type: reponse.headers.get('content-type') || '',
      emplacement: reponse.headers.get('location') || '',
      cors: reponse.headers.get('access-control-allow-origin') || '',
      serveur: reponse.headers.get('server') || '',
      ms: Date.now() - debut,
      json,
      brut,
    };
  } catch (e) {
    const cause = e?.cause?.code || e?.code || (e?.name === 'AbortError' ? 'TIMEOUT' : '') || '';
    return {
      joignable: false,
      erreur: e?.message ?? String(e),
      code: cause,
      ms: Date.now() - debut,
    };
  } finally {
    clearTimeout(minuteur);
  }
}

/** Traduit un code d'erreur réseau en cause lisible. */
function expliquer(code, hote) {
  switch (code) {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return `DNS : le nom « ${hote} » ne se résout pas. Le sous-domaine n'existe pas, ou il n'est pas encore propagé.`;
    case 'ECONNREFUSED':
      return `Le serveur refuse la connexion sur ce port. Le service web n'écoute pas là.`;
    case 'ETIMEDOUT':
    case 'TIMEOUT':
      return `Aucune réponse en ${DELAI / 1000} s. Pare-feu, ou serveur surchargé.`;
    case 'CERT_HAS_EXPIRED':
      return `Certificat HTTPS expiré. Le téléphone refusera la connexion sans message clair.`;
    case 'ERR_TLS_CERT_ALTNAME_INVALID':
      return `Le certificat HTTPS ne couvre pas ce sous-domaine. C'est la panne qui affiche « Serveur injoignable » sans autre explication.`;
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
    case 'SELF_SIGNED_CERT_IN_CHAIN':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
      return `Chaîne de certificats incomplète ou auto-signée. Un navigateur passe outre, un téléphone non.`;
    case 'ECONNRESET':
      return `Connexion coupée par le serveur en cours d'échange.`;
    default:
      return code ? `Code réseau : ${code}` : '';
  }
}

console.log(`\n\x1b[1mDIAGNOSTIC — API Mobile CARGO STAR\x1b[0m`);
console.log(gris(`Adresse testée : ${BASE}`));
console.log(gris(`Depuis         : ce poste, à l'extérieur du serveur`));

let cible;
try {
  cible = new URL(BASE);
} catch {
  ko("l'adresse n'est pas une URL valide", BASE);
  process.exit(1);
}

/* ══════════════════ 1. DNS ═════════════════════════════════════════ */
titre('1. Nom de domaine');

try {
  const { address, family } = await lookup(cible.hostname);
  ok(`« ${cible.hostname} » se résout`, `IPv${family} ${address}`);
  note('dns', true);
} catch (e) {
  ko(`« ${cible.hostname} » ne se résout pas`, expliquer(e.code, cible.hostname));
  note('dns', false);
  console.log(
    `\n${rouge('VERDICT')} : le nom de domaine n'existe pas côté DNS. L'application ne peut ` +
      `pas joindre le serveur, quel que soit le code.\nCréez le sous-domaine dans le panneau ` +
      `d'hébergement, ou utilisez un nom qui existe déjà.\n`,
  );
  process.exit(1);
}

/* ══════════════════ 2 & 3. Connexion et TLS ════════════════════════ */
titre('2. Connexion et certificat HTTPS');

// Un serveur local en HTTP est normal pendant le développement ; c'est le
// HTTP vers l'extérieur qu'Android refuse.
const estLocal = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(
  cible.hostname,
);

if (cible.protocol !== 'https:' && !estLocal) {
  console.log(
    `  ${jaune('!')}    l'adresse est en ${cible.protocol.replace(':', '')} — ` +
      `Android bloque le trafic en clair par défaut : sur un téléphone, la requête échouera.`,
  );
  note('http_clair', true);
} else if (cible.protocol !== 'https:') {
  info(`adresse locale en clair — normal en développement, à passer en HTTPS pour le serveur`);
}

const racine = await appeler(`${cible.origin}/`);
if (racine.joignable) {
  ok('le serveur répond', `HTTP ${racine.statut}${racine.serveur ? ` · ${racine.serveur}` : ''} · ${racine.ms} ms`);
  note('serveur', true);
} else {
  ko('le serveur ne répond pas', expliquer(racine.code, cible.hostname) || racine.erreur);
  note('serveur', false);
  console.log(
    `\n${rouge('VERDICT')} : c'est bien cette panne que l'application signale par ` +
      `« Serveur injoignable ». Elle est côté réseau ou côté serveur, pas côté application.\n`,
  );
  process.exit(1);
}

/* ══════════════════ 4. Où répond api_mobile ? ══════════════════════ */
titre("4. Emplacement public d'api_mobile");

// Les emplacements plausibles selon la façon dont le sous-domaine a été
// configuré : il peut pointer sur `api-cargo`, ou sur le dossier au-dessus.
const candidats = [
  `${BASE}/index.php`,
  `${BASE}/api/login.php`,
  `${cible.origin}/api-cargo/api_mobile/index.php`,
  `${cible.origin}/api_mobile/index.php`,
  `${cible.origin}/public_html/api-cargo/api_mobile/index.php`,
];

let trouve = null;
for (const url of [...new Set(candidats)]) {
  const r = await appeler(url);

  if (!r.joignable) {
    ko(url.replace(cible.origin, ''), expliquer(r.code, cible.hostname) || r.erreur);
    continue;
  }

  const estJson = Boolean(r.json);
  const estPhpBrut = !estJson && /^\s*<\?php/.test(r.brut);
  const estHtml = !estJson && /<html|<!doctype/i.test(r.brut);

  let verdict;
  if (estJson) verdict = vert(`JSON · HTTP ${r.statut}`);
  else if (estPhpBrut) verdict = rouge(`le PHP est renvoyé en TEXTE — non exécuté`);
  else if (r.statut === 404) verdict = jaune('404 — rien à cette adresse');
  else if (estHtml) verdict = jaune(`HTML · HTTP ${r.statut} — page de l'hébergeur`);
  else verdict = jaune(`HTTP ${r.statut} · ${r.type || 'type inconnu'}`);

  console.log(`  ${url.replace(cible.origin, '')}\n      → ${verdict}`);

  if (estPhpBrut) note('php_non_execute', url);
  if (estJson && !trouve) trouve = { url, r };
}

if (!trouve) {
  note('trouve', false);
  console.log(
    `\n${rouge('VERDICT')} : aucune de ces adresses ne renvoie du JSON.\n` +
      `  · Si tout répond 404 : le dossier api_mobile n'est pas là où l'application le cherche.\n` +
      `    Déposez-le, ou corrigez EXPO_PUBLIC_API_URL / app.json.\n` +
      `  · Si le PHP revient en texte : le serveur n'exécute pas PHP dans ce dossier.\n` +
      `  · Si c'est du HTML : c'est une page d'erreur de l'hébergeur, lisez-la dans un navigateur.\n`,
  );
  process.exit(1);
}

ok("api_mobile répond en JSON", trouve.url);
note('trouve', trouve.url);

const attendue = trouve.url.replace(/\/index\.php$/, '').replace(/\/api\/login\.php$/, '');
if (attendue !== BASE) {
  console.log(
    `  ${jaune('!')}    l'API ne répond pas à l'adresse configurée.\n` +
      `        configurée : ${BASE}\n` +
      `        réelle     : ${attendue}\n` +
      `        → mettez EXPO_PUBLIC_API_URL (ou expo.extra.apiUrl) sur l'adresse réelle.`,
  );
  note('mauvaise_url', attendue);
}

/* ══════════════════ 5 à 7. PHP, JSON, MySQL ════════════════════════ */
titre('5. PHP, JSON et MySQL');

const accueil = trouve.r.json?.base ? trouve.r : await appeler(`${attendue}/index.php`);
const corps = accueil.json ?? {};

if (corps.php) ok('PHP est exécuté', `version ${corps.php}`);
else info("l'API répond en JSON, donc PHP est bien exécuté");

if (corps.base) {
  if (corps.base.connectee) {
    ok('MySQL répond', `base « ${corps.base.base} » · ${corps.base.comptes} compte(s)`);
    note('mysql', true);
  } else {
    ko('MySQL ne répond pas', `${corps.base.erreur ?? ''} ${corps.base.piste ?? ''}`.trim());
    note('mysql', false);
  }
} else {
  info("cette version de l'API ne rapporte pas l'état de MySQL — le test de connexion ci-dessous tranchera");
}

if (corps.uploads) {
  if (corps.uploads.accessible) ok('dossier uploads inscriptible', corps.uploads.url);
  else ko('dossier uploads non inscriptible', 'droits 755 attendus sur api_mobile/uploads');
}

/* ══════════════════ 8. Points d'entrée utilisateurs ════════════════ */
titre('8. Points d’entrée de gestion des utilisateurs');

// Un mot de passe volontairement faux : on éprouve le chemin complet
// application → PHP → MySQL sans ouvrir de session.
const connexion = await appeler(`${attendue}/api/login.php?action=login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({ identifiant: COMPTE, password: 'mot-de-passe-volontairement-faux' }),
});

if (!connexion.joignable) {
  ko('POST vers login.php impossible', expliquer(connexion.code, cible.hostname) || connexion.erreur);
} else if (!connexion.json) {
  ko(
    `login.php ne renvoie pas du JSON (HTTP ${connexion.statut})`,
    connexion.brut.slice(0, 200).replace(/\s+/g, ' '),
  );
  note('login_non_json', true);
} else if (connexion.json.success === false) {
  // C'est le résultat attendu : le serveur a lu la requête, interrogé MySQL
  // et refusé. Toute la chaîne fonctionne.
  ok('login.php répond et refuse un mauvais mot de passe', `« ${connexion.json.message} »`);
  note('login', true);

  if (/base de données/i.test(connexion.json.message ?? '')) {
    ko('… mais le refus vient de MySQL, pas du mot de passe', connexion.json.detail ?? '');
    note('mysql', false);
  }
} else {
  console.log(`  ${jaune('!')}    login.php a accepté ce mot de passe — inattendu.`);
}

// Le point d'entrée protégé doit répondre 401 en JSON, pas une page HTML.
const protege = await appeler(`${attendue}/api/auth.php?action=me`, {
  headers: { Accept: 'application/json', Authorization: 'Bearer jeton-invalide-de-test' },
});

if (protege.json?.code === 'non_authentifie') {
  ok('auth.php?action=me refuse proprement un jeton invalide', 'HTTP 401 en JSON');
  note('protege', true);
} else if (protege.json) {
  console.log(`  ${jaune('!')}    réponse inattendue de auth.php : ${JSON.stringify(protege.json).slice(0, 160)}`);
} else {
  ko(`auth.php ne renvoie pas du JSON (HTTP ${protege.statut})`, protege.brut?.slice(0, 200));
}

/* ══════════════════ 9. En-tête Authorization ═══════════════════════ */
titre('9. En-tête Authorization');

if (typeof corps.authorization_recu === 'boolean') {
  const avec = await appeler(`${attendue}/index.php`, {
    headers: { Authorization: 'Bearer test-de-passage' },
  });

  if (avec.json?.authorization_recu) {
    ok("l'en-tête Authorization arrive jusqu'à PHP");
    note('authorization', true);
  } else {
    ko(
      "l'en-tête Authorization n'arrive PAS jusqu'à PHP",
      "C'est la panne qui laisse la connexion réussir puis fait répondre 401 à tout le reste.\n" +
        '        Vérifiez que le .htaccess livré est bien présent dans api_mobile/.',
    );
    note('authorization', false);
  }
} else {
  info("cette version de l'API ne rapporte pas la réception de l'en-tête");
}

/* ══════════════════ 10. CORS ═══════════════════════════════════════ */
titre('10. CORS');

const prevol = await appeler(`${attendue}/api/login.php?action=login`, {
  method: 'OPTIONS',
  headers: {
    Origin: 'http://localhost:8081',
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'content-type,authorization',
  },
});

if (prevol.joignable && (prevol.cors === '*' || prevol.cors)) {
  ok('la requête de contrôle CORS passe', `Access-Control-Allow-Origin: ${prevol.cors}`);
  note('cors', true);
} else if (prevol.joignable) {
  ko(
    'aucun en-tête CORS sur la requête de contrôle',
    "Sans effet sur un téléphone, mais bloquant pour l'application en version web.",
  );
  note('cors', false);
} else {
  ko('la requête de contrôle CORS échoue', expliquer(prevol.code, cible.hostname) || prevol.erreur);
}

/* ══════════════════ Verdict ════════════════════════════════════════ */
const lu = Object.fromEntries(constats);
titre('Verdict');

const problemes = [];
if (lu.php_non_execute) problemes.push(`le serveur ne fait pas exécuter le PHP de ${lu.php_non_execute}`);
if (lu.mauvaise_url) problemes.push(`l'application appelle ${BASE} alors que l'API répond sur ${lu.mauvaise_url}`);
if (lu.mysql === false) problemes.push("l'API ne joint pas MySQL — voir les identifiants de api_mobile/config/config.php");
if (lu.authorization === false) problemes.push("l'en-tête Authorization n'atteint pas PHP — .htaccess manquant");
if (lu.cors === false) problemes.push('aucun en-tête CORS (bloquant en version web seulement)');
if (lu.login_non_json) problemes.push('login.php ne renvoie pas du JSON');
if (lu.http_clair) problemes.push("l'adresse est en HTTP simple — Android la refusera");

if (problemes.length === 0) {
  console.log(
    `  ${vert('La chaîne complète fonctionne.')}\n` +
      `  Application → ${lu.trouve.replace(/\/index\.php$/, '')} → MySQL\n\n` +
      `  Si l'application affiche encore « Serveur injoignable », la cause est locale au\n` +
      `  téléphone : réseau du téléphone, ou adresse pointant sur « localhost ».\n`,
  );
} else {
  console.log(`  ${rouge(`${problemes.length} cause(s) identifiée(s) :`)}`);
  problemes.forEach((p, i) => console.log(`    ${i + 1}. ${p}`));
  console.log('');
}
