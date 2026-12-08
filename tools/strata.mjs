#!/usr/bin/env node
// Gold Digger – fordeler jordtyper i et brett (verktøy for brettdesign)
//
//   node tools/strata.mjs [brettnr 1..] [grus%] [leire%] [frø]
//   node tools/strata.mjs 1 25 15 7      → skriver ny map-tekst for brett 1
//
// Regler:
//  - Leire legges som liggende linser (lag i fjellet), 3–9 ruter lange, 1–2 høye.
//  - Grus legges som lommer (klumper) på 3–14 ruter.
//  - Bare vanlig jord ('.') byttes ut. Stein, gull, diamanter, vegger, tomrom røres ikke.
//  - Beskyttet: ruter rundt spilleren ved start, og ruter brettet selv merker i `keep`.
//  - Grus får aldri ligge over tomrom ved start (ellers raser den med en gang).
//  - Samme frø gir alltid samme resultat.

import { LEVELS, COLS, ROWS } from '../src/engine/levels.js';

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

export function stratify(lv, sandPct, clayPct, seed) {
  const m = lv.map.map((r) => r.split(''));
  const R = rng(seed);
  const at = (x, y) => (y >= 0 && y < ROWS && x >= 0 && x < COLS ? m[y][x] : '#');
  const protectedCell = new Set();
  // rundt spilleren
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (m[y][x] === 'P') for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) protectedCell.add((x + dx) + ',' + (y + dy));
  }
  for (const [x, y] of lv.keep || []) protectedCell.add(x + ',' + y);

  const soil = () => { let d = 0, s = 0, c = 0; for (const r of m) for (const ch of r) { if (ch === '.') d++; else if (ch === 's') s++; else if (ch === 'c') c++; } return { d, s, c, t: d + s + c }; };
  const free = (x, y) => at(x, y) === '.' && !protectedCell.has(x + ',' + y);

  const total = soil().t;
  const wantClay = Math.round(total * clayPct / 100);
  const wantSand = Math.round(total * sandPct / 100);

  // Leire: liggende linser
  let guard = 0;
  while (soil().c < wantClay && guard++ < 5000) {
    const x0 = 1 + Math.floor(R() * (COLS - 2));
    const y0 = 1 + Math.floor(R() * (ROWS - 2));
    if (!free(x0, y0)) continue;
    const len = 3 + Math.floor(R() * 7);
    const h = R() < 0.35 ? 2 : 1;
    for (let dy = 0; dy < h; dy++) {
      const shift = dy ? Math.floor(R() * 3) - 1 : 0;
      for (let dx = 0; dx < len; dx++) {
        const x = x0 + dx + shift; const y = y0 + dy;
        if (free(x, y) && soil().c < wantClay) m[y][x] = 'c';
      }
    }
  }
  // Grus: klumper som vokser tilfeldig fra et frø-punkt
  guard = 0;
  while (soil().s < wantSand && guard++ < 5000) {
    const x0 = 1 + Math.floor(R() * (COLS - 2));
    const y0 = 1 + Math.floor(R() * (ROWS - 2));
    if (!free(x0, y0)) continue;
    const size = 3 + Math.floor(R() * 12);
    const q = [[x0, y0]];
    let n = 0;
    while (q.length && n < size && soil().s < wantSand) {
      const [x, y] = q.splice(Math.floor(R() * q.length), 1)[0];
      if (!free(x, y)) continue;
      m[y][x] = 's'; n++;
      q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  }
  // Grus over tomrom ved start → tilbake til jord (gjenta til stabilt, en grussøyle kan henge på en annen)
  let changed = true;
  while (changed) {
    changed = false;
    for (let y = ROWS - 2; y >= 1; y--) for (let x = 1; x < COLS - 1; x++) {
      if (m[y][x] === 's' && at(x, y + 1) === ' ') { m[y][x] = '.'; changed = true; }
    }
  }
  const st = soil();
  return { map: m.map((r) => r.join('')), stats: st };
}

// Kjørt direkte: skriv ut forslag
if (import.meta.url === `file://${process.argv[1]}`) {
  const [nr = '1', sand = '25', clay = '15', seed = '1'] = process.argv.slice(2);
  const lv = LEVELS[parseInt(nr, 10) - 1];
  const { map, stats } = stratify(lv, +sand, +clay, +seed);
  const pct = (v) => Math.round((100 * v) / stats.t);
  console.log(`// ${lv.name}: jord ${pct(stats.d)} %, grus ${pct(stats.s)} %, leire ${pct(stats.c)} % (frø ${seed})`);
  for (const r of map) console.log(`      '${r}',`);
}
