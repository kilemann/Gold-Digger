#!/usr/bin/env node
// Gold Digger – grovt anslag på hvor mange ticks en effektiv runde tar (for å sette tidsgrense)
// Grådig rute: start → nærmeste gull → ... til kravet er nådd → utgang.
// Kostnad per rute: 1 for tomt/jord/grus/gull/diamant, 2 for leire (2 hakk). Stein og vegg er sperret.
// Tyngdekraft og fysikk regnes ikke med – derfor ganges tiden opp med en faktor i levels.js.
//   node tools/route.mjs <brettnr> [krav]

import { LEVELS, COLS, ROWS } from '../src/engine/levels.js';

export function routeTicks(map, required) {
  const cost = (c) => (c === 'c' ? 2 : ' .s*DPX'.includes(c) ? 1 : Infinity);
  const N = COLS * ROWS;
  let start = 0; const golds = []; let exit = 0;
  map.forEach((r, y) => [...r].forEach((c, x) => {
    const i = y * COLS + x;
    if (c === 'P') start = i; else if (c === '*') golds.push(i); else if (c === 'X') exit = i;
  }));
  const dijkstra = (from) => {
    const d = new Float64Array(N).fill(Infinity); d[from] = 0;
    const done = new Uint8Array(N);
    for (;;) {
      let u = -1; let best = Infinity;
      for (let i = 0; i < N; i++) if (!done[i] && d[i] < best) { best = d[i]; u = i; }
      if (u < 0) break;
      done[u] = 1;
      const x = u % COLS; const y = (u / COLS) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx; const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const v = ny * COLS + nx; const c = cost(map[ny][nx]);
        if (d[u] + c < d[v]) d[v] = d[u] + c;
      }
    }
    return d;
  };
  let pos = start; let total = 0; const left = new Set(golds); let got = 0; const unreachable = [];
  while (got < required) {
    const d = dijkstra(pos);
    let best = -1;
    for (const g of left) if (d[g] < Infinity && (best < 0 || d[g] < d[best])) best = g;
    if (best < 0) { unreachable.push(...left); break; }
    total += d[best]; pos = best; left.delete(best); got++;
  }
  const d = dijkstra(pos);
  total += d[exit];
  return { ticks: total, got, unreachable: unreachable.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [nr = '1', req] = process.argv.slice(2);
  const lv = LEVELS[parseInt(nr, 10) - 1];
  const r = routeTicks(lv.map, req ? +req : lv.required);
  console.log(lv.name, r, 'sekunder ved 7 ticks/s:', (r.ticks / 7).toFixed(1));
}
