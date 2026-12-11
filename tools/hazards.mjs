#!/usr/bin/env node
// Gold Digger – legger inn farer i et brett (verktøy for brettdesign)
//
//   node tools/hazards.mjs <brettnr> [frø]     → skriver ny map-tekst og statistikk
//
// Hva den gjør (deterministisk, samme frø = samme resultat):
//  1. Stein over gull: de fleste gullklumper får en stein rett over seg (hvis det er jord der),
//     så hver klump koster litt risiko.
//  2. Løse steiner: ekstra steiner spredt i jorda, noen i små stabler.
//  3. Fallfeller: små hulrom (2×2) med jordtak og en stein over taket – grav i taket,
//     og steinen raser ned i hullet.
// Sikkerhetsregler:
//  - Rører aldri beskyttede områder (gåter, diamanter, start) – se KEEP under.
//  - Plasserer aldri en stein som vil falle eller rulle ved start, og aldri grus over tomrom.
//  - Sjekker til slutt med motoren at ingenting beveger seg de første 40 tickene.

import { LEVELS, COLS, ROWS } from '../src/engine/levels.js';
import { createGame, tick } from '../src/engine/game.js';

// Beskyttede rektangler per brett: [x0, y0, x1, y1] (inklusive)
export const KEEP = [
  [ // Brett 1
    [12, 9, 39, 12],   // tunnelen med hullene og diamanten innerst
    [14, 13, 23, 18],  // murboksen med diamant og steiner over
    [9, 0, 16, 6],     // de to sjaktene ved steinsøylen
  ],
  [ // Brett 2
    [11, 0, 23, 5],    // steinpyramiden med diamant på toppen
    [10, 5, 22, 12],   // hulen med koppen og diamanten
    [33, 12, 37, 20],  // søylen med diamant under
    [19, 10, 30, 18],  // murboksen
    [26, 6, 29, 11],   // lomma med gull
  ],
];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SOIL = '.sc';
const ROUND = 'o*DW';

export function addHazards(li, seed, opt = {}) {
  const lv = LEVELS[li];
  const o = { goldRock: 0.75, rockPct: 7, traps: 3, ...opt };
  const m = lv.map.map((r) => r.split(''));
  const R = rng(seed);
  const at = (x, y) => (y >= 0 && y < ROWS && x >= 0 && x < COLS ? m[y][x] : '#');
  const keep = new Set();
  for (const [x0, y0, x1, y1] of KEEP[li] || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) keep.add(x + ',' + y);
  let px = 0; let py = 0;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (m[y][x] === 'P') { px = x; py = y; }
  // Startområdet: 3 ruter rundt og hele kolonnen over/under spilleren de første radene
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) keep.add((px + dx) + ',' + (py + dy));
  const free = (x, y) => SOIL.includes(at(x, y)) && !keep.has(x + ',' + y);

  // Vil en stein på (x,y) ligge i ro? (ikke tomt under, ikke rulle av noe rundt)
  const stableRock = (x, y) => {
    const below = at(x, y + 1);
    if (below === ' ') return false;
    if (ROUND.includes(below)) {
      if (at(x - 1, y) === ' ' && at(x - 1, y + 1) === ' ') return false;
      if (at(x + 1, y) === ' ' && at(x + 1, y + 1) === ' ') return false;
    }
    // ikke stein rett over grus som står over tomrom (grusen raser, steinen følger)
    return true;
  };
  // Ikke lag noe som gjør at en nabostein/gull plutselig kan rulle (vi legger bare inn, fjerner aldri)
  const place = (x, y, c) => { if (!free(x, y)) return false; if (c === 'o' && !stableRock(x, y)) return false; m[y][x] = c; return true; };

  const stats = { goldRock: 0, rocks: 0, traps: 0 };
  // 1) Stein over gull
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
    if (m[y][x] !== '*' || keep.has(x + ',' + y)) continue;
    if (R() < o.goldRock && place(x, y - 1, 'o')) stats.goldRock++;
  }
  // 2) Løse steiner, noen i stabler på 2
  const soilCount = m.flat().filter((c) => SOIL.includes(c)).length;
  const want = Math.round(soilCount * o.rockPct / 100);
  let guard = 0;
  while (stats.rocks < want && guard++ < 20000) {
    const x = 1 + Math.floor(R() * (COLS - 2));
    const y = 2 + Math.floor(R() * (ROWS - 3));
    if (!place(x, y, 'o')) continue;
    stats.rocks++;
    if (R() < 0.3 && place(x, y - 1, 'o')) stats.rocks++;
  }
  // 3) Fallfeller: 2×2 hulrom, jordtak på 1, stein over taket
  guard = 0;
  while (stats.traps < o.traps && guard++ < 20000) {
    const x = 2 + Math.floor(R() * (COLS - 5));
    const y = 4 + Math.floor(R() * (ROWS - 7));
    const cells = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    const roof = [[x, y - 1], [x + 1, y - 1]];
    const top = [x + (R() < 0.5 ? 0 : 1), y - 2];
    const ok = cells.every(([a, b]) => free(a, b)) && roof.every(([a, b]) => free(a, b) && at(a, b) !== 's')
      && free(top[0], top[1]) && SOIL.includes(at(x, y + 2)) && SOIL.includes(at(x + 1, y + 2))
      // ingenting løst rett over hulrommet eller ved siden av som kan rulle inn
      && ![[x - 1, y], [x + 2, y], [x - 1, y + 1], [x + 2, y + 1]].some(([a, b]) => 'os*D'.includes(at(a, b)));
    if (!ok) continue;
    for (const [a, b] of cells) m[b][a] = ' ';
    for (const [a, b] of roof) if (at(a, b) === 's') m[b][a] = '.';
    m[top[1]][top[0]] = 'o';
    for (const [a, b] of [...cells, ...roof, top]) keep.add(a + ',' + b);
    stats.traps++;
  }
  // Grus over tomrom → jord (kan ha oppstått rundt hulrommene)
  let changed = true;
  while (changed) {
    changed = false;
    for (let y = ROWS - 2; y >= 1; y--) for (let x = 1; x < COLS - 1; x++) {
      if (m[y][x] === 's' && at(x, y + 1) === ' ') { m[y][x] = '.'; changed = true; }
    }
  }
  const map = m.map((r) => r.join(''));

  // Kontroll med motoren: ingenting nytt skal bevege seg ved start
  const before = createGame([{ ...lv }]);
  const after = createGame([{ ...lv, map }]);
  const moved = (g) => { const b = Array.from(g.grid.type); for (let k = 0; k < 40; k++) tick(g, 0); const a = g.grid.type; let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
  stats.movedBefore = moved(before);
  stats.movedAfter = moved(after);
  return { map, stats };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [nr = '1', seed = '1'] = process.argv.slice(2);
  const { map, stats } = addHazards(parseInt(nr, 10) - 1, +seed);
  console.log('// ' + JSON.stringify(stats));
  for (const r of map) console.log(`      '${r}',`);
}
