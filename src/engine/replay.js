// Gold Digger – opptak og avspilling
//
// Motoren er deterministisk: samme brett + samme input per tick gir nøyaktig samme spill.
// Et opptak er derfor bare listen over input per tick, komprimert:
//   N U D L R = retning (ingen/opp/ned/venstre/høyre) i én tick
//   G         = "gi opp" (kalles mellom to ticks)
//   bokstav + antall i base36 når samme input gjentas: "N1fR3" = 51× ingen, 3× høyre
// Feilrapport-koden er "GD1-" + base64url(JSON) med de siste forsøkene.

import { DIR_NONE } from './constants.js';
import { createGame, loadLevel, tick, giveUp } from './game.js';

const LETTERS = 'NUDLR';
const MAX_ATTEMPTS = 3;
const MAX_TICKS = 30000; // ca. 70 min per forsøk – nok, og holder koden kort nok

/** Enkel 32-bits FNV-1a hash av brettet, så vi ser om brettet er endret siden opptaket */
export function hashLevel(lv) {
  let h = 0x811c9dc5;
  const s = lv.map.join('\n') + '|' + lv.required + '|' + lv.time + '|' + (lv.playerGravity ? 1 : 0);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function encodeInputs(list) {
  let out = '';
  let i = 0;
  while (i < list.length) {
    const c = list[i];
    let n = 1;
    while (i + n < list.length && list[i + n] === c) n++;
    out += c + (n > 1 ? n.toString(36) : '');
    i += n;
  }
  return out;
}

export function decodeInputs(str) {
  const list = [];
  const re = /([NUDLRG])([0-9a-z]*)/g;
  let m;
  while ((m = re.exec(str)) !== null) {
    const n = m[2] ? parseInt(m[2], 36) : 1;
    for (let k = 0; k < n; k++) list.push(m[1]);
  }
  return list;
}

/** Tar opp input for de siste forsøkene. Et nytt forsøk starter hver gang et brett lastes. */
export function createRecorder() {
  const attempts = [];
  let cur = null;
  let lastAttempt = -1;

  function sync(game) {
    if (game.attempt !== lastAttempt) {
      lastAttempt = game.attempt;
      cur = { l: game.levelIndex, h: hashLevel(game.levels[game.levelIndex]), inputs: [], end: '' };
      attempts.push(cur);
      if (attempts.length > MAX_ATTEMPTS) attempts.shift();
    }
  }

  return {
    /** Kall rett FØR tick(game, dir) */
    tick(game, dir) {
      sync(game);
      if (cur.inputs.length < MAX_TICKS) cur.inputs.push(LETTERS[dir] || 'N');
    },
    giveUp(game) {
      sync(game);
      cur.inputs.push('G');
    },
    /** Noter hvordan forsøket endte (dødsårsak e.l.) */
    note(game, text) {
      sync(game);
      cur.end = text;
    },
    get attempts() { return attempts; },
  };
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64) {
  const s = b64.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '==='.slice((s.length + 3) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Lager feilrapport-kode av opptaket + et øyeblikksbilde av tilstanden nå */
export function makeReport(recorder, game, version) {
  const data = {
    v: version,
    a: recorder.attempts.map((a) => ({ l: a.l, h: a.h, t: encodeInputs(a.inputs), e: a.end })),
    s: { l: game.levelIndex, x: game.px, y: game.py, g: game.gold, st: game.state, tk: game.tickCount },
  };
  return 'GD1-' + toBase64Url(JSON.stringify(data));
}

export function parseReport(code) {
  const m = /GD1-([A-Za-z0-9_-]+)/.exec(String(code).trim());
  if (!m) throw new Error('Ikke en Gold Digger-kode (skal starte med GD1-)');
  return JSON.parse(fromBase64Url(m[1]));
}

/**
 * Spill av ett forsøk i motoren uten grafikk.
 * @returns {{ game: object, mismatch: boolean }}
 */
export function replayAttempt(levels, attempt, onTick) {
  const game = createGame(levels);
  loadLevel(game, attempt.l);
  game.lives = 99; // avspillingen skal ikke stoppe på game over
  const mismatch = hashLevel(levels[attempt.l]) !== attempt.h;
  const list = decodeInputs(attempt.t);
  const startAttempt = game.attempt;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === 'G') giveUp(game);
    else tick(game, LETTERS.indexOf(c));
    if (onTick) onTick(game, i, c);
    if (game.attempt !== startAttempt) break; // brettet startet på nytt: forsøket er slutt
  }
  return { game, mismatch };
}

export { LETTERS, DIR_NONE };
