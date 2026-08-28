/**
 * Vérification des quatre demandes de cette itération.
 *
 *   1. Le client déclare un colis — prix, quantité, produit, image — et le
 *      statut de départ est « À recevoir ».
 *   2. L'agent choisit un armateur et saisit un numéro de conteneur.
 *   3. Les deux dates d'arrivée sont affichées séparément, et le client
 *      peut ouvrir la position du bateau.
 *   4. L'accueil propose de copier l'adresse du cargo.
 *
 * L'application est ouverte pour de vrai. Chaque écriture est contrôlée par
 * une requête SQL directe, pas par l'API qui vient de l'écrire.
 *
 *   node verify-colis.mjs
 */
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const FRONT = process.env.FRONT ?? 'http://127.0.0.1:4210'
const SHARED = process.env.SHARED ?? 'http://127.0.0.1:8110/api_web'
const SOCKET = process.env.MYSQL_SOCKET ?? '/tmp/mysqlrun/mysql.sock'
const SCHEMA = process.env.MYSQL_DB ?? 'capbvkkqah_cargo_star'
const SHOTS = '/home/claude/shots'
mkdirSync(SHOTS, { recursive: true })

const results = []
const consoleErrors = []

function check(label, ok, detail = '') {
  results.push({ label, ok: Boolean(ok) })
  console.log(`${ok ? '  ok  ' : ' ÉCHEC'} ${label}${detail ? ` — ${detail}` : ''}`)
}

function sql(query) {
  // --default-character-set : le client mysql se connecte en latin1 par
  // défaut ici, et rendrait « — » ou « à » en points d'interrogation. La
  // base stocke bien de l'UTF-8 ; c'est la lecture qu'il faut cadrer.
  const out = execFileSync('mysql', [
    `--socket=${SOCKET}`,
    '-uroot',
    '-N',
    '-B',
    '--default-character-set=utf8mb4',
    SCHEMA,
    '-e',
    query,
  ], {
    encoding: 'utf8',
  }).trim()
  return out ? out.split('\n').map((l) => l.split('\t')) : []
}

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const context = await browser.newContext({
  viewport: { width: 430, height: 920 },
  // Le presse-papiers est refusé par défaut : sans cette permission, le
  // bouton « copier » lèverait une exception au lieu de copier.
  permissions: ['clipboard-read', 'clipboard-write'],
})
const page = await context.newPage()

const BRUIT =
  /Failed to load resource|ERR_FAILED|ERR_ABORTED|status of 4|status of 5|Minified React error #(418|423|425)|jsQR/

page.on('console', (m) => m.type() === 'error' && !BRUIT.test(m.text()) && consoleErrors.push(m.text()))
page.on('pageerror', (e) => !BRUIT.test(e.message) && consoleErrors.push(`[pageerror] ${e.message}`))

const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true })
const text = () => page.locator('body').innerText()
const visible = (m) => page.getByText(m, { exact: true }).locator('visible=true').first()

/** Fait défiler jusqu'à un libellé visible puis le touche. */
async function scrollTap(label, wait = 1500) {
  await page.mouse.move(215, 480)
  for (let i = 0; i < 14; i += 1) {
    const cible = visible(label)
    const boite = (await cible.count()) > 0 ? await cible.boundingBox() : null
    if (boite && boite.y > 110 && boite.y < 760) {
      await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2)
      await page.waitForTimeout(wait)
      return true
    }
    await page.mouse.wheel(0, 240)
    await page.waitForTimeout(200)
  }
  return false
}

const stamp = String(Date.now()).slice(-6)
const mail = `colis.${stamp}@cargostar.com`

/* ═══════════════════ Un compte client ══════════════════════════════════ */
console.log('\n— Préparation —')

// Le client est créé par l'API : ce n'est pas ce qu'on teste ici.
const admin = await fetch(`${SHARED}/index.php?route=auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifiant: 'admin@cargo-star.com', password: 'Admin@2026' }),
}).then((r) => r.json())
const jetonAdmin = admin.data?.tokens?.access_token
check('session administrateur', Boolean(jetonAdmin))

await fetch(`${process.env.MOBILE_API ?? 'http://127.0.0.1:8100/api_mobile'}/api/auth.php?action=register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    nom: 'DECLARANT',
    prenom: 'Verif',
    email: mail,
    telephone: `+2250700${stamp}`,
    password: 'Client2026',
    pays: 'CI',
  }),
}).then((r) => r.json())

const [ligneClient] = sql(`SELECT id, uuid FROM cargo_users WHERE email = '${mail}'`)
check('compte client créé', Boolean(ligneClient), ligneClient ? `id ${ligneClient[0]}` : '—')

/* ═══════════════════ Démarrage et connexion ════════════════════════════ */
await page.goto(`${FRONT}/`, { waitUntil: 'networkidle' })
await page.evaluate(() => {
  try {
    localStorage.clear()
  } catch {}
})
await page.goto(`${FRONT}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2800)
await visible('Continuer').click()
await page.waitForTimeout(2400)

await visible('Se connecter').click()
await page.waitForTimeout(1800)
const champs = page.locator('input:visible')
await champs.nth(0).fill(mail)
await champs.nth(1).fill('Client2026')
await page.getByText('Se connecter', { exact: true }).last().click()
await page.waitForTimeout(3400)
check('client connecté', !page.url().includes('/login'), page.url())

/* ═══════════════════ 4. L'adresse du cargo ═════════════════════════════ */
console.log('\n— 4. Copier l’adresse du cargo —')

const accueil = await text()
check('le bloc adresse est sur l’accueil', /Adresse de livraison en Chine/i.test(accueil))
check('l’adresse chinoise est affichée', /广东省佛山市南海区/.test(accueil))
check('le destinataire est affiché', /陈生Ben/.test(accueil))
check('le marquage personnel est composé', /ST225\+/.test(accueil), (accueil.match(/ST225\+[^\s\n]*/) ?? [])[0])
await shot('c01-accueil-adresse')

const copie = await scrollTap('Copier l’adresse', 1200)
check('le bouton « Copier l’adresse » répond', copie)

const presse = await page.evaluate(() => navigator.clipboard.readText())
check('l’adresse est bien dans le presse-papiers', presse.includes('广东省佛山市南海区'), `${presse.length} caractères`)
check('le marquage voyage avec l’adresse', /ST225\+/.test(presse))
check('la consigne « sans marquage, refusé » est incluse', presse.includes('无唛头拒收'))

await scrollTap('Copier mon marquage', 1200)
const marque = await page.evaluate(() => navigator.clipboard.readText())
check('le marquage se copie seul', marque.startsWith('ST225+'), marque)
check('le marquage porte le nom du client', /VERIF DECLARANT|DECLARANT/i.test(marque))

/* ═══════════════════ 1. Déclaration d'un colis ═════════════════════════ */
console.log('\n— 1. Le client déclare un colis —')

await scrollTap('Déclarer un colis', 2200)
check('l’écran de déclaration s’ouvre', /Déclarer un colis/i.test(await text()), page.url())

const saisie = page.locator('input:visible')
const nbChamps = await saisie.count()
check('quatre champs et pas davantage', nbChamps === 3, `${nbChamps} champs texte + photos`)

await saisie.nth(0).fill('Baskets — lot assorti')
await saisie.nth(1).fill('40')
await saisie.nth(2).fill('950')
await shot('c02-declaration')

await scrollTap('Déclarer le colis', 3600)

const [colis] = sql(`
  SELECT p.reference, p.status, p.product_name, p.quantity, p.declared_cost, p.declared_by_client
    FROM cargo_parcels p
    JOIN cargo_users u ON u.id = p.declared_by_user_id
   WHERE u.email = '${mail}'`)

check('le colis est écrit dans MySQL', Boolean(colis), colis ? colis[0] : '—')
check('statut de départ « À recevoir »', colis && colis[1] === 'awaiting', colis ? colis[1] : '—')
check('le produit est enregistré', colis && colis[2] === 'Baskets — lot assorti', colis ? colis[2] : '—')
check('la quantité est enregistrée', colis && Number(colis[3]) === 40, colis ? colis[3] : '—')
check('le prix est enregistré', colis && Number(colis[4]) === 950, colis ? colis[4] : '—')
check('le colis est marqué « déclaré par le client »', colis && colis[5] === '1')
check('la confirmation montre la référence', /CS-\d{4}-/.test(await text()))
await shot('c03-declaration-confirmee')

const reference = colis ? colis[0] : ''
const [[parcelId]] = reference
  ? sql(`SELECT id FROM cargo_parcels WHERE reference = '${reference}'`)
  : [[null]]

/* ═══════════════════ 2. Armateur et conteneur ══════════════════════════ */
console.log('\n— 2. Armateur et conteneur (agent) —')

const appel = (route, method = 'GET', body) =>
  fetch(`${SHARED}/index.php?route=${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jetonAdmin}`,
      'X-Cargo-Source': 'mobile',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((r) => r.json())

const armateurs = await appel('armateurs')
check('la liste des armateurs est servie', Array.isArray(armateurs.data) && armateurs.data.length >= 5,
  `${armateurs.data?.length ?? 0} armateurs`)
check('Maersk et MSC sont prioritaires',
  (armateurs.data ?? []).filter((a) => a.prioritaire).map((a) => a.id).sort().join(',') === 'maersk,msc')

const mauvais = await appel(`colis/${parcelId}/transport`, 'PATCH', { conteneur: 'MSKU1234567' })
check('un conteneur à clé fausse est refusé', mauvais.code === 'validation',
  mauvais.errors?.conteneur ?? mauvais.message)

const bon = await appel(`colis/${parcelId}/transport`, 'PATCH', {
  armateur: 'maersk',
  conteneur: 'csqu 3054383',
  eta: '2026-10-14',
})
check('armateur et conteneur enregistrés', bon.success === true, bon.message)
check('le numéro est normalisé', bon.data?.shipping?.containerNumber === 'CSQU3054383',
  bon.data?.shipping?.containerNumber)
check('le lien de suivi armateur est construit',
  String(bon.data?.shipping?.trackingUrl ?? '').includes('CSQU3054383'),
  bon.data?.shipping?.trackingUrl)

const [enBase] = sql(`SELECT carrier, container_number, eta FROM cargo_parcels WHERE id = ${parcelId}`)
check('MySQL porte l’armateur', enBase && enBase[0] === 'maersk', enBase ? enBase[0] : '—')
check('MySQL porte le conteneur', enBase && enBase[1] === 'CSQU3054383', enBase ? enBase[1] : '—')
check('MySQL porte la date annoncée', Boolean(enBase && enBase[2] && enBase[2] !== 'NULL'), enBase ? enBase[2] : '—')

/* ═══════════════════ 3. Les deux dates et la position ══════════════════ */
console.log('\n— 3. Les deux dates d’arrivée —')

// On fait avancer le colis jusqu'à l'arrivée pour que la date réelle existe.
for (const etape of ['received', 'departed', 'arrived']) {
  await appel(`colis/${parcelId}/statut`, 'PATCH', { statut: etape })
}

const [dates] = sql(`SELECT eta, arrived_at, status FROM cargo_parcels WHERE id = ${parcelId}`)
check('la date réelle est posée à l’étape Arrivée',
  Boolean(dates && dates[1] && dates[1] !== 'NULL'), dates ? dates[1] : '—')
check('les deux dates coexistent',
  Boolean(dates && dates[0] !== dates[1]), dates ? `${dates[0]} vs ${dates[1]}` : '—')

const suivi = await appel(`colis/${parcelId}/suivi`)
check('le suivi rend les deux dates séparément',
  Boolean(suivi.data?.eta) && Boolean(suivi.data?.arrivee_reelle))
check('la position reste nulle sans API armateur', suivi.data?.position === null)
check('l’indisponibilité est expliquée', /abonnement/i.test(suivi.data?.position_indisponible ?? ''))
check('la page de suivi officielle est proposée',
  String(suivi.data?.tracking_url ?? '').startsWith('https://www.maersk.com/'))

// L'écran de suivi, ouvert dans l'application.
await page.goto(`${FRONT}/suivi/${parcelId}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2600)
const ecran = await text()
check('l’écran de suivi s’ouvre', /Suivi du navire|CSQU3054383/i.test(ecran))
check('le conteneur est affiché au client', /CSQU3054383/.test(ecran))
check('« Arrivée estimée » est affichée', /Arrivée estimée/i.test(ecran))
check('« Arrivée réelle » est affichée', /Arrivée réelle/i.test(ecran))
check('le bouton d’ouverture du suivi armateur est présent', /Ouvrir le suivi Maersk/i.test(ecran))
await shot('c04-suivi-navire')

/* ═══════════════════ Ménage et bilan ═══════════════════════════════════ */
try {
  sql(`DELETE FROM cargo_parcel_events WHERE parcel_id = ${parcelId};
       DELETE FROM cargo_parcels WHERE id = ${parcelId};
       DELETE FROM cargo_activity WHERE reference = '${reference}';
       DELETE FROM cargo_users WHERE email = '${mail}';`)
} catch {}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} contrôles réussis.`)
if (failed.length) console.log('Échecs :', failed.map((f) => f.label).join(' | '))
console.log(consoleErrors.length ? `\nERREURS CONSOLE (${consoleErrors.length}) :` : '\nAucune erreur console.')
consoleErrors.slice(0, 6).forEach((e) => console.log('  ', e.slice(0, 200)))

await browser.close()
process.exit(failed.length ? 1 : 0)
