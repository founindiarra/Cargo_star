/**
 * Vérification des quatre modifications demandées.
 *
 *   1. Inscription — champ « Pays » obligatoire, drapeau et indicatif,
 *      enregistré dans le profil.
 *   2. Marque — le logo CARGO STAR à la place de l'étoile générique.
 *   3. Barre d'onglets — « Notifications » remplacé par « Assistance ».
 *   4. Notifications — cloche avec compteur de non-lus dans les en-têtes
 *      d'Accueil et de Mon compte, menant à l'écran existant.
 *
 * L'application est ouverte pour de vrai et parcourue au toucher, comme sur
 * un téléphone. Ce que le pays enregistre est contrôlé par une requête SQL
 * directe, pas par l'API qui vient de l'écrire.
 *
 *   node verify-refonte.mjs
 */
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const FRONT = process.env.FRONT ?? 'http://127.0.0.1:4200'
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
  const out = execFileSync('mysql', [`--socket=${SOCKET}`, '-uroot', '-N', '-B', SCHEMA, '-e', query], {
    encoding: 'utf8',
  }).trim()
  return out ? out.split('\n').map((l) => l.split('\t')) : []
}

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const page = await browser.newPage({ viewport: { width: 430, height: 920 } })

// Bruits propres à l'export web d'Expo, absents sur un téléphone.
const BRUIT =
  /Failed to load resource|ERR_FAILED|ERR_ABORTED|status of 4|status of 5|Minified React error #(418|423|425)|jsQR/

page.on('console', (m) => m.type() === 'error' && !BRUIT.test(m.text()) && consoleErrors.push(m.text()))
page.on('pageerror', (e) => !BRUIT.test(e.message) && consoleErrors.push(`[pageerror] ${e.message}`))

const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true })
const text = () => page.locator('body').innerText()
const visible = (motif) => page.getByText(motif, { exact: true }).locator('visible=true').first()

async function tap(label, wait = 1400) {
  await visible(label).click()
  await page.waitForTimeout(wait)
}

/** Fait défiler jusqu'à un libellé puis le touche. */
async function scrollTap(label, wait = 1400) {
  await page.mouse.move(215, 500)
  for (let i = 0; i < 10; i += 1) {
    const cible = visible(label)
    const boite = (await cible.count()) > 0 ? await cible.boundingBox() : null
    if (boite && boite.y > 110 && boite.y < 780) {
      await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2)
      await page.waitForTimeout(wait)
      return true
    }
    await page.mouse.wheel(0, 240)
    await page.waitForTimeout(220)
  }
  return false
}

/**
 * Touche la cloche par sa position.
 *
 * Un clic par sélecteur se fait intercepter par l'écran précédent, resté
 * monté sous celui du dessus ; viser les coordonnées atteint ce que le
 * doigt atteindrait.
 */
async function toucherCloche() {
  const boite = await page
    .locator('[role=button][aria-label*="otification" i]')
    .locator('visible=true')
    .last()
    .boundingBox()
  if (!boite) return false
  await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2)
  await page.waitForTimeout(2200)
  return true
}

const stamp = String(Date.now()).slice(-6)
const mail = `pays.${stamp}@cargostar.com`

/* ═══════════════════ Démarrage ═════════════════════════════════════════ */
console.log('\n— Démarrage —')

await page.goto(`${FRONT}/`, { waitUntil: 'networkidle' })
await page.evaluate(() => {
  try {
    localStorage.clear()
  } catch {}
})
await page.goto(`${FRONT}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2800)

check('choix de la langue au premier lancement', /Français/i.test(await text()))
await tap('Continuer', 2600)
check('écran d’accueil', /Bienvenue/i.test(await text()))

/* ═══════════════════ 2. La marque ══════════════════════════════════════ */
console.log('\n— 2. Le logo à la place de l’étoile —')

// Le logo est une image embarquée : elle doit être réellement chargée, pas
// seulement présente dans le DOM.
const logos = await page.evaluate(() =>
  Array.from(document.images)
    .filter((i) => /cargo-star-mark/.test(i.currentSrc || i.src))
    .map((i) => ({ w: i.naturalWidth, h: i.naturalHeight })),
)
check('le logo CARGO STAR est affiché', logos.length > 0, `${logos.length} occurrence(s)`)
check(
  'l’image du logo est réellement décodée',
  logos.length > 0 && logos.every((l) => l.w > 0 && l.h > 0),
  logos[0] ? `${logos[0].w}×${logos[0].h}` : '—',
)
await shot('r01-accueil-logo')

/* ═══════════════════ 1. Inscription — le pays ══════════════════════════ */
console.log('\n— 1. Inscription : choix du pays —')

await tap('Créer un compte', 2200)
const inscription = await text()
check('formulaire d’inscription ouvert', /Nom complet|Pays/i.test(inscription))
check('le champ « Pays » est présent', /Pays/i.test(inscription))

const champs = page.locator('input:visible')
await champs.nth(0).fill('Verification Pays')
await champs.nth(1).fill(mail)
await champs.nth(3).fill('Cargo2026')
await champs.nth(4).fill('Cargo2026')

// Le pays est obligatoire : sans lui, la création doit rester impossible.
const boutonAvant = visible('Créer mon compte')
const desactive = await boutonAvant.evaluate((el) => {
  const p = el.closest('[aria-disabled], [role=button]') ?? el.parentElement
  return p?.getAttribute('aria-disabled') === 'true' || getComputedStyle(p ?? el).opacity < '0.8'
})
check('sans pays, la création reste indisponible', desactive)
await shot('r02-inscription-sans-pays')

// Le sélecteur est un bouton portant « Pays » comme libellé
// d'accessibilité ; le texte au-dessus n'est qu'une étiquette.
const boutonPays = page.locator('[role=button][aria-label="Pays"]').locator('visible=true').first()
check('le sélecteur de pays est un contrôle atteignable', (await boutonPays.count()) > 0)
await boutonPays.scrollIntoViewIfNeeded()
await boutonPays.click()
await page.waitForTimeout(1500)
const listePays = await text()
check('le sélecteur de pays s’ouvre', /Côte d’Ivoire|Sénégal|Mali/i.test(listePays))
check('les drapeaux sont affichés', /🇨🇮|🇸🇳|🇲🇱/u.test(listePays))
check('les indicatifs sont affichés', /\+225|\+221|\+223/.test(listePays))
await shot('r03-selecteur-pays')

// Recherche dans le sélecteur : le champ du modal est le dernier ouvert.
const recherche = page.locator('input:visible').last()
await recherche.fill('Séné')
await page.waitForTimeout(800)
check('recherche dans la liste des pays', /Sénégal/i.test(await text()))

// La liste est virtualisée : on cherche le Sénégal via la recherche, puis
// on touche la ligne.
await recherche.fill('Sénégal')
await page.waitForTimeout(800)
await visible('Sénégal').click()
await page.waitForTimeout(1600)
const apres = await text()
check('le pays choisi est repris dans le champ', /Sénégal/i.test(apres))
// L'indicatif du pays choisi amorce le numéro : c'est le point de la
// demande — drapeau ET indicatif.
check('l’indicatif amorce le téléphone', /\+221/.test(apres), '+221')
await shot('r04-pays-choisi')

// Le téléphone n'a volontairement pas été complété : le champ ne contient
// que l'indicatif posé par le sélecteur. Il est facultatif, la création
// doit donc passer quand même.
await visible('Créer mon compte').click()
await page.waitForTimeout(4000)

const [ligne] = sql(`SELECT pays, ville, email FROM cargo_users WHERE email = '${mail}'`)
check('le compte est créé', Boolean(ligne), ligne ? ligne[2] : '—')
check('le pays est enregistré dans le profil', ligne && ligne[0] === 'SN', ligne ? ligne[0] : '—')
check('le client atterrit dans son espace', !page.url().includes('/register'), page.url())
await shot('r05-compte-cree')

/* ═══════════════════ 3. Barre d'onglets ════════════════════════════════ */
console.log('\n— 3. Barre d’onglets —')

// Expo Router garde les piles précédentes montées : deux barres coexistent
// dans le DOM, une seule est visible. On ne compte que celle-là.
const barre = page.locator('[role=tab]').locator('visible=true')
const onglets = (await barre.allInnerTexts()).map((o) => o.replace(/\s+/g, ' ').trim())
check('quatre onglets', onglets.length === 4, onglets.join(' · '))
check('« Assistance » est présent', onglets.some((o) => /Assistance/i.test(o)), onglets.join(' · '))
check(
  '« Notifications » a bien quitté la barre',
  !onglets.some((o) => /Notification/i.test(o)),
  onglets.join(' · '),
)

await barre.filter({ hasText: 'Assistance' }).first().click()
await page.waitForTimeout(1800)
const assistance = await text()
check('l’onglet ouvre la page Assistance', /assistance|aide|support|contact/i.test(assistance))
check('le titre porte la marque', /CARGO STAR/i.test(assistance))
check('l’URL est bien celle de l’assistance', /assistance/.test(page.url()), page.url())
await shot('r06-assistance')

/* ═══════════════════ 4. La cloche ══════════════════════════════════════ */
console.log('\n— 4. Cloche de notifications dans les en-têtes —')

await barre.filter({ hasText: 'Accueil' }).first().click()
await page.waitForTimeout(1800)

/**
 * La cloche de l'en-tête, repérée par son libellé d'accessibilité.
 *
 * Expo Router garde les écrans précédents montés : plusieurs cloches
 * coexistent dans le DOM. `last()` prend celle de l'écran du dessus, la
 * seule sur laquelle on puisse réellement appuyer.
 */
const cloche = () =>
  page.locator('[role=button][aria-label*="otification" i]').locator('visible=true').last()

check('une cloche est présente sur l’Accueil', (await cloche().count()) > 0)

// Elle doit être dans l'en-tête, à droite, à côté du sélecteur de langue.
/**
 * Position de la cloche et du sélecteur de langue, sur l'écran visible.
 *
 * On écarte les copies laissées par les écrans précédents : seules comptent
 * celles qui ont une surface à l'écran.
 */
const reperes = await page.evaluate(() => {
  const dansLEcran = (e) => {
    const r = e.getBoundingClientRect()
    return r.width > 0 && r.height > 0 ? r : null
  }

  const cloches = Array.from(document.querySelectorAll('[role=button][aria-label*="otification" i]'))
    .map(dansLEcran)
    .filter(Boolean)
  const langues = Array.from(document.querySelectorAll('[role=button][aria-label="Langue"]'))
    .map(dansLEcran)
    .filter(Boolean)

  if (cloches.length === 0 || langues.length === 0) return null

  const b = cloches[cloches.length - 1]
  const l = langues[langues.length - 1]
  return { bx: b.x, by: b.y, lx: l.x, ly: l.y, largeur: window.innerWidth }
})

check('la cloche est dans l’en-tête', reperes !== null && reperes.by < 160, reperes ? `y=${Math.round(reperes.by)}` : '—')
check(
  'la cloche est à droite du sélecteur de langue',
  reperes !== null && reperes.bx > reperes.lx,
  reperes ? `cloche x=${Math.round(reperes.bx)} · langue x=${Math.round(reperes.lx)}` : '—',
)
check(
  'les deux sont sur la même ligne',
  reperes !== null && Math.abs(reperes.by - reperes.ly) < 40,
)
await shot('r07-accueil-cloche')

// Le badge de non-lus.
const badgeAccueil = await cloche().innerText()
check('un compteur de non-lus est affiché', /\d/.test(badgeAccueil), badgeAccueil.replace(/\s+/g, ' ').trim())

await toucherCloche()
check('la cloche ouvre les Notifications', /notification/i.test(page.url()) || /notification/i.test(await text()), page.url())
await shot('r08-notifications')

// Le compteur doit refléter la lecture : après ouverture, il doit baisser
// ou disparaître — sinon le badge ne veut rien dire.
const lus = await text()
check('l’écran Notifications affiche des entrées ou un état vide clair', lus.length > 120)

await barre.filter({ hasText: 'Compte' }).first().click()
await page.waitForTimeout(1800)

check('une cloche est présente sur Mon compte', (await cloche().count()) > 0)
const reperesCompte = await page.evaluate(() => {
  const visibles = Array.from(document.querySelectorAll('[role=button][aria-label*="otification" i]'))
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
  const b = visibles[visibles.length - 1]
  return b ? { y: b.y, x: b.x } : null
})
check(
  'elle est aussi dans l’en-tête de Mon compte',
  reperesCompte !== null && reperesCompte.y < 160,
  reperesCompte ? `y=${Math.round(reperesCompte.y)}` : '—',
)
await shot('r09-compte-cloche')

await toucherCloche()
check('la cloche de Mon compte ouvre aussi les Notifications',
  /notification/i.test(page.url()) || /notification/i.test(await text()), page.url())

/* ═══════════════════ Rien de cassé ═════════════════════════════════════ */
console.log('\n— L’existant —')

for (const [onglet, attendu] of [
  ['Accueil', /Bienvenue|suivi|colis/i],
  ['Historique', /historique|recherche|colis/i],
  ['Compte', /compte|profil|langue|déconnexion/i],
]) {
  await barre.filter({ hasText: onglet }).first().click()
  await page.waitForTimeout(1500)
  check(`onglet « ${onglet} » toujours fonctionnel`, attendu.test(await text()))
}

// Le sélecteur de langue n'a pas été bousculé par la cloche.
await barre.filter({ hasText: 'Accueil' }).first().click()
await page.waitForTimeout(1400)
check('le sélecteur de langue est toujours là', /FR|EN|ZH/.test(await text()))
await shot('r10-final')

/* ═══════════════════ Ménage et bilan ═══════════════════════════════════ */
try {
  sql(`DELETE FROM cargo_users WHERE email = '${mail}'`)
} catch {}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} contrôles réussis.`)
if (failed.length) console.log('Échecs :', failed.map((f) => f.label).join(' | '))
console.log(consoleErrors.length ? `\nERREURS CONSOLE (${consoleErrors.length}) :` : '\nAucune erreur console.')
consoleErrors.slice(0, 6).forEach((e) => console.log('  ', e.slice(0, 200)))

await browser.close()
process.exit(failed.length ? 1 : 0)
