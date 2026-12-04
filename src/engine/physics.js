// Gold Digger – deterministisk tick-motor
//
// Én kall til stepPhysics() = én tick. Ingen tid, ingen tilfeldighet, ingen DOM.
// Samme starttilstand + samme input-sekvens gir alltid samme resultat
// (viktig for testing, opptak/replay og for porting til Amiga).
//
// SKANNEREKKEFØLGE: nederste rad først, venstre mot høyre.
//
// Hvordan vi unngår dobbel-oppdatering ("teleportering"):
//  1. Alle F_MOVED-flagg nullstilles i starten av ticken.
//  2. Hver gang en brikke flyttes, settes F_MOVED på MÅLCELLEN.
//  3. Skannet hopper over celler med F_MOVED.
//  Hvorfor det trengs i hvert tilfelle:
//   - Fall ned (y -> y+1): målraden er allerede skannet, så det ville gått bra uansett,
//     men flagget gjør regelen enkel og uavhengig av skanneretning.
//   - Rulle/dytte/gå MOT HØYRE (x -> x+1): målcellen skannes senere i samme rad.
//     Uten F_MOVED ville steinen rullet/falt én gang til i samme tick.
//   - Spiller går OPP (y -> y-1): målraden skannes senere. Uten flagget kunne
//     spilleren flyttet seg to ganger på én tick.
//  Bivirkning av bunn-og-opp-skann: en stabel som mister underlaget faller
//  samlet som én kolonne (cellen under er allerede tømt når cellen over skannes).

import {
  T_EMPTY, T_DIRT, T_ROCK, T_GOLD, T_WALL, T_STEEL, T_PLAYER, T_EXIT, T_EXPLODE,
  F_FALLING, F_MOVED, DIR_NONE, DIR_UP, DX, DY,
  PUSH_DELAY, EXPLODE_TICKS, SCORE_GOLD,
  A_NONE, A_WALK, A_DIG, A_GOLD, A_PUSH, A_STRAIN, A_BLOCKED,
} from './constants.js';
import { getType, moveCell, setCell } from './grid.js';

// Hendelser denne ticken (bitmaske) – brukes senere til lyd/effekter.
export const EV_DIG = 1;
export const EV_GOLD = 2;
export const EV_PUSH = 4;
export const EV_LAND = 8;
export const EV_EXPLODE = 16;
export const EV_EXIT = 32;

function isRounded(t) {
  // Stein, gull og murvegg er "runde" – ting ruller av dem. Stål, jord, spiller er flate.
  return t === T_ROCK || t === T_GOLD || t === T_WALL;
}

function explode(s, cx, cy) {
  const g = s.grid;
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      const t = getType(g, x, y);
      if (t === T_STEEL || t === T_EXIT) continue; // stål og utgang tåler alt
      if (t === T_PLAYER) s.playerAlive = false;
      // F_MOVED: nye eksplosjonsceller teller ikke ned i samme tick som de oppstår.
      setCell(g, y * g.cols + x, T_EXPLODE, F_MOVED, EXPLODE_TICKS);
    }
  }
  s.events |= EV_EXPLODE;
}

// Stein og gull: fall, knusing og rulling.
function updateFaller(s, x, y, i) {
  const g = s.grid;
  const cols = g.cols;
  const below = getType(g, x, y + 1);

  // 1) Fritt fall
  if (below === T_EMPTY) {
    const to = i + cols;
    moveCell(g, i, to);
    g.flags[to] |= F_FALLING | F_MOVED;
    return;
  }

  // 2) Knusing – KUN hvis objektet allerede var i fall (stillestående stein skader ikke)
  if ((g.flags[i] & F_FALLING) && below === T_PLAYER) {
    explode(s, x, y + 1);
    return;
  }

  // 3) Rulling av runde underlag – venstre prioriteres, så høyre (deterministisk)
  if (isRounded(below)) {
    if (getType(g, x - 1, y) === T_EMPTY && getType(g, x - 1, y + 1) === T_EMPTY) {
      const to = i - 1;
      moveCell(g, i, to);
      g.flags[to] |= F_FALLING | F_MOVED;
      return;
    }
    if (getType(g, x + 1, y) === T_EMPTY && getType(g, x + 1, y + 1) === T_EMPTY) {
      const to = i + 1;
      moveCell(g, i, to);
      g.flags[to] |= F_FALLING | F_MOVED; // MÅ settes – cellen til høyre skannes etterpå
      return;
    }
  }

  // 4) Ligger i ro
  if (g.flags[i] & F_FALLING) s.events |= EV_LAND;
  g.flags[i] &= ~F_FALLING;
}

function movePlayer(s, from, to, nx, ny) {
  moveCell(s.grid, from, to);
  s.grid.flags[to] |= F_MOVED;
  s.px = nx;
  s.py = ny;
}

function updatePlayer(s, x, y, i, dir) {
  const g = s.grid;
  if (dir === DIR_NONE || !s.playerAlive) {
    s.pushTicks = 0;
    return;
  }
  s.actDir = dir;
  s.act = A_BLOCKED; // overskrives under hvis noe faktisk skjer
  const dx = DX[dir];
  const dy = DY[dir];
  const nx = x + dx;
  const ny = y + dy;
  const t = getType(g, nx, ny);
  const to = ny * g.cols + nx;

  if (t !== T_ROCK) s.pushTicks = 0;

  switch (t) {
    case T_EMPTY:
      movePlayer(s, i, to, nx, ny);
      s.act = A_WALK;
      break;
    case T_DIRT:
      movePlayer(s, i, to, nx, ny);
      s.events |= EV_DIG;
      s.act = A_DIG;
      break;
    case T_GOLD:
      s.gold++;
      s.score += SCORE_GOLD;
      movePlayer(s, i, to, nx, ny);
      s.events |= EV_GOLD;
      s.act = A_GOLD;
      break;
    case T_EXIT:
      if (s.gold >= s.required) {
        g.type[i] = T_EMPTY;
        g.flags[i] = 0;
        s.px = nx;
        s.py = ny;
        s.exited = true;
        s.events |= EV_EXIT;
        s.act = A_WALK;
      }
      break;
    case T_ROCK: {
      // Dytting: bare sidelengs, bare stein i ro, bare inn i tom celle,
      // og steinen må ha noe under seg (ellers skal den falle, ikke dyttes).
      if (dir === DIR_UP || dy !== 0) { s.pushTicks = 0; break; }
      const bx = nx + dx;
      const ok = !(g.flags[to] & F_FALLING)
        && getType(g, bx, ny) === T_EMPTY
        && getType(g, nx, ny + 1) !== T_EMPTY;
      if (!ok) { s.pushTicks = 0; break; }
      s.pushTicks++;
      s.act = A_STRAIN;
      if (s.pushTicks > PUSH_DELAY) {
        const behind = ny * g.cols + bx;
        moveCell(g, to, behind);
        g.flags[behind] |= F_MOVED;
        movePlayer(s, i, to, nx, ny);
        s.pushTicks = 0;
        s.events |= EV_PUSH;
        s.act = A_PUSH;
      }
      break;
    }
    default:
      break; // vegg, stål, eksplosjon: blokkert
  }
}

/**
 * Kjør én tick.
 * @param {object} s    spilltilstand (se game.js)
 * @param {number} dir  DIR_* fra input denne ticken (DIR_NONE hvis spilleren skal stå i ro)
 */
export function stepPhysics(s, dir) {
  const g = s.grid;
  const { cols, rows, type, flags } = g;
  s.events = 0;
  s.act = A_NONE;
  s.actDir = DIR_NONE;

  // Steg 1: nullstill "flyttet"-flagget
  for (let i = 0; i < flags.length; i++) flags[i] &= ~F_MOVED;

  // Steg 2: skann nedenfra og opp, venstre mot høyre
  for (let y = rows - 1; y >= 0; y--) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (flags[i] & F_MOVED) continue;
      switch (type[i]) {
        case T_ROCK:
        case T_GOLD:
          updateFaller(s, x, y, i);
          break;
        case T_PLAYER:
          updatePlayer(s, x, y, i, dir);
          break;
        case T_EXPLODE:
          if (--g.aux[i] === 0) setCell(g, i, T_EMPTY);
          break;
        default:
          break;
      }
    }
  }
}
