// Gold Digger – rutenett
// Tre flate byte-arrayer i stedet for ett objekt per celle:
//   type[i]  – celletype (T_*)
//   flags[i] – bitflagg (F_FALLING, F_MOVED)
//   aux[i]   – hjelpebyte: eksplosjonsteller, eller flytteretning (DIR_*) for stein/gull
//              som flyttet seg denne ticken (brukes bare til myk animasjon)
// Indeks: i = y * cols + x. Dette er nøyaktig samme layout som en
// UBYTE grid[ROWS*COLS] i C på Amiga – ingen pekere, ingen allokering per tick.

import {
  T_EMPTY, T_DIRT, T_ROCK, T_GOLD, T_WALL, T_STEEL, T_PLAYER, T_EXIT, T_DIAMOND, T_CLAY, T_SAND,
} from './constants.js';

export function createGrid(cols, rows) {
  const n = cols * rows;
  return {
    cols,
    rows,
    type: new Uint8Array(n),
    flags: new Uint8Array(n),
    aux: new Uint8Array(n),
  };
}

export function idx(g, x, y) {
  return y * g.cols + x;
}

export function inBounds(g, x, y) {
  return x >= 0 && y >= 0 && x < g.cols && y < g.rows;
}

// Utenfor brettet behandles som stål – da trenger fysikken aldri spesialtilfeller i kantene.
export function getType(g, x, y) {
  if (!inBounds(g, x, y)) return T_STEEL;
  return g.type[y * g.cols + x];
}

// Flytt innholdet i én celle til en annen (type + flagg + aux) og tøm kilden.
export function moveCell(g, from, to) {
  g.type[to] = g.type[from];
  g.flags[to] = g.flags[from];
  g.aux[to] = g.aux[from];
  g.type[from] = T_EMPTY;
  g.flags[from] = 0;
  g.aux[from] = 0;
}

export function setCell(g, i, type, flags = 0, aux = 0) {
  g.type[i] = type;
  g.flags[i] = flags;
  g.aux[i] = aux;
}

// ---- ASCII-format for brett ----
//  #  stål (kant)     W  murvegg (avrundet)   .  jord     (mellomrom) tom
//  o  stein           *  gull                 P  spiller  X  utgang
//  D  diamant         c  leire (hard, 2 hakk)  s  grus (løs, raser)
export const CHAR_TO_TYPE = {
  '#': T_STEEL, 'W': T_WALL, '.': T_DIRT, ' ': T_EMPTY,
  'o': T_ROCK, '*': T_GOLD, 'P': T_PLAYER, 'X': T_EXIT, 'D': T_DIAMOND,
  'c': T_CLAY, 's': T_SAND,
};

export function parseLevel(lines, cols, rows) {
  const g = createGrid(cols, rows);
  let px = -1;
  let py = -1;
  for (let y = 0; y < rows; y++) {
    const line = lines[y] || '';
    for (let x = 0; x < cols; x++) {
      const ch = line[x] === undefined ? ' ' : line[x];
      const t = CHAR_TO_TYPE[ch];
      if (t === undefined) throw new Error(`Ukjent tegn '${ch}' i brett på (${x},${y})`);
      // Ytterkanten er alltid stål, uansett hva som står i teksten.
      const edge = x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
      g.type[y * cols + x] = edge ? T_STEEL : t;
      if (t === T_PLAYER && !edge) { px = x; py = y; }
    }
  }
  if (px < 0) throw new Error('Brettet mangler spiller (P)');
  return { grid: g, px, py };
}

export function countType(g, t) {
  let n = 0;
  for (let i = 0; i < g.type.length; i++) if (g.type[i] === t) n++;
  return n;
}
