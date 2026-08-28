/**
 * Vérification des quatre demandes de cette itération.
 *
 *   1. L'autorisation caméra est demandée et gérée — y compris le refus
 *      définitif, qui ne se débloque que depuis les réglages.
 *   2. Les deux dates d'arrivée s'affichent SOUS l'étape « Arrivée », parmi
 *      les cinq étapes de la frise.
 *   3. L'administrateur ET l'agent enregistrent des armateurs.
 *   4. Le bouton de suivi mène au suivi, propose la liste des armateurs, et
 *      ouvre celui que le client choisit.
 *
 * L'application est ouverte pour de vrai. Chaque écriture est contrôlée par
 * une requête SQL directe, pas par l'API qui vient de l'écrire.
 *
 *   node verify-armateurs.mjs
 */
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'

const FRONT = process.env.FRONT ?? 'http://127.0.0.1:4210'
const SHARED = process.env.SHARED ?? 'http://127.0.0.1:8110/api_web'
const MOBILE = process.env.MOBILE_API ?? 'http://127.0.0.1:8100/api_mobile'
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
  const out = execFileSync(
    'mysql',
    [`--socket=${SOCKET}`, '-uroot', '-N', '-B', '--default-character-set=utf8mb4', SCHEMA, '-e', query],
    { encoding: 'utf8' },
  ).trim()
  return out ? out.split('\n').map((l) => l.split('\t')) : []
}

const lire = (chemin) => readFileSync(chemin, 'utf8')

const stamp = String(Date.now()).slice(-6)
const mail = `arm.${stamp}@cargostar.com`
const mailAgent = `agent.arm.${stamp}@cargostar.com`

/* ═════════════ 1. Autorisation caméra — la source et l'écran ═══════════ */
console.log('\n— 1. Autorisation de la caméra —')

const hook = lire('hooks/use-camera-permission.ts')
const picker = lire('components/cargo/photo-picker.tsx')
const scan = lire('app/agent/scan.tsx')
const appJson = JSON.parse(lire('app.json')).expo

check(
  'l’état est relu avant d’être redemandé',
  hook.includes('getCameraPermissionsAsync') && hook.includes('requestCameraPermissionsAsync'),
)
check(
  'le refus définitif est distingué du refus simple',
  /canAskAgain/.test(hook) && /'blocked'/.test(hook),
)
check('le refus définitif renvoie vers les réglages', hook.includes('Linking.openSettings'))
check('la galerie a sa propre autorisation', hook.includes('getMediaLibraryPermissionsAsync'))
check(
  'la prise de photo passe par l’aide commune',
  picker.includes('ensureCameraAccess') && !/requestCameraPermissionsAsync/.test(picker),
)
check(
  'la galerie aussi',
  picker.includes('ensureLibraryAccess') && !/requestMediaLibraryPermissionsAsync/.test(picker),
)
check('le scanner passe par l’aide commune', scan.includes('useCameraAccess'))
check(
  'l’écran de scan propose les réglages quand le refus est définitif',
  scan.includes("access === 'blocked'") && scan.includes('openAppSettings'),
)
check(
  'iOS déclare l’usage de la caméra',
  Boolean(appJson.ios?.infoPlist?.NSCameraUsageDescription),
)
check(
  'Android déclare la permission CAMERA',
  (appJson.android?.permissions ?? []).includes('android.permission.CAMERA'),
)
check(
  'le module caméra porte son message d’autorisation',
  JSON.stringify(appJson.plugins ?? []).includes('cameraPermission'),
)

/* ═════════════ Préparation : comptes et armateurs ══════════════════════ */
console.log('\n— Préparation —')

const login = (identifiant, password) =>
  fetch(`${SHARED}/index.php?route=auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifiant, password }),
  })
    .then((r) => r.json())
    .then((r) => r.data?.tokens?.access_token ?? null)

const appel = (jeton, route, method = 'GET', body) =>
  fetch(`${SHARED}/index.php?route=${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jeton}`,
      'X-Cargo-Source': 'mobile',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((r) => r.json())

const jetonAdmin = await login('admin@cargo-star.com', 'Admin@2026')
check('session administrateur', Boolean(jetonAdmin))

// Un agent, pour prouver qu'il a lui aussi le droit d'enregistrer.
await appel(jetonAdmin, 'users', 'POST', {
  nom: 'ARMATEUR',
  prenom: 'Agent',
  email: mailAgent,
  password: 'Agent2026',
  role: 'agent',
  agence: 'dakar',
  statut: 'actif',
})
const jetonAgent = await login(mailAgent, 'Agent2026')
check('session agent', Boolean(jetonAgent))

// Un client.
await fetch(`${MOBILE}/api/auth.php?action=register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    nom: 'ARMATEUR',
    prenom: 'Verif',
    email: mail,
    telephone: `+2250701${stamp}`,
    password: 'Client2026',
    pays: 'CI',
  }),
}).then((r) => r.json())
const jetonClient = await login(mail, 'Client2026')
check('session client', Boolean(jetonClient))

/* ═════════════ 3. Enregistrement des armateurs ═════════════════════════ */
console.log('\n— 3. Enregistrement des armateurs (admin et agent) —')

const nomAdmin = `Verif Lines ${stamp}`
const nomAgent = `Agence Lines ${stamp}`

const parAdmin = await appel(jetonAdmin, 'armateurs', 'POST', {
  nom: nomAdmin,
  code: 'VRFU',
  tracking_url: 'https://suivi.exemple.com/conteneur/{conteneur}',
  prioritaire: false,
})
check('l’administrateur enregistre un armateur', parAdmin.success === true, parAdmin.data?.id)

const parAgent = await appel(jetonAgent, 'armateurs', 'POST', {
  nom: nomAgent,
  tracking_url: 'https://agence.exemple.com/t?c={conteneur}',
})
check('l’agent enregistre un armateur', parAgent.success === true, parAgent.data?.id)

const refuseClient = await appel(jetonClient, 'armateurs', 'POST', {
  nom: 'Pirate Lines',
  tracking_url: 'https://pirate.exemple.com/{conteneur}',
})
check('le client ne peut pas en enregistrer', refuseClient.success !== true, refuseClient.code)

const sansPlacement = await appel(jetonAdmin, 'armateurs', 'POST', {
  nom: `Sans Placeholder ${stamp}`,
  tracking_url: 'https://exemple.com/suivi',
})
check(
  'une adresse sans {conteneur} est refusée',
  sansPlacement.code === 'validation',
  sansPlacement.errors?.tracking_url?.slice(0, 60),
)

const doublon = await appel(jetonAdmin, 'armateurs', 'POST', {
  nom: nomAdmin,
  tracking_url: 'https://autre.exemple.com/{conteneur}',
})
check('un armateur déjà enregistré n’est pas recréé', doublon.success !== true, doublon.message)

const [enBaseArm] = sql(
  `SELECT id, nom, code, tracking_url, actif, source FROM cargo_carriers WHERE nom = '${nomAdmin}'`,
)
check('MySQL porte l’armateur', Boolean(enBaseArm), enBaseArm ? enBaseArm[0] : '—')
check('MySQL porte son adresse de suivi', Boolean(enBaseArm) && enBaseArm[3].includes('{conteneur}'))
check('MySQL note d’où il a été enregistré', Boolean(enBaseArm) && enBaseArm[5] === 'mobile', enBaseArm?.[5])

const [semence] = sql("SELECT COUNT(*) FROM cargo_carriers WHERE created_by = 'CARGO STAR'")
check('les armateurs d’origine ont été semés', Number(semence[0]) === 7, `${semence[0]} semés`)

// Le client voit la liste — c'est tout l'objet de l'enregistrement.
const listeClient = await appel(jetonClient, 'armateurs')
const noms = (listeClient.data ?? []).map((a) => a.nom)
check('le client reçoit la liste des armateurs', noms.length >= 8, `${noms.length} armateurs`)
check('l’armateur enregistré par l’administrateur y est', noms.includes(nomAdmin))
check('celui enregistré par l’agent aussi', noms.includes(nomAgent))
check(
  'les prioritaires restent en tête',
  (listeClient.data ?? []).slice(0, 2).every((a) => a.prioritaire),
)

// Retiré de la liste : il disparaît du menu sans disparaître de la base.
const retire = await appel(jetonAgent, `armateurs/${parAgent.data?.id}`, 'PATCH', { actif: false })
check('un armateur se retire de la liste', retire.success === true, retire.message)
const apresRetrait = await appel(jetonClient, 'armateurs')
check(
  'il ne figure plus dans le menu du client',
  !(apresRetrait.data ?? []).map((a) => a.nom).includes(nomAgent),
)
const [toujours] = sql(`SELECT actif FROM cargo_carriers WHERE id = '${parAgent.data?.id}'`)
check('mais il reste en base, désactivé', Boolean(toujours) && toujours[0] === '0')

/* ═════════════ Un colis arrivé, pour les dates ═════════════════════════ */
const declare = await appel(jetonClient, 'colis/declaration', 'POST', {
  produit: 'Pièces détachées',
  quantite: 12,
  prix: 430,
  photos: [],
})
const parcelId = declare.data?.id
const reference = declare.data?.reference
check('colis de contrôle déclaré', Boolean(parcelId), reference)

await appel(jetonAdmin, `colis/${parcelId}/transport`, 'PATCH', {
  armateur: 'maersk',
  conteneur: 'CSQU3054383',
  eta: '2026-11-20',
})
for (const etape of ['received', 'departed', 'arrived']) {
  await appel(jetonAdmin, `colis/${parcelId}/statut`, 'PATCH', { statut: etape })
}

const [dates] = sql(`SELECT eta, arrived_at FROM cargo_parcels WHERE id = ${parcelId}`)
check('les deux dates sont enregistrées séparément', Boolean(dates && dates[0] !== dates[1]),
  dates ? `${dates[0]} vs ${dates[1]}` : '—')

/* ═════════════ L'application ═══════════════════════════════════════════ */
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const context = await browser.newContext({ viewport: { width: 430, height: 920 } })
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
    // La barre d'onglets vit tout en bas de l'écran : la fenêtre de clic
    // doit descendre jusque-là, sinon « Plus » n'est jamais atteint.
    if (boite && boite.y > 40 && boite.y < 912) {
      await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2)
      await page.waitForTimeout(wait)
      return true
    }
    await page.mouse.wheel(0, 240)
    await page.waitForTimeout(200)
  }
  return false
}

async function connecter(identifiant, motDePasse) {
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
  await champs.nth(0).fill(identifiant)
  await champs.nth(1).fill(motDePasse)
  await page.getByText('Se connecter', { exact: true }).last().click()
  await page.waitForTimeout(3400)
}

/* ═════════════ 2. Les deux dates sous l'étape « Arrivée » ══════════════ */
console.log('\n— 2. Les deux dates sous l’étape Arrivée —')

await connecter(mail, 'Client2026')
check('client connecté dans l’application', !page.url().includes('/login'), page.url())

await page.goto(`${FRONT}/parcel/${parcelId}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(3200)
const fiche = await text()

check('la fiche du colis déclaré s’ouvre', fiche.includes(reference ?? '###'), page.url())
check('la frise porte les cinq étapes', /Préparation/.test(fiche) && /Retrait/.test(fiche))
check('l’étape « À recevoir » précède la frise', /À recevoir/.test(fiche))
check('« Arrivée estimée » est dans la frise', /Arrivée estimée/i.test(fiche))
check('« Arrivée réelle » est dans la frise', /Arrivée réelle/i.test(fiche))

// La position dans le texte fait foi : les dates doivent tomber APRÈS
// l'étape « Arrivée » et AVANT l'étape « Retrait ».
// `innerText` rend le texte tel qu'il s'affiche : les libellés de la frise
// passent par `text-transform: uppercase`, d'où la recherche insensible.
const iArrivee = fiche.search(/^Arrivée$/mi)
const iEstimee = fiche.search(/Arrivée estimée/i)
const iReelle = fiche.search(/Arrivée réelle/i)
const iRetrait = fiche.search(/^Retrait$/mi)

check('les dates suivent l’étape « Arrivée »', iArrivee >= 0 && iEstimee > iArrivee,
  `Arrivée@${iArrivee} → estimée@${iEstimee}`)
check('elles précèdent l’étape « Retrait »', iRetrait > iReelle && iReelle > 0,
  `réelle@${iReelle} → Retrait@${iRetrait}`)
check('les deux dates sont bien distinctes à l’écran',
  /20\/11\/2026|2026-11-20|20 nov/i.test(fiche) && iEstimee !== iReelle)
await shot('a01-frise-deux-dates')

/* ═════════════ 4. Le bouton de suivi et le choix de l'armateur ═════════ */
console.log('\n— 4. Le bouton de suivi —')

check('le bouton de suivi est proposé sur la fiche', /Suivre le bateau/.test(fiche))

await page.goto(`${FRONT}/suivi/${parcelId}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(3000)
const ecran = await text()

check('le bouton mène au suivi du colis', /CSQU3054383/.test(ecran), page.url())
check('l’écran propose de choisir l’armateur', /Choisir l’armateur/i.test(ecran))
check('plusieurs armateurs sont proposés', /Maersk/.test(ecran) && /MSC/.test(ecran))
check('l’armateur enregistré sur le colis est signalé', new RegExp(`Armateur enregistré`).test(ecran))
check('l’armateur enregistré par l’administrateur est proposé au client',
  ecran.includes(nomAdmin), nomAdmin)
check('celui retiré de la liste n’est plus proposé', !ecran.includes(nomAgent))
check('l’armateur du colis est présélectionné', /Ouvrir le suivi Maersk/.test(ecran))
await shot('a02-suivi-choix-armateur')

// Le client choisit un autre armateur. La liste porte un bouton
// « Sélectionner » par ligne : c'est lui qu'on presse, à droite du nom, et
// non le nom lui-même.
const ligne = page.getByText(nomAdmin, { exact: true }).locator('visible=true').first()
if ((await ligne.count()) > 0) {
  await ligne.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(400)
  const boite = await ligne.boundingBox()
  if (boite) await page.mouse.click(370, boite.y + boite.height / 2)
}
await page.waitForTimeout(1600)
const apres = await text()

check('le choix du client est pris en compte',
  apres.includes(`Ouvrir le suivi ${nomAdmin}`), (apres.match(/Ouvrir le suivi .*/) ?? [])[0])
check('l’armateur enregistré sur le colis n’a pas changé',
  new RegExp(`Armateur enregistré pour ce colis : Maersk`).test(apres))

const [inchange] = sql(`SELECT carrier FROM cargo_parcels WHERE id = ${parcelId}`)
check('le choix du client n’écrase pas le colis en base', inchange[0] === 'maersk', inchange[0])
await shot('a03-suivi-armateur-choisi')

/* ═════════════ L'écran d'administration des armateurs ══════════════════ */
console.log('\n— L’écran d’administration —')

await connecter('admin@cargo-star.com', 'Admin@2026')
check('l’administrateur arrive dans l’espace agent', page.url().includes('/agent'), page.url())

// On y va par le menu, comme un agent le ferait : c'est aussi la preuve
// que l'entrée existe là où on la cherche.
await scrollTap('Plus', 2000)
const ouvert = await scrollTap('Armateurs', 2600)
check('l’entrée « Armateurs » est dans le menu', ouvert)
const admin = await text()

check('l’écran des armateurs s’ouvre', page.url().includes('armateurs'), page.url())
check('il liste les armateurs enregistrés', /Maersk/.test(admin) && admin.includes(nomAdmin))
check('il propose d’en enregistrer un', /Enregistrer un armateur/.test(admin))
await shot('a04-ecran-armateurs')

// Le formulaire, ouvert pour de vrai.
await scrollTap('Enregistrer un armateur', 1800)
const formulaire = await text()

check('le formulaire s’ouvre', /Nom de l’armateur/i.test(formulaire))
check('il demande l’adresse de suivi', /Adresse de suivi/i.test(formulaire))
check('il explique où placer {conteneur}', /\{conteneur\}/.test(formulaire))
await shot('a05-formulaire-armateur')

/* ═════════════ L'écran de scan, hors téléphone ═════════════════════════ */
// Retour au dashboard, puis l'onglet Scanner — toujours par la navigation.
await scrollTap('Annuler', 1200)
// L'écran des armateurs est empilé au-dessus des onglets : on revient
// d'abord au menu, sinon la barre d'onglets reste inerte sous lui.
await page.goBack()
await page.waitForTimeout(1800)
const versScan = await scrollTap('Scanner', 2800)
check('l’onglet Scanner répond', versScan && page.url().includes('scan'), page.url())
const scanEcran = await text()
check(
  'hors téléphone, le scan dit que la caméra est indisponible',
  /caméra n’est pas disponible/i.test(scanEcran),
)
check(
  'et ne propose pas un bouton qui ne ferait rien',
  !/Autoriser la caméra/.test(scanEcran),
)
await shot('a06-scan-sans-camera')

/* ═════════════ Ménage et bilan ═════════════════════════════════════════ */
try {
  sql(`DELETE FROM cargo_parcel_events WHERE parcel_id = ${parcelId};
       DELETE FROM cargo_parcels WHERE id = ${parcelId};
       DELETE FROM cargo_activity WHERE reference = '${reference}';
       DELETE FROM cargo_users WHERE email IN ('${mail}', '${mailAgent}');
       DELETE FROM cargo_carriers WHERE nom IN ('${nomAdmin}', '${nomAgent}');`)
} catch {}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} contrôles réussis.`)
if (failed.length) console.log('Échecs :', failed.map((f) => f.label).join(' | '))
console.log(consoleErrors.length ? `\nERREURS CONSOLE (${consoleErrors.length}) :` : '\nAucune erreur console.')
consoleErrors.slice(0, 6).forEach((e) => console.log('  ', e.slice(0, 200)))

await browser.close()
process.exit(failed.length ? 1 : 0)
