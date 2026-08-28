/**
 * Génération des références CARGO STAR.
 * L'alphabet exclut I, O, 0 et 1 pour éviter toute confusion à la lecture
 * d'une étiquette imprimée ou d'une référence dictée au téléphone.
 */

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomBlock(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

/**
 * Référence unique d'un colis — ex. `CS-2026-8F3K2Q`.
 * `taken` permet de garantir l'unicité au sein du jeu de données courant.
 */
export function generateReference(taken: Iterable<string> = [], year = new Date().getFullYear()): string {
  const used = new Set(taken);
  for (let attempt = 0; attempt < 200; attempt++) {
    const ref = `CS-${year}-${randomBlock(6)}`;
    if (!used.has(ref)) return ref;
  }
  // Repli déterministe, ne devrait jamais être atteint
  return `CS-${year}-${randomBlock(6)}${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

/** Identifiant de compte client — ex. `CS-CLI-0042` */
export function generateAccountId(taken: Iterable<string> = []): string {
  const used = new Set(taken);
  let n = used.size + 1;
  let id = `CS-CLI-${String(n).padStart(4, '0')}`;
  while (used.has(id)) {
    n += 1;
    id = `CS-CLI-${String(n).padStart(4, '0')}`;
  }
  return id;
}

/** Identifiant d'une opération groupée */
export function generateBatchId(): string {
  return `LOT-${randomBlock(5)}`;
}

/** Contenu encodé dans le QR Code de l'étiquette */
export function qrPayload(reference: string): string {
  return `CARGOSTAR:${reference}`;
}

/**
 * Extrait la référence d'un contenu scanné.
 * Accepte le préfixe `CARGOSTAR:`, une URL de suivi, ou la référence brute.
 */
export function parseScanned(raw: string): string | null {
  const value = raw.trim().toUpperCase();
  if (!value) return null;
  const withoutScheme = value.replace(/^CARGOSTAR:/, '').replace(/^HTTPS?:\/\/[^/]+\/[A-Z]\//, '');
  const match = withoutScheme.match(/CS-\d{4}-[A-Z0-9]{6,}/);
  return match ? match[0] : null;
}

/** Normalise une saisie utilisateur pour la recherche */
export function normalizeQuery(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}
