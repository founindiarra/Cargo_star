/**
 * Vérification des trois demandes de cette itération.
 *
 *   1. Les deux dates d'arrivée — estimée et réelle — sont SAISIES par
 *      l'agent au moment d'enregistrer le conteneur, restent distinctes en
 *      base, et s'affichent sous l'étape « Arrivée » pour le client COMME
 *      pour l'agent.
 *   2. Le client dispose d'une LISTE d'armateurs, chaque ligne portant un
 *      bouton « Sélectionner » qui arme le suivi du bateau.
 *   3. Un colis créé par un client naît « À recevoir », et ce statut est
 *      visible côté agent : filtre, compteur, liste, fiche.
 *
 * L'application est ouverte pour de vrai. Chaque écriture est contrôlée par
 * une requête SQL directe, pas par l'API qui vient de l'écrire.
 *
 *   node verify-dates-statut.mjs
 */
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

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

const stamp = String(Date.now()).slice(-6)
const mail = `dates.${stamp}@cargostar.com`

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

/* ═══════════════ Préparation ═══════════════════════════════════════════ */
console.log('\n— Préparation —')

const jetonAdmin = await login('admin@cargo-star.com', 'Admin@2026')
check('session administrateur', Boolean(jetonAdmin))

await fetch(`${MOBILE}/api/auth.php?action=register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    nom: 'DATES',
    prenom: 'Verif',
    email: mail,
    telephone: `+2250702${stamp}`,
    password: 'Client2026',
    pays: 'CI',
  }),
}).then((r) => r.json())
const jetonClient = await login(mail, 'Client2026')
check('session client', Boolean(jetonClient))

/* ═══════════════ 3. Le colis client naît « À recevoir » ════════════════ */
console.log('\n— 3. Statut « À recevoir » à la création —')

const declare = await appel(jetonClient, 'colis/declaration', 'POST', {
  produit: 'Téléphones reconditionnés',
  quantite: 25,
  prix: 1800,
  photos: [],
})
const parcelId = declare.data?.id
const reference = declare.data?.reference

check('le colis est créé depuis l’espace client', Boolean(parcelId), reference)
check('l’API le rend « awaiting »', declare.data?.status === 'awaiting', declare.data?.status)

const [neuf] = sql(`SELECT status, declared_by_client FROM cargo_parcels WHERE id = ${parcelId}`)
check('MySQL porte le statut « awaiting »', neuf && neuf[0] === 'awaiting', neuf?.[0])
check('MySQL le marque « déclaré par le client »', neuf && neuf[1] === '1')

// Côté personnel : filtrable, comptabilisé, listé.
const filtre = await appel(jetonAdmin, 'colis&statut=awaiting&per_page=100')
const refs = (filtre.data ?? []).map((p) => p.reference)
check('le personnel peut filtrer sur « awaiting »', refs.includes(reference), `${refs.length} colis`)
check(
  'tous les colis rendus sont bien « à recevoir »',
  (filtre.data ?? []).every((p) => p.status === 'awaiting'),
)

const stats = await appel(jetonAdmin, 'colis/stats')
check(
  'le compteur « awaiting » existe dans les statistiques',
  Object.prototype.hasOwnProperty.call(stats.data?.par_statut ?? {}, 'awaiting'),
  String(stats.data?.par_statut?.awaiting),
)
check('et il compte le colis', Number(stats.data?.par_statut?.awaiting ?? 0) >= 1)

// Le tri par statut place « à recevoir » en tête, pas par accident.
const trie = await appel(jetonAdmin, 'colis&sort=statut&per_page=100')
check(
  'le tri par étape ouvre sur les colis à recevoir',
  (trie.data ?? [])[0]?.status === 'awaiting',
  (trie.data ?? [])[0]?.status,
)

/* ═══════════════ 1. Les deux dates, saisies par l'agent ════════════════ */
console.log('\n— 1. Les deux dates saisies avec le conteneur —')

const transport = await appel(jetonAdmin, `colis/${parcelId}/transport`, 'PATCH', {
  armateur: 'msc',
  conteneur: 'CSQU3054383',
  eta: '2026-12-05',
  arrivee_reelle: '2026-12-11',
})
check('les deux dates s’enregistrent avec le conteneur', transport.success === true, transport.message)
check('la date estimée est reprise', String(transport.data?.shipping?.eta ?? '').startsWith('2026-12-05'),
  transport.data?.shipping?.eta)
check('la date réelle est reprise', String(transport.data?.shipping?.arrivedAt ?? '').startsWith('2026-12-11'),
  transport.data?.shipping?.arrivedAt)

const [enBase] = sql(`SELECT eta, arrived_at FROM cargo_parcels WHERE id = ${parcelId}`)
check('MySQL garde deux colonnes distinctes', Boolean(enBase) && enBase[0] !== enBase[1],
  enBase ? `${enBase[0]} vs ${enBase[1]}` : '—')

const illisible = await appel(jetonAdmin, `colis/${parcelId}/transport`, 'PATCH', {
  arrivee_reelle: 'pas une date',
})
check('une date réelle illisible est refusée', illisible.code === 'validation',
  illisible.errors?.arrivee_reelle)

/*
 * Le passage à l'étape « Arrivée » ne doit PAS écraser la date que l'agent
 * a saisie : c'est elle qui a été constatée au port, pas l'horodatage du
 * moment où quelqu'un touche le bouton.
 */
for (const etape of ['received', 'departed', 'arrived']) {
  await appel(jetonAdmin, `colis/${parcelId}/statut`, 'PATCH', { statut: etape })
}
const [apresEtape] = sql(`SELECT arrived_at FROM cargo_parcels WHERE id = ${parcelId}`)
check(
  'l’étape « Arrivée » n’écrase pas la date saisie par l’agent',
  String(apresEtape?.[0] ?? '').startsWith('2026-12-11'),
  apresEtape?.[0],
)

// …mais elle la pose bien quand personne ne l'a renseignée.
const autre = await appel(jetonClient, 'colis/declaration', 'POST', {
  produit: 'Contrôle repli',
  quantite: 1,
  prix: 10,
  photos: [],
})
const autreId = autre.data?.id
for (const etape of ['received', 'departed', 'arrived']) {
  await appel(jetonAdmin, `colis/${autreId}/statut`, 'PATCH', { statut: etape })
}
const [repli] = sql(`SELECT arrived_at FROM cargo_parcels WHERE id = ${autreId}`)
check('sans saisie, l’étape « Arrivée » pose quand même la date',
  Boolean(repli?.[0]) && repli[0] !== 'NULL', repli?.[0])

/* ═══════════════ L'application ═════════════════════════════════════════ */
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const context = await browser.newContext({ viewport: { width: 430, height: 920 } })
const page = await context.newPage()

/*
 * `Not allowed to load local resource` : les photos d'un colis déclaré sont
 * des URI `file://` rendues par expo-image-picker. Elles s'affichent sur un
 * téléphone ; le navigateur de l'export web les refuse. C'est un artefact du
 * banc d'essai, pas un défaut de l'application.
 */
const BRUIT =
  /Failed to load resource|ERR_FAILED|ERR_ABORTED|status of 4|status of 5|Minified React error #(418|423|425)|jsQR|Not allowed to load local resource/

page.on('console', (m) => m.type() === 'error' && !BRUIT.test(m.text()) && consoleErrors.push(m.text()))
page.on('pageerror', (e) => !BRUIT.test(e.message) && consoleErrors.push(`[pageerror] ${e.message}`))

const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true })
const text = () => page.locator('body').innerText()
const visible = (m) => page.getByText(m, { exact: true }).locator('visible=true').first()

/**
 * Amène un libellé à l'écran puis le touche.
 *
 * Deux précautions apprises à l'usage :
 *   • `scrollIntoViewIfNeeded` d'abord — une carte plus bas dans une liste
 *     ne remonte pas toujours à la molette ;
 *   • le clic passe par la souris et non par `locator.click()`, dont les
 *     contrôles d'« actionnabilité » expirent sur les vues transformées de
 *     React Native Web.
 */
async function scrollTap(label, wait = 1500) {
  const cible = visible(label)

  if ((await cible.count()) > 0) {
    try {
      await cible.scrollIntoViewIfNeeded({ timeout: 4000 })
      await page.waitForTimeout(500)
    } catch {
      // Pas défilable : on retombe sur la molette ci-dessous.
    }
  }

  await page.mouse.move(215, 480)
  for (let i = 0; i < 16; i += 1) {
    const boite = (await cible.count()) > 0 ? await cible.boundingBox() : null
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

/**
 * Ouvre la carte d'un colis dans une liste.
 *
 * Le clic passe par le DOM et non par la souris : Expo Router laisse les
 * écrans précédents MONTÉS, et l'état vide d'une liste antérieure se
 * superpose aux cartes. Un clic aux coordonnées atteint alors l'écran du
 * dessous — `document.elementFromPoint` rend bien « Aucun résultat » là où
 * la carte est pourtant visible. Un clic sur le nœud lui-même n'a pas ce
 * problème.
 */
async function openCard(reference) {
  const cible = visible(reference)
  if ((await cible.count()) === 0) return false

  await cible.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(400)

  await cible.evaluate((el) => {
    let n = el
    while (n && !n.onclick && n.tagName !== 'BODY') n = n.parentElement
    ;(n ?? el).click()
  })
  await page.waitForTimeout(3000)

  return true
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
  await page.waitForTimeout(3600)
}

/* ═══════════════ Les deux dates, vues par le client ════════════════════ */
console.log('\n— Les deux dates, côté client —')

await connecter(mail, 'Client2026')
await page.goto(`${FRONT}/parcel/${parcelId}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(3400)
const fiche = await text()

check('la fiche du colis s’ouvre', fiche.includes(reference ?? '###'), page.url())

const iArrivee = fiche.search(/^Arrivée$/mi)
const iEstimee = fiche.search(/Arrivée estimée/i)
const iReelle = fiche.search(/Arrivée réelle/i)
const iRetrait = fiche.search(/^Retrait$/mi)

check('« Arrivée estimée » est affichée', iEstimee > 0)
check('« Arrivée réelle » est affichée', iReelle > 0)
check('les deux dates suivent l’étape « Arrivée »', iArrivee >= 0 && iEstimee > iArrivee,
  `Arrivée@${iArrivee} → estimée@${iEstimee}`)
check('elles précèdent l’étape « Retrait »', iRetrait > iReelle, `réelle@${iReelle} → Retrait@${iRetrait}`)
check('la date estimée saisie est celle affichée', /05\/12\/2026|5 déc/i.test(fiche))
check('la date réelle saisie est celle affichée', /11\/12\/2026|11 déc/i.test(fiche))
await shot('d01-client-deux-dates')

/* ═══════════════ 2. La liste d'armateurs et « Sélectionner » ═══════════ */
console.log('\n— 2. Liste des armateurs et bouton « Sélectionner » —')

await page.goto(`${FRONT}/suivi/${parcelId}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(3000)
const suivi = await text()

check('l’écran de suivi s’ouvre', /CSQU3054383/.test(suivi), page.url())
check('une liste d’armateurs est proposée', /Maersk/.test(suivi) && /MSC/.test(suivi) && /CMA CGM/.test(suivi))

const boutons = page.getByText('Sélectionner', { exact: true }).locator('visible=true')
const nbBoutons = await boutons.count()
check('chaque armateur porte un bouton « Sélectionner »', nbBoutons >= 5, `${nbBoutons} boutons`)
check('l’armateur du conteneur est déjà sélectionné', /Sélectionné/.test(suivi))
check('il est signalé comme celui du conteneur', /armateur de votre conteneur/i.test(suivi))
check('le suivi part sur l’armateur du colis', /Ouvrir le suivi MSC/.test(suivi))
await shot('d02-liste-armateurs')

// Le client sélectionne un autre armateur : le suivi doit le suivre.
const ligneCma = page.getByText('CMA CGM', { exact: true }).locator('visible=true').first()
const boiteCma = (await ligneCma.count()) > 0 ? await ligneCma.boundingBox() : null
if (boiteCma) {
  // Le bouton « Sélectionner » de cette ligne : même hauteur, à droite.
  await page.mouse.click(370, boiteCma.y + boiteCma.height / 2)
}
await page.waitForTimeout(1600)
const apres = await text()

check('la sélection change l’armateur suivi', /Ouvrir le suivi CMA CGM/.test(apres),
  (apres.match(/Ouvrir le suivi .*/) ?? [])[0])
check('l’armateur enregistré sur le colis reste affiché', /Armateur enregistré pour ce colis : MSC/.test(apres))

const [inchange] = sql(`SELECT carrier FROM cargo_parcels WHERE id = ${parcelId}`)
check('la sélection du client n’écrase pas le colis en base', inchange[0] === 'msc', inchange[0])
await shot('d03-armateur-selectionne')

/* ═══════════════ « À recevoir » côté agent ═════════════════════════════ */
console.log('\n— « À recevoir » côté agent —')

// Un colis encore à recevoir, pour le voir dans le Dashboard.
const attendu = await appel(jetonClient, 'colis/declaration', 'POST', {
  produit: 'Sacs à main',
  quantite: 8,
  prix: 260,
  photos: [],
})
const attenduRef = attendu.data?.reference
const attenduId = attendu.data?.id

// L'agent enregistre le conteneur ET les deux dates pendant que le colis est
// encore « à recevoir » : c'est le geste réel, et c'est ce colis-là que le
// Dashboard fait remonter.
const transportAttendu = await appel(jetonAdmin, `colis/${attenduId}/transport`, 'PATCH', {
  armateur: 'maersk',
  conteneur: 'CSQU3054383',
  eta: '2027-01-09',
  arrivee_reelle: '2027-01-15',
})
check('le conteneur du colis à recevoir est enregistré', transportAttendu.success === true,
  transportAttendu.message)

await connecter('admin@cargo-star.com', 'Admin@2026')
await page.waitForTimeout(2600)
const dashboard = await text()

check('l’administrateur arrive dans l’espace agent', page.url().includes('/agent'), page.url())
check('le tableau de bord montre l’étape « À recevoir »', /À recevoir/i.test(dashboard))
check('les cinq autres étapes sont toujours là',
  /Préparation/i.test(dashboard) && /Réception/i.test(dashboard) && /Départ/i.test(dashboard) &&
  /Arrivée/i.test(dashboard) && /Retrait/i.test(dashboard))
await shot('d04-dashboard-a-recevoir')

const versListe = await scrollTap('À recevoir', 3000)
check('la case « À recevoir » mène à la liste', versListe && page.url().includes('awaiting'), page.url())

const liste = await text()
check('le colis annoncé y figure', liste.includes(attenduRef ?? '###'), attenduRef)
check('le filtre « À recevoir » est actif', /À recevoir/i.test(liste))
check('un colis non tarifé n’affiche pas « 0 »', !/0,00|\$0\b/.test(liste))
await shot('d05-liste-a-recevoir')

/*
 * La fiche agent, ouverte depuis la liste « À recevoir » — par la
 * navigation, jamais par un `goto` : un rechargement perdrait la session
 * `staff`, qui se réhydrate après le premier rendu, et le garde de l'espace
 * agent renverrait vers la connexion.
 */
await openCard(attenduRef ?? '###')
check('la fiche s’ouvre depuis la liste « À recevoir »',
  page.url().includes('/agent/parcel/'), page.url())
const ficheAgent = await text()

check('la fiche agent porte le bon colis', ficheAgent.includes(attenduRef ?? '###'), attenduRef)
check('le statut « À recevoir » y est affiché', /À recevoir/i.test(ficheAgent))
check('elle porte « Arrivée estimée »', /Arrivée estimée/i.test(ficheAgent))
check('elle porte « Arrivée réelle »', /Arrivée réelle/i.test(ficheAgent))
// Les libellés seuls ne prouvent rien : ce sont les VALEURS saisies qu'on
// doit retrouver, sinon un volet maritime vide passerait le contrôle.
check('la date estimée saisie s’affiche pour l’agent', /09\/01\/2027|9 janv/i.test(ficheAgent))
check('la date réelle saisie s’affiche pour l’agent', /15\/01\/2027|15 janv/i.test(ficheAgent))
check('l’agent voit aussi l’armateur et le conteneur',
  /Maersk/.test(ficheAgent) && /CSQU3054383/.test(ficheAgent))
check('les deux dates sont dans la frise aussi',
  ficheAgent.search(/Arrivée estimée/i) > ficheAgent.search(/^Arrivée$/mi))
/*
 * Un colis pas encore tarifé ne doit pas être présenté comme un impayé :
 * rien n'est dû tant que le poids et le volume ne sont pas mesurés.
 *
 * Le contrôle porte sur le SEUL bloc « Paiement » : Expo Router laisse les
 * écrans précédents montés, et `innerText` ramènerait les pastilles des
 * colis d'une liste restée dessous.
 */
const blocPaiement = (ficheAgent.split(/^Paiement$/m)[1] ?? '').split(/^Détail du montant$/m)[0]
check('un colis à recevoir n’est pas signalé « non payé »', !/NON PAYÉ/i.test(blocPaiement),
  blocPaiement.trim().slice(0, 60).replace(/\n/g, ' '))
check('l’écran explique qu’il n’est pas encore tarifé', /pas encore tarifé/i.test(blocPaiement))
await shot('d06-fiche-agent-dates')


/* ═══════════════ La page « Mes conteneurs » du compte client ═══════════ */
console.log('\n— Mes conteneurs, côté client —')

await connecter(mail, 'Client2026')
await scrollTap('Compte', 2600)
const versConteneurs = await scrollTap('Mes conteneurs', 3000)
check('l’entrée « Mes conteneurs » est dans le compte client', versConteneurs, page.url())

const ecranConteneurs = await text()
check('la page des conteneurs s’ouvre', page.url().includes('conteneurs'), page.url())
check('elle liste le conteneur du colis', /CSQU3054383/.test(ecranConteneurs))
// Les deux colis de contrôle partagent le même numéro de conteneur : ils se
// regroupent donc sur une seule ligne, qui porte l'armateur du premier.
check('elle nomme l’armateur', /Maersk|MSC/.test(ecranConteneurs),
  (ecranConteneurs.match(/Maersk|MSC/) ?? [])[0])
check('elle porte les deux dates',
  /Arrivée estimée/i.test(ecranConteneurs) && /Arrivée réelle/i.test(ecranConteneurs))
check('elle propose de suivre ce conteneur', /Suivre ce conteneur/i.test(ecranConteneurs))
await shot('d07-mes-conteneurs')

const suivre = await scrollTap('Suivre ce conteneur', 3000)
check('le bouton mène au suivi du navire', suivre && page.url().includes('suivi'), page.url())
await shot('d08-suivi-depuis-conteneurs')

/* ═══════════════ Ménage et bilan ═══════════════════════════════════════ */
try {
  sql(`DELETE FROM cargo_parcel_events WHERE parcel_id IN (${parcelId}, ${autreId}, ${attenduId});
       DELETE FROM cargo_parcels WHERE id IN (${parcelId}, ${autreId}, ${attenduId});
       DELETE FROM cargo_activity WHERE reference IN ('${reference}', '${attenduRef}');
       DELETE FROM cargo_users WHERE email = '${mail}';`)
} catch {}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} contrôles réussis.`)
if (failed.length) console.log('Échecs :', failed.map((f) => f.label).join(' | '))
console.log(consoleErrors.length ? `\nERREURS CONSOLE (${consoleErrors.length}) :` : '\nAucune erreur console.')
consoleErrors.slice(0, 6).forEach((e) => console.log('  ', e.slice(0, 200)))

await browser.close()
process.exit(failed.length ? 1 : 0)
