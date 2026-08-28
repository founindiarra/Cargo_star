/**
 * Encodeur QR Code autonome (mode octet, niveau de correction M, versions 1 à 10).
 *
 * Aucune dépendance native : la matrice produite est rendue à la fois
 *  - dans l'application (composant <QRCode /> en <View>),
 *  - et dans les documents PDF (étiquette / facture) sous forme de <rect> SVG.
 */

const EC_LEVEL_M = 0;

/** Capacité en octets (mode octet, niveau M) par version */
const BYTE_CAPACITY_M = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];

/** Nombre total de codewords par version */
const TOTAL_CODEWORDS = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];

/** Blocs de correction d'erreur (niveau M) : [ecPerBlock, [nbBlocs, dataParBloc], ...] */
const EC_BLOCKS_M: { ecPerBlock: number; groups: [number, number][] }[] = [
  { ecPerBlock: 10, groups: [[1, 16]] },
  { ecPerBlock: 16, groups: [[1, 28]] },
  { ecPerBlock: 26, groups: [[1, 44]] },
  { ecPerBlock: 18, groups: [[2, 32]] },
  { ecPerBlock: 24, groups: [[2, 43]] },
  { ecPerBlock: 16, groups: [[4, 27]] },
  { ecPerBlock: 18, groups: [[4, 31]] },
  { ecPerBlock: 22, groups: [[2, 38], [2, 39]] },
  { ecPerBlock: 22, groups: [[3, 36], [2, 37]] },
  { ecPerBlock: 26, groups: [[4, 43], [1, 44]] },
];

/** Centres des motifs d'alignement par version */
const ALIGNMENT_CENTERS: number[][] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

/* ------------------------------------------------------------------ */
/*  Arithmétique de Galois GF(256)                                     */
/* ------------------------------------------------------------------ */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

/** Polynôme générateur de degré `degree` */
function generatorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

/** Codewords de correction d'erreur Reed-Solomon */
function reedSolomon(data: Uint8Array, ecLength: number): Uint8Array {
  const gen = generatorPoly(ecLength);
  const remainder = new Uint8Array(data.length + ecLength);
  remainder.set(data);
  for (let i = 0; i < data.length; i++) {
    const factor = remainder[i];
    if (factor === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      remainder[i + j] ^= gfMul(gen[j], factor);
    }
  }
  return remainder.slice(data.length);
}

/* ------------------------------------------------------------------ */
/*  Informations de format et de version (BCH)                         */
/* ------------------------------------------------------------------ */

function bchFormat(data: number): number {
  let d = data << 10;
  for (let i = 4; i >= 0; i--) {
    if (d & (1 << (i + 10))) d ^= 0x537 << i;
  }
  return ((data << 10) | d) ^ 0x5412;
}

function bchVersion(version: number): number {
  let d = version << 12;
  for (let i = 5; i >= 0; i--) {
    if (d & (1 << (i + 12))) d ^= 0x1f25 << i;
  }
  return (version << 12) | d;
}

/* ------------------------------------------------------------------ */
/*  Construction de la matrice                                         */
/* ------------------------------------------------------------------ */

type Grid = { modules: (boolean | null)[][]; reserved: boolean[][]; size: number };

function createGrid(size: number): Grid {
  return {
    size,
    modules: Array.from({ length: size }, () => new Array<boolean | null>(size).fill(null)),
    reserved: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
  };
}

function setModule(g: Grid, row: number, col: number, dark: boolean, reserve = true) {
  g.modules[row][col] = dark;
  if (reserve) g.reserved[row][col] = true;
}

function placeFinder(g: Grid, row: number, col: number) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= g.size || cc < 0 || cc >= g.size) continue;
      const inRing = (r >= 0 && r <= 6 && (c === 0 || c === 6)) || (c >= 0 && c <= 6 && (r === 0 || r === 6));
      const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      setModule(g, rr, cc, inRing || inCore);
    }
  }
}

function placeAlignment(g: Grid, version: number) {
  const centers = ALIGNMENT_CENTERS[version - 1];
  for (const r of centers) {
    for (const c of centers) {
      // Ignorer les positions recouvrant les motifs de détection
      if ((r === 6 && c === 6) || (r === 6 && c === g.size - 7) || (r === g.size - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setModule(g, r + dr, c + dc, dark);
        }
      }
    }
  }
}

function placeTiming(g: Grid) {
  for (let i = 8; i < g.size - 8; i++) {
    const dark = i % 2 === 0;
    setModule(g, 6, i, dark);
    setModule(g, i, 6, dark);
  }
}

function reserveFormatAreas(g: Grid) {
  for (let i = 0; i < 9; i++) {
    if (!g.reserved[8][i]) setModule(g, 8, i, false);
    if (!g.reserved[i][8]) setModule(g, i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    if (!g.reserved[8][g.size - 1 - i]) setModule(g, 8, g.size - 1 - i, false);
    if (!g.reserved[g.size - 1 - i][8]) setModule(g, g.size - 1 - i, 8, false);
  }
  // Module sombre permanent
  setModule(g, g.size - 8, 8, true);
}

function placeVersionInfo(g: Grid, version: number) {
  if (version < 7) return;
  const bits = bchVersion(version);
  for (let i = 0; i < 18; i++) {
    const dark = ((bits >> i) & 1) === 1;
    const row = Math.floor(i / 3);
    const col = g.size - 11 + (i % 3);
    setModule(g, row, col, dark);
    setModule(g, col, row, dark);
  }
}

function placeFormatInfo(g: Grid, mask: number) {
  const bits = bchFormat((EC_LEVEL_M << 3) | mask);
  const n = g.size;
  for (let i = 0; i < 15; i++) {
    const dark = ((bits >> i) & 1) === 1;

    // Copie 1 — bande verticale puis horizontale autour du motif haut-gauche
    if (i < 6) setModule(g, i, 8, dark);
    else if (i === 6) setModule(g, 7, 8, dark);
    else if (i === 7) setModule(g, 8, 8, dark);
    else if (i === 8) setModule(g, 8, 7, dark);
    else setModule(g, 8, 14 - i, dark);

    // Copie 2 — sous le motif bas-gauche puis à gauche du motif haut-droit
    if (i < 8) setModule(g, 8, n - 1 - i, dark);
    else setModule(g, n - 15 + i, 8, dark);
  }
}

const MASK_FN: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function placeData(g: Grid, bits: number[], mask: number) {
  let bitIndex = 0;
  let upward = true;
  for (let right = g.size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5; // sauter la colonne de synchronisation
    for (let step = 0; step < g.size; step++) {
      const row = upward ? g.size - 1 - step : step;
      for (let k = 0; k < 2; k++) {
        const col = right - k;
        if (g.reserved[row][col]) continue;
        let dark = bitIndex < bits.length ? bits[bitIndex] === 1 : false;
        bitIndex++;
        if (MASK_FN[mask](row, col)) dark = !dark;
        g.modules[row][col] = dark;
      }
    }
    upward = !upward;
  }
}

/* ------------------------------------------------------------------ */
/*  Pénalités (choix du masque optimal)                                */
/* ------------------------------------------------------------------ */

function penalty(g: Grid): number {
  const n = g.size;
  const m = g.modules as boolean[][];
  let score = 0;

  // Règle 1 — séries de 5 modules identiques ou plus
  for (let i = 0; i < n; i++) {
    let runRow = 1;
    let runCol = 1;
    for (let j = 1; j < n; j++) {
      runRow = m[i][j] === m[i][j - 1] ? runRow + 1 : 1;
      if (runRow === 5) score += 3;
      else if (runRow > 5) score += 1;
      runCol = m[j][i] === m[j - 1][i] ? runCol + 1 : 1;
      if (runCol === 5) score += 3;
      else if (runCol > 5) score += 1;
    }
  }

  // Règle 2 — blocs 2×2 de même couleur
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const v = m[i][j];
      if (v === m[i][j + 1] && v === m[i + 1][j] && v === m[i + 1][j + 1]) score += 3;
    }
  }

  // Règle 3 — motifs 1:1:3:1:1 entourés de clair
  const p1 = [true, false, true, true, true, false, true, false, false, false, false];
  const p2 = [false, false, false, false, true, false, true, true, true, false, true];
  const matches = (get: (k: number) => boolean, start: number, pattern: boolean[]) => {
    for (let k = 0; k < pattern.length; k++) if (get(start + k) !== pattern[k]) return false;
    return true;
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= n - 11; j++) {
      if (matches((k) => m[i][k], j, p1) || matches((k) => m[i][k], j, p2)) score += 40;
      if (matches((k) => m[k][i], j, p1) || matches((k) => m[k][i], j, p2)) score += 40;
    }
  }

  // Règle 4 — proportion de modules sombres
  let dark = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (m[i][j]) dark++;
  const percent = (dark * 100) / (n * n);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;

  return score;
}

/* ------------------------------------------------------------------ */
/*  API publique                                                       */
/* ------------------------------------------------------------------ */

function toUtf8Bytes(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let code = text.codePointAt(i)!;
    if (code > 0xffff) i++;
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    else
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
  }
  return new Uint8Array(out);
}

/**
 * Encode `text` et renvoie la matrice de modules (true = sombre).
 * Lève une erreur si le contenu dépasse la capacité de la version 10.
 */
export function encodeQR(text: string): boolean[][] {
  const bytes = toUtf8Bytes(text);

  const version = BYTE_CAPACITY_M.findIndex((cap) => bytes.length <= cap) + 1;
  if (version === 0) {
    throw new Error(`Contenu QR trop long (${bytes.length} octets, maximum 213).`);
  }

  const spec = EC_BLOCKS_M[version - 1];
  const totalDataCodewords = spec.groups.reduce((sum, [count, size]) => sum + count * size, 0);
  const countBits = version < 10 ? 8 : 16;

  // --- Flux binaire ---
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  push(0b0100, 4); // mode octet
  push(bytes.length, countBits);
  for (const b of bytes) push(b, 8);

  const capacityBits = totalDataCodewords * 8;
  // Terminateur
  for (let i = 0; i < 4 && bits.length < capacityBits; i++) bits.push(0);
  // Alignement sur l'octet
  while (bits.length % 8 !== 0) bits.push(0);
  // Octets de remplissage
  const padBytes = [0xec, 0x11];
  let padIndex = 0;
  while (bits.length < capacityBits) {
    push(padBytes[padIndex % 2], 8);
    padIndex++;
  }

  const dataCodewords = new Uint8Array(totalDataCodewords);
  for (let i = 0; i < totalDataCodewords; i++) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i * 8 + j];
    dataCodewords[i] = byte;
  }

  // --- Découpage en blocs + correction d'erreur ---
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const [count, size] of spec.groups) {
    for (let b = 0; b < count; b++) {
      const block = dataCodewords.slice(offset, offset + size);
      offset += size;
      dataBlocks.push(block);
      ecBlocks.push(reedSolomon(block, spec.ecPerBlock));
    }
  }

  // --- Entrelacement ---
  const finalCodewords: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) if (i < block.length) finalCodewords.push(block[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of ecBlocks) finalCodewords.push(block[i]);
  }
  if (finalCodewords.length !== TOTAL_CODEWORDS[version - 1]) {
    throw new Error('Erreur interne : nombre de codewords inattendu.');
  }

  const finalBits: number[] = [];
  for (const cw of finalCodewords) for (let i = 7; i >= 0; i--) finalBits.push((cw >> i) & 1);

  // --- Matrice : motifs fixes puis données, pour chaque masque ---
  const size = version * 4 + 17;
  let best: Grid | null = null;
  let bestScore = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const g = createGrid(size);
    placeFinder(g, 0, 0);
    placeFinder(g, 0, size - 7);
    placeFinder(g, size - 7, 0);
    placeAlignment(g, version);
    placeTiming(g);
    reserveFormatAreas(g);
    placeVersionInfo(g, version);
    placeData(g, finalBits, mask);
    placeFormatInfo(g, mask);

    const score = penalty(g);
    if (score < bestScore) {
      bestScore = score;
      best = g;
    }
  }

  return (best!.modules as boolean[][]).map((row) => row.slice());
}

/** Rend la matrice sous forme de SVG autonome (utilisé dans les PDF). */
export function qrToSvg(text: string, sizePx = 160, quietZone = 4): string {
  const matrix = encodeQR(text);
  const n = matrix.length;
  const total = n + quietZone * 2;
  const rects: string[] = [];
  for (let r = 0; r < n; r++) {
    let runStart = -1;
    for (let c = 0; c <= n; c++) {
      const dark = c < n && matrix[r][c];
      if (dark && runStart === -1) runStart = c;
      if (!dark && runStart !== -1) {
        rects.push(
          `<rect x="${runStart + quietZone}" y="${r + quietZone}" width="${c - runStart}" height="1"/>`,
        );
        runStart = -1;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#000000">${rects.join('')}</g></svg>`;
}
