// Minimal ISO/IEC 18004 QR Code (Version 2-M, 25x25) matrix generator for ASCII URLs (up to 26 bytes).

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsEcc(data: number[], eccLen: number): number[] {
  const gen = buildRsGenerator(eccLen);
  const res = new Array<number>(data.length + eccLen).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

function computeFormatBits(eccLevelBits: number, maskIdx: number): number {
  const data = (eccLevelBits << 3) | maskIdx;
  let rem = data << 10;
  const gen = 0x537;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= gen << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

const MASK_FNS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function scoreMatrix(grid: boolean[][]): number {
  const n = grid.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in rows/cols
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (grid[r][c] === grid[r][c - 1]) {
        run++;
        if (run === 5) penalty += 3;
        else if (run > 5) penalty += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (grid[r][c] === grid[r - 1][c]) {
        run++;
        if (run === 5) penalty += 3;
        else if (run > 5) penalty += 1;
      } else {
        run = 1;
      }
    }
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r][c];
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 4: dark ratio balance
  let dark = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c]) dark++;
    }
  }
  const pct = (dark * 100) / (n * n);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function generateQrMatrixV2(text: string): boolean[][] {
  const size = 25; // Version 2
  const dataCapBytes = 28; // Version 2-M
  const eccLen = 16;

  const rawBytes = Array.from(new TextEncoder().encode(text)).slice(0, 26);

  // Bit stream: 4-bit Byte mode (0100) + 8-bit length + bytes + terminator
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4);
  pushBits(rawBytes.length, 8);
  for (const b of rawBytes) pushBits(b, 8);
  const maxDataBits = dataCapBytes * 8;
  for (let i = 0; i < 4 && bits.length < maxDataBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  let padToggle = 0;
  while (codewords.length < dataCapBytes) {
    codewords.push(padToggle % 2 === 0 ? 0xec : 0x11);
    padToggle++;
  }

  const ecc = computeRsEcc(codewords, eccLen);
  const allCodewords = [...codewords, ...ecc];
  const streamBits: number[] = [];
  for (const cw of allCodewords) {
    for (let i = 7; i >= 0; i--) streamBits.push((cw >> i) & 1);
  }
  // 7 remainder bits for Version 2
  for (let i = 0; i < 7; i++) streamBits.push(0);

  const base = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const reserved = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  const setFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        reserved[r][c] = true;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        base[r][c] = inOuter && (onBorder || inCenter);
      }
    }
  };

  setFinder(0, 0);
  setFinder(0, size - 7);
  setFinder(size - 7, 0);

  // Alignment pattern at (18, 18) for Version 2
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = 18 + dr;
      const c = 18 + dc;
      reserved[r][c] = true;
      base[r][c] =
        Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    base[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    base[i][6] = i % 2 === 0;
  }

  // Dark module
  reserved[4 * 2 + 9][8] = true;
  base[4 * 2 + 9][8] = true;

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = true;
  }
  for (let i = size - 7; i < size; i++) {
    reserved[i][8] = true;
  }

  const placeData = (maskIdx: number): boolean[][] => {
    const grid = base.map((row) => [...row]);
    const maskFn = MASK_FNS[maskIdx];
    let bitIdx = 0;
    let upward = true;

    for (let rightCol = size - 1; rightCol > 0; rightCol -= 2) {
      if (rightCol === 6) rightCol--;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let offset = 0; offset < 2; offset++) {
          const c = rightCol - offset;
          if (reserved[r][c]) continue;
          const bit = bitIdx < streamBits.length ? streamBits[bitIdx++] === 1 : false;
          grid[r][c] = maskFn(r, c) ? !bit : bit;
        }
      }
      upward = !upward;
    }

    // Write format info (ECC level M = 0b00)
    const fmt = computeFormatBits(0b00, maskIdx);
    const fmtBit = (idx: number) => ((fmt >> idx) & 1) === 1;

    // Top-left
    const tlCols = [0, 1, 2, 3, 4, 5, 7, 8];
    for (let i = 0; i < 8; i++) grid[8][tlCols[i]] = fmtBit(14 - i);
    const tlRows = [7, 5, 4, 3, 2, 1, 0];
    for (let i = 0; i < 7; i++) grid[tlRows[i]][8] = fmtBit(6 - i);

    // Bottom-left & top-right
    for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = fmtBit(14 - i);
    for (let i = 0; i < 8; i++) grid[8][size - 8 + i] = fmtBit(7 - i);

    return grid;
  };

  let bestGrid = placeData(0);
  let bestScore = scoreMatrix(bestGrid);
  for (let m = 1; m < 8; m++) {
    const cand = placeData(m);
    const sc = scoreMatrix(cand);
    if (sc < bestScore) {
      bestScore = sc;
      bestGrid = cand;
    }
  }

  return bestGrid;
}
