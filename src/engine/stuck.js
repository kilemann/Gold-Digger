// Gold Digger – "sitter fast"-deteksjon
//
// Spilleren sitter fast når INGENTING han kan gjøre lenger endrer brettet:
//  1. Verden står helt stille (ingen fallende/ustabile steiner, ingen eksplosjoner), og
//  2. fra alle stedene han kan nå (gå, falle, hoppe 1, stige) finnes det
//     ingen jord/gull å grave, ingen stein å dytte og ingen åpen utgang.
// Da kan han bare vandre rundt i samme lukkede rom – game.js tar et liv etter en kort stund.
//
// Algoritmen er et bredde-først-søk over posisjoner. Den er bevisst RAUS
// (heller "ikke fast" én gang for mye enn å drepe en spiller som kunne kommet seg ut).
// Kun heltall og faste arrayer – lett å porte.

import {
  JUMP_HEIGHT, T_EMPTY, T_DIRT, T_ROCK, T_GOLD, T_WALL, T_EXIT, T_EXPLODE, T_DIAMOND, T_CLAY, T_SAND, F_FALLING,
} from './constants.js';
import { getType } from './grid.js';

const STAND = 1; // kan stå her (fast grunn eller stige)
const HANG = 2;  // henger her etter et hopp

function isRounded(t) { return t === T_ROCK || t === T_GOLD || t === T_DIAMOND || t === T_WALL; }

/** Står verden stille? (ingen ting faller, ruller eller eksploderer) */
export function worldIsStatic(g) {
  const { cols, rows, type, flags } = g;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const t = type[i];
      if (t === T_EXPLODE) return false;
      if (t === T_SAND && getType(g, x, y + 1) === T_EMPTY) return false;
      if (t !== T_ROCK && t !== T_GOLD && t !== T_DIAMOND) continue;
      if (flags[i] & F_FALLING) return false;
      const below = getType(g, x, y + 1);
      if (below === T_EMPTY) return false;
      if (isRounded(below)) {
        if (getType(g, x - 1, y) === T_EMPTY && getType(g, x - 1, y + 1) === T_EMPTY) return false;
        if (getType(g, x + 1, y) === T_EMPTY && getType(g, x + 1, y + 1) === T_EMPTY) return false;
      }
    }
  }
  return true;
}

// Celletype sett fra søket: spillerens egen rute regnes som tom (han er jo ikke der
// når han står et annet sted). Uten dette kunne han "stå" på seg selv etter et hopp.
function at(s, x, y) {
  return x === s.px && y === s.py ? T_EMPTY : getType(s.grid, x, y);
}

/** Kan spilleren påvirke noe fra (x,y) i retning dx? (grave, plukke, dytte, gå ut) */
function canInteract(s, x, y, dx, dy, standing) {
  const t = at(s, x + dx, y + dy);
  if (t === T_DIRT || t === T_GOLD || t === T_DIAMOND || t === T_CLAY || t === T_SAND) return true;
  if (t === T_EXIT && s.gold >= s.required) return true;
  if (t === T_ROCK && dy === 0 && standing) {
    return at(s, x + 2 * dx, y) === T_EMPTY && at(s, x + dx, y + 1) !== T_EMPTY;
  }
  return false;
}

/**
 * @returns {boolean} true hvis spilleren garantert ikke kan komme videre
 */
export function isPlayerStuck(s) {
  if (!s.playerAlive || s.exited) return false;
  const g = s.grid;
  if (!worldIsStatic(g)) return false;
  const { cols } = g;
  const seen = new Uint8Array(cols * g.rows);
  const qx = []; const qy = []; const qm = [];

  const push = (x, y, mode) => {
    const i = y * cols + x;
    if (seen[i] & mode) return;
    seen[i] |= mode;
    qx.push(x); qy.push(y); qm.push(mode);
  };
  // Hvor havner man hvis man slipper seg fra (x,y)? (med tyngdekraft)
  const land = (x, y) => {
    while (at(s, x, y + 1) === T_EMPTY) y++;
    return y;
  };

  if (!s.gravity) {
    // Fri bevegelse i 4 retninger gjennom tomme celler
    push(s.px, s.py, STAND);
    for (let q = 0; q < qx.length; q++) {
      const x = qx[q]; const y = qy[q];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (canInteract(s, x, y, dx, dy, true)) return false;
        if (at(s, x + dx, y + dy) === T_EMPTY) push(x + dx, y + dy, STAND);
      }
    }
    return true;
  }

  // Med tyngdekraft. Startposisjon:
  if (s.hang > 0 || s.rise > 0) {
    push(s.px, s.py, HANG);
    for (let h = 1; h <= s.rise && at(s, s.px, s.py - h) === T_EMPTY; h++) push(s.px, s.py - h, HANG);
  }
  else if (s.climbing) {
    // stigen går fra spilleren ned gjennom tom sjakt: alle trinn er ståplasser
    const bottom = land(s.px, s.py);
    for (let y = s.py; y <= bottom; y++) push(s.px, y, STAND);
  } else push(s.px, land(s.px, s.py), STAND);

  for (let q = 0; q < qx.length; q++) {
    const x = qx[q]; const y = qy[q]; const mode = qm[q];
    if (mode === STAND) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (canInteract(s, x, y, dx, dy, true)) return false;
      }
      for (const dx of [1, -1]) {
        if (at(s, x + dx, y) === T_EMPTY) push(x + dx, land(x + dx, y), STAND);
      }
      // hopp: hver høyde opp til JUMP_HEIGHT er et sted han kan gå sidelengs fra
      for (let h = 1; h <= JUMP_HEIGHT && at(s, x, y - h) === T_EMPTY; h++) push(x, y - h, HANG);
    } else {
      for (const dx of [1, -1]) {
        if (canInteract(s, x, y, dx, 0, false)) return false;
        if (at(s, x + dx, y) === T_EMPTY) push(x + dx, land(x + dx, y), STAND);
      }
      push(x, land(x, y), STAND); // slipper/faller ned igjen
    }
  }
  return true;
}
