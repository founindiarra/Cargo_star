/**
 * Parcours de vérification de l'application Mobile CARGO STAR.
 *
 * L'application est exécutée pour de vrai — c'est le même code que sur le
 * téléphone, servi en version web — et elle parle à `api-cargo/api_mobile`,
 * qui parle à MySQL. Rien n'est simulé.
 *
 *   Application Mobile  →  api-cargo/api_mobile  →  MySQL
 *                                                    ↑
 *                                        contrôlé ici, en direct
 *
 * Deux questions sont posées à chaque étape :
 *   1. l'écran fonctionne-t-il toujours après le changement d'API ?
 *   2. l'application appelle-t-elle bien api_mobile, et rien d'autre ?
 *
 * On navigue en TOUCHANT l'interface, jamais en changeant l'adresse : c'est
 * ainsi que l'application est utilisée sur un téléphone, et c'est la seule
 * façon d'éprouver la session telle qu'elle vit réellement.
 *
 *   node verify-mobile.mjs
 */
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const FRONT = process.env.FRONT ?? 'http://127.0.0.1:4190'
const API = process.env.API ?? 'http://127.0.0.1:8093/api_mobile'
const SOCKET = process.env.MYSQL_SOCKET ?? '/tmp/mysqlrun/mysql.sock'
const SCHEMA = process.env.MYSQL_DB ?? 'capbvkkqah_cargo_star'
const SHOTS = '/home/claude/shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const consoleErrors = []
/** Toutes les requêtes partant vers l'hôte de l'API. */
const apiCalls = []

function check(label, ok, detail = '') {
  results.push({ label, ok: Boolean(ok) })
  console.log(`${ok ? '  ok  ' : ' ÉCHEC'} ${label}${detail ? ` — ${detail}` : ''}`)
}

/** Interrogation directe de MySQL, sans passer par l'API. */
function sql(query) {
  const out = execFileSync('mysql', [`--socket=${SOCKET}`, '-uroot', '-N', '-B', SCHEMA, '-e', query], {
    encoding: 'utf8',
  }).trim()
  return out ? out.split('\n').map((l) => l.split('\t')) : []
}

const quote = (v) => `'${String(v).replace(/'/g, "''")}'`

function rowOf(email) {
  const [row] = sql(
    `SELECT id, nom, prenom, role, statut, password_hash, ville, token_version
       FROM cargo_users WHERE email = ${quote(email)}`,
  )
  if (!row) return null
  const [id, nom, prenom, role, statut, hash, ville, tv] = row
  return { id, nom, prenom, role, statut, hash, ville, tv: Number(tv) }
}

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
// Taille d'un téléphone : c'est la mise en page réellement livrée.
const page = await browser.newPage({ viewport: { width: 430, height: 920 } })

/**
 * Deux bruits sont écartés, et seulement ceux-là :
 *  - les erreurs React #418/#423/#425, différences d'hydratation propres à
 *    l'export statique d'Expo pour le web, absentes sur un téléphone ;
 *  - jsQR, chargé depuis un CDN par le scanner en version web, inaccessible
 *    depuis ce conteneur. Sur le téléphone, le scan passe par expo-camera.
 * Le reste compte.
 */
const BRUIT =
  /Failed to load resource|ERR_FAILED|ERR_ABORTED|status of 4|status of 5|Minified React error #(418|423|425)|jsQR/

page.on('console', (m) => m.type() === 'error' && !BRUIT.test(m.text()) && consoleErrors.push(m.text()))
page.on('pageerror', (e) => !BRUIT.test(e.message) && consoleErrors.push(`[pageerror] ${e.message}`))

// Le journal des appels sert de preuve : c'est lui qui dira, à la fin, que
// plus rien ne part vers l'ancienne API.
const apiHost = new URL(API).origin
page.on('request', (r) => {
  if (r.url().startsWith(apiHost)) apiCalls.push(`${r.method()} ${r.url()}`)
})

const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
const text = () => page.locator('body').innerText()

/** Touche un libellé visible à l'écran. */
async function tap(label, wait = 1200) {
  await page.getByText(label, { exact: true }).first().click()
  await page.waitForTimeout(wait)
}

/** Touche un onglet de la barre du bas. */
async function tab(label, wait = 1300) {
  await page.locator('[role=tab]', { hasText: label }).first().click()
  await page.waitForTimeout(wait)
}

const stamp = String(Date.now()).slice(-6)
const clientMail = `mobile.${stamp}@cargostar.com`

/* ═══════════════════════ 1. L'API répond ═══════════════════════════════ */
console.log('\n— L’API Mobile —')

const accueil = await fetch(`${API}/index.php`).then((r) => r.json())
check('api_mobile répond', accueil.success === true)
check('MySQL est joignable depuis l’API', accueil.base?.connectee === true, accueil.base?.erreur ?? '')
check("l'URL des fichiers suit le dossier", String(accueil.uploads?.url ?? '').includes('/api_mobile/uploads'))

/* ═══════════════════════ 2. Démarrage ══════════════════════════════════ */
console.log('\n— Démarrage —')

await page.goto(`${FRONT}/`, { waitUntil: 'networkidle' })
await page.evaluate(() => {
  try {
    localStorage.clear()
  } catch {}
})
await page.goto(`${FRONT}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2600)

check('choix de la langue au premier lancement', /langue|Français/i.test(await text()))
await tap('Continuer', 2400)
check('écran d’accueil', /Bienvenue/i.test(await text()))
await shot('m01-accueil')

/* ═══════════════════════ 3. Connexion ══════════════════════════════════ */
console.log('\n— Connexion —')

await tap('Se connecter', 1600)
const champs = page.locator('input:visible')
await champs.nth(0).fill('admin@cargo-star.com')
await champs.nth(1).fill('mauvais-mot-de-passe')
await page.getByText('Se connecter', { exact: true }).last().click()
await page.waitForTimeout(2400)

check(
  'mot de passe faux : refus affiché, pas de session',
  page.url().includes('/login') && /incorrect|invalide|refus|identifiant/i.test(await text()),
)
await shot('m02-connexion-refusee')

await champs.nth(1).fill('Admin@2026')
await page.getByText('Se connecter', { exact: true }).last().click()
await page.waitForTimeout(3200)

check('connexion réelle contre api_mobile', !page.url().includes('/login'), page.url())
check(
  'le rôle renvoyé par le serveur décide de l’espace d’arrivée',
  page.url().includes('/agent'),
  page.url(),
)
check(
  'l’appel est bien parti vers api_mobile',
  apiCalls.some((c) => c.includes('/api_mobile/api/login.php?action=login')),
)

// La connexion doit avoir laissé une trace en base : c'est la preuve que la
// chaîne va jusqu'à MySQL et pas seulement jusqu'à PHP.
const [[derniere]] = sql(
  "SELECT derniere_connexion FROM cargo_users WHERE email = 'admin@cargo-star.com'",
)
check('MySQL a enregistré la connexion', Boolean(derniere) && derniere !== 'NULL', derniere)
await shot('m03-dashboard-agent')

/* ═══════════════════════ 4. Dashboard Agent ════════════════════════════ */
console.log('\n— Dashboard Agent —')

const dash = await text()
check('tableau de bord peuplé', dash.length > 400, `${dash.length} caractères`)
check('le nom du compte vient de la base', /Cargo Star|Administrateur/i.test(dash))

await tab('Colisage')
check('tableau de colisage', /colisage|carton|CBM|poids|kg/i.test(await text()))
await shot('m04-colisage')

await tab('Scanner')
check('scan QR Code', /scan|QR|référence|caméra/i.test(await text()))
await shot('m05-scan')

await tab('Colis')
const colis = await text()
check('liste des colis', /CS-|colis/i.test(colis))
check('statut de paiement affiché', /payé|impayé|non payé|solde/i.test(colis))
await shot('m06-colis')

// Recherche dans la liste des colis
const recherche = page.locator('input:visible').first()
if ((await recherche.count()) > 0) {
  await recherche.fill('CS')
  await page.waitForTimeout(900)
  check('recherche dans les colis', (await text()).includes('CS'))
  await recherche.fill('')
  await page.waitForTimeout(600)
}

/* — Fiche d'un colis, suivi, statut — */
// La liste défile dans un conteneur interne : `scrollIntoView` du
// navigateur n'y suffit pas, il faut faire tourner la molette au-dessus.
const premier = page.getByText(/^CS-/).locator('visible=true').first()
if ((await premier.count()) > 0) {
  await page.mouse.move(215, 500)
  for (let i = 0; i < 6; i += 1) {
    const boite = await premier.boundingBox()
    if (boite && boite.y > 150 && boite.y < 700) break
    await page.mouse.wheel(0, 220)
    await page.waitForTimeout(250)
  }
  const boite = await premier.boundingBox()
  await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2)
  await page.waitForTimeout(1800)
  const fiche = await text()
  check('fiche colis ouverte', /CS-/.test(fiche))
  check('suivi et historique du colis', /historique|suivi|étape|préparation|reçu|parti|arrivé/i.test(fiche))
  check('détail du montant', /montant|prix|total|FCFA|solde/i.test(fiche))
  await shot('m07-fiche-colis')
  await page.goBack()
  await page.waitForTimeout(1400)
}

await tab('Plus')
const plus = await text()
check('menu « Plus »', plus.length > 200)
check('le compte connecté est affiché', /admin@cargo-star\.com|Administrateur/i.test(plus))
await shot('m08-plus')

/* ═══════════════════════ 4 bis. Gestion des utilisateurs ═══════════════ */
console.log('\n— Gestion des utilisateurs —')

// L'écran affichait jusqu'ici une liste fixe. Il doit maintenant montrer
// exactement les comptes du personnel présents dans MySQL.
/** Ouvre « Utilisateurs » depuis le menu « Plus », en faisant défiler. */
async function ouvrirUtilisateurs() {
  await page.mouse.move(215, 500)
  for (let i = 0; i < 8; i += 1) {
    const lien = page.getByText('Utilisateurs', { exact: true }).locator('visible=true').first()
    const boite = (await lien.count()) > 0 ? await lien.boundingBox() : null
    if (boite && boite.y > 120 && boite.y < 780) {
      await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2)
      break
    }
    await page.mouse.wheel(0, 260)
    await page.waitForTimeout(250)
  }
  await page.waitForTimeout(2600)
}

await ouvrirUtilisateurs()

const ecranComptes = await text()
check(
  'l’écran interroge réellement l’API',
  apiCalls.some((c) => c.includes('/api_mobile/api/auth.php?action=users')),
)

// Comparaison directe avec la base : ni plus, ni moins.
const personnel = sql(
  "SELECT email, nom, role FROM cargo_users WHERE role IN ('admin','agent') ORDER BY email",
)
check(
  'chaque compte du personnel de MySQL est affiché',
  personnel.length > 0 && personnel.every(([mail]) => ecranComptes.includes(mail)),
  `${personnel.length} compte(s) en base`,
)

// Un client ne doit pas apparaître : cet écran administre le personnel.
const [unClient] = sql("SELECT email FROM cargo_users WHERE role = 'client' LIMIT 1")
if (unClient) {
  check('les comptes clients ne sont pas mélangés au personnel', !ecranComptes.includes(unClient[0]), unClient[0])
}

check('aucun rôle « Superviseur » à l’écran', !/Superviseur/i.test(ecranComptes))
check(
  'les rôles affichés sont ceux de la base',
  personnel.every(([, , role]) =>
    new RegExp(role === 'admin' ? 'Administrateur' : 'Agent').test(ecranComptes),
  ),
)
await shot('m08b-utilisateurs')

// Panne d'API : l'écran doit le dire et proposer de réessayer, pas rester
// vide. On coupe la route puis on revient sur l'écran — sans recharger la
// page, ce qui couperait aussi la session.
// Le filtre porte sur l'URL réelle : `?` est un joker dans les motifs
// Playwright, une fonction est plus sûre ici.
await page.route(
  (url) => url.pathname.endsWith('/auth.php') && url.searchParams.get('action') === 'users',
  (route) => route.abort(),
)
await tab('Plus')
await ouvrirUtilisateurs()

const panne = await text()
check('panne d’API : l’écran le dit', /injoignable|erreur|serveur/i.test(panne))
check('panne d’API : un bouton propose de réessayer', /Réessayer/i.test(panne))
await shot('m08c-utilisateurs-panne')

await page.unrouteAll()
await tab('Plus')

/* ═══════════════════════ 5. Inscription d'un client ════════════════════ */
console.log('\n— Inscription d’un client —')

// Déconnexion, puis création d'un compte : le parcours complet d'un client.
// Quitter l'espace agent demande confirmation — c'est une action qui coupe
// la session sur tous les appareils.
await page.mouse.move(215, 500)
for (let i = 0; i < 8; i += 1) {
  const bouton = page.getByText('Quitter l’espace agent', { exact: true }).locator('visible=true').first()
  const boite = (await bouton.count()) > 0 ? await bouton.boundingBox() : null
  if (boite && boite.y > 120 && boite.y < 780) {
    await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2)
    break
  }
  await page.mouse.wheel(0, 260)
  await page.waitForTimeout(250)
}
await page.waitForTimeout(1200)
check('confirmation demandée avant de quitter la session', /vraiment vous déconnecter/i.test(await text()))
await page.getByText('Confirmer', { exact: true }).locator('visible=true').first().click()
await page.waitForTimeout(2600)
check('déconnexion effectuée', !page.url().includes('/agent'), page.url())
check(
  'la déconnexion a bien appelé api_mobile',
  apiCalls.some((c) => c.includes('/api_mobile/api/login.php?action=logout')),
)

// Le jeton doit être invalidé côté base : token_version incrémenté.
const apresLogout = rowOf('admin@cargo-star.com')
check('MySQL a révoqué les jetons du compte', apresLogout.tv > 0, `token_version = ${apresLogout.tv}`)

await page.goto(`${FRONT}/register`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2200)

const inscription = page.locator('input:visible')
const nb = await inscription.count()
check('formulaire d’inscription ouvert', nb >= 4, `${nb} champs`)

// Nom complet, e-mail, téléphone, mot de passe, confirmation — l'ordre de
// l'écran. Le nom complet est un seul champ : le serveur le découpe.
await inscription.nth(0).fill('Verification Mobile')
await inscription.nth(1).fill(clientMail)
await inscription.nth(2).fill(`+22505${stamp}`)
await inscription.nth(3).fill('Mobile2026')
await inscription.nth(4).fill('Mobile2026')

// Le pays est obligatoire depuis l'ajout du sélecteur : sans lui, le bouton
// « Créer mon compte » reste désactivé et l'inscription n'aboutit pas.
const boutonPays = page.locator('[role=button][aria-label="Pays"]').locator('visible=true').first()
if ((await boutonPays.count()) > 0) {
  await boutonPays.scrollIntoViewIfNeeded()
  await boutonPays.click()
  await page.waitForTimeout(1400)
  const recherche = page.locator('input:visible').last()
  await recherche.fill('Côte')
  await page.waitForTimeout(800)
  await page.getByText('Côte d’Ivoire', { exact: true }).locator('visible=true').first().click()
  await page.waitForTimeout(1400)
}
await shot('m09-inscription')

await page.getByText('Créer mon compte', { exact: true }).locator('visible=true').last().click()
await page.waitForTimeout(3600)

const enBase = rowOf(clientMail)
check('le compte est écrit dans MySQL', Boolean(enBase), enBase ? `id ${enBase.id}` : '—')
check(
  'le mot de passe est haché, jamais en clair',
  Boolean(enBase?.hash) && enBase.hash.startsWith('$2y$') && !enBase.hash.includes('Mobile2026'),
  enBase?.hash?.slice(0, 7),
)
check('rôle client attribué par le serveur', enBase?.role === 'client', enBase?.role)
check(
  'l’inscription est bien passée par api_mobile',
  apiCalls.some((c) => c.includes('/api_mobile/api/auth.php?action=register')),
)
check('le client atterrit dans son espace, pas dans celui des agents', !page.url().includes('/agent'), page.url())
await shot('m10-espace-client')

/* ═══════════════════════ 6. Espace client ══════════════════════════════ */
console.log('\n— Espace client —')

const client = await text()
check('accueil client affiché', client.length > 300)
check('suivi de colis proposé', /suivre|suivi|référence/i.test(client))
await shot('m11-accueil-client')

// Agences — donnée de l'application, qui doit continuer de fonctionner.
await page.goto(`${FRONT}/agencies`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1800)
const agences = await text()
check('liste des agences', /Abidjan|Foshan|Guangzhou|Istanbul|Bamako|Dakar/i.test(agences))
await shot('m12-agences')

/* ═══════════════════════ 7. Adressage ══════════════════════════════════ */
console.log('\n— Adressage —')

const chemins = [...new Set(apiCalls.map((c) => c.replace(apiHost, '')))]

check(
  'tous les appels passent par api_mobile',
  apiCalls.length > 0 && apiCalls.every((c) => c.includes('/api_mobile/')),
  `${apiCalls.length} appel(s)`,
)
// L'ancienne API vivait à `<hôte>/api/…`. Aucun appel ne doit plus y aller.
check(
  'aucun appel vers l’ancienne API',
  !chemins.some((c) => /^(GET|POST|PUT|PATCH|DELETE)?\s*\/api\//.test(c)),
)

console.log('\n  appels observés :')
for (const c of chemins) console.log('   ', c)

/* ═══════════════════════ Bilan ═════════════════════════════════════════ */
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} contrôles réussis.`)
if (failed.length) console.log('Échecs :', failed.map((f) => f.label).join(' | '))
console.log(consoleErrors.length ? `\nERREURS CONSOLE (${consoleErrors.length}) :` : '\nAucune erreur console.')
consoleErrors.slice(0, 8).forEach((e) => console.log('  ', e.slice(0, 200)))

await browser.close()
process.exit(failed.length ? 1 : 0)
