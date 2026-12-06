#!/usr/bin/env node
// Spill av en Gold Digger-feilrapport uten nettleser.
//   node tools/replay.mjs "GD1-..."            sammendrag + brettet rundt spilleren til slutt
//   node tools/replay.mjs "GD1-..." --at 120   vis brettet ved tick 120 i siste forsøk
//   node tools/replay.mjs "GD1-..." --trace    én linje per tick (posisjon, handling, tilstand)
import { parseReport, replayAttempt, decodeInputs } from '../src/engine/replay.js';
import { LEVELS } from '../src/engine/levels.js';
import { TYPE_NAMES } from '../src/engine/constants.js';

const [code, ...args] = process.argv.slice(2);
if (!code) { console.error('Bruk: node tools/replay.mjs "GD1-..." [--at N] [--trace]'); process.exit(1); }
const at = args.includes('--at') ? parseInt(args[args.indexOf('--at') + 1], 10) : -1;
const trace = args.includes('--trace');
const CH = ' .o*W#PX@';

function board(g, rad = 10) {
  const { cols, rows, type } = g.grid;
  const out = [];
  for (let y = Math.max(0, g.py - rad); y <= Math.min(rows - 1, g.py + rad); y++) {
    let r = String(y).padStart(2) + ' ';
    for (let x = 0; x < cols; x++) r += CH[type[y * cols + x]];
    out.push(r);
  }
  return out.join('\n');
}

const rep = parseReport(code);
console.log(`Versjon i rapport: ${rep.v}, forsøk: ${rep.a.length}, øyeblikk: ${JSON.stringify(rep.s)}`);
rep.a.forEach((a, n) => {
  const last = n === rep.a.length - 1;
  const ticks = decodeInputs(a.t).length;
  const { game, mismatch } = replayAttempt(LEVELS, a, (g, i, c) => {
    if (last && trace) console.log(`${i}\t${c}\tpos ${g.px},${g.py}\tact ${g.act}\tstate ${g.state}\tfall ${g.playerFalling ? 1 : 0}\tklatr ${g.climbing ? 1 : 0}`);
    if (last && i === at) { console.log(`--- tick ${i} ---`); console.log(board(g)); }
  });
  console.log(`\nForsøk ${n + 1}: brett ${a.l + 1}, ${ticks} ticks, slutt: "${a.e || '-'}"${mismatch ? '  ⚠ BRETTET ER ENDRET SIDEN OPPTAKET' : ''}`);
  console.log(`  Avspilt: pos ${game.px},${game.py}  gull ${game.gold}/${game.required}  tilstand ${game.state}  årsak "${game.deathReason}"`);
  if (last) console.log(board(game));
});
