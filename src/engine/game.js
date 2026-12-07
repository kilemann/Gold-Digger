// Gold Digger – spilltilstand og regler rundt fysikken (liv, tid, poeng, brettbytte)
// Fortsatt ren logikk: ingen DOM, ingen klokke. Kalleren bestemmer når tick() kjøres.

import {
  TICK_RATE, DEATH_DELAY_TICKS, EXIT_DELAY_TICKS, STUCK_TICKS, SCORE_TIME_BONUS, DIR_NONE,
  S_PLAYING, S_DYING, S_LEVEL_DONE, S_GAME_OVER, S_WON, T_PLAYER, T_EXIT,
} from './constants.js';
import { parseLevel, countType } from './grid.js';
import { stepPhysics, EV_EXPLODE } from './physics.js';
import { isPlayerStuck } from './stuck.js';
import { LEVELS, COLS, ROWS } from './levels.js';

export const START_LIVES = 3;

export function createGame(levels = LEVELS) {
  const s = {
    levels,
    levelIndex: 0,
    lives: START_LIVES,
    score: 0,
    levelStartScore: 0,
    grid: null,
    px: 0, py: 0,
    gold: 0, required: 0, goldTotal: 0,
    timeTicks: 0,
    tickCount: 0,
    pushTicks: 0,
    playerAlive: true,
    exited: false,
    state: S_PLAYING,
    stateTicks: 0,     // nedtelling for pauser (død / brett ferdig)
    deathReason: '',
    events: 0,
    act: 0,          // A_* – hva spilleren gjorde sist tick (til animasjon)
    actDir: 0,
    gravity: false,  // tyngdekraft på spilleren (per brett: playerGravity)
    climbing: false, // står på stige i egen gravd sjakt
    hang: 0,         // ticks igjen i lufta etter hopp
    rise: 0,         // ruter igjen å stige i et hopp
    playerFalling: false,
    fallRows: 0,
    stuckTicks: 0,   // hvor lenge spilleren har sittet fast
    attempt: 0,      // øker hver gang et brett lastes (brukes av opptak)
    diamonds: 0,     // diamanter tatt på dette brettet
    diamondTotal: 0,
    dodges: 0,       // antall ganger spilleren unnslapp noe som falt
    leftIdx: -1,     // ruta spilleren gikk ut av denne ticken (intern)
    digType: 0,      // celletype spilleren gravde gjennom denne ticken (til grafikk/lyd)
    lastBonus: 0,    // tidsbonus ved sist fullførte brett
  };
  loadLevel(s, 0);
  return s;
}

export function loadLevel(s, index) {
  const lv = s.levels[index];
  const { grid, px, py } = parseLevel(lv.map, COLS, ROWS);
  if (countType(grid, T_PLAYER) !== 1) throw new Error('Brettet må ha nøyaktig én spiller');
  if (countType(grid, T_EXIT) < 1) throw new Error('Brettet mangler utgang');
  s.levelIndex = index;
  s.attempt++;
  s.grid = grid;
  s.px = px; s.py = py;
  s.gold = 0;
  s.required = lv.required;
  s.goldTotal = countType(grid, 3);
  s.diamonds = 0;
  s.diamondTotal = countType(grid, 9);
  s.dodges = 0;
  s.leftIdx = -1;
  s.timeTicks = lv.time * TICK_RATE;
  s.tickCount = 0;
  s.pushTicks = 0;
  s.gravity = !!lv.playerGravity;
  s.climbing = false;
  s.hang = 0;
  s.rise = 0;
  s.playerFalling = false;
  s.fallRows = 0;
  s.stuckTicks = 0;
  s.playerAlive = true;
  s.exited = false;
  s.state = S_PLAYING;
  s.stateTicks = 0;
  s.deathReason = '';
  s.levelStartScore = s.score;
}

export function isExitOpen(s) {
  return s.gold >= s.required;
}

export function secondsLeft(s) {
  return Math.ceil(s.timeTicks / TICK_RATE);
}

function loseLife(s, reason) {
  s.state = S_DYING;
  s.stateTicks = DEATH_DELAY_TICKS;
  s.deathReason = reason;
}

/**
 * Kjør én tick av hele spillet.
 * @param {number} dir  DIR_* for denne ticken
 */
export function tick(s, dir) {
  if (s.state === S_GAME_OVER || s.state === S_WON) return;

  // Brettet ferdig: tell ned og gå videre
  if (s.state === S_LEVEL_DONE) {
    if (--s.stateTicks <= 0) {
      if (s.levelIndex + 1 < s.levels.length) loadLevel(s, s.levelIndex + 1);
      else s.state = S_WON;
    }
    return;
  }

  // Verden fortsetter å leve (steiner faller, eksplosjoner brenner ut) også mens spilleren er død.
  const input = s.state === S_PLAYING ? dir : DIR_NONE;
  stepPhysics(s, input);
  s.tickCount++;

  if (s.state === S_PLAYING) {
    if (!s.playerAlive) {
      loseLife(s, 'Knust!');
    } else if (s.exited) {
      const bonus = secondsLeft(s) * SCORE_TIME_BONUS;
      s.score += bonus;
      s.lastBonus = bonus;
      s.state = S_LEVEL_DONE;
      s.stateTicks = EXIT_DELAY_TICKS;
    } else if (--s.timeTicks <= 0) {
      s.timeTicks = 0;
      loseLife(s, 'Tiden er ute!');
    } else {
      // Sitter spilleren fast uten noen mulig utvei? Gi ham litt tid, så mister han et liv.
      s.stuckTicks = isPlayerStuck(s) ? s.stuckTicks + 1 : 0;
      if (s.stuckTicks >= STUCK_TICKS) loseLife(s, 'Sitter fast!');
    }
    return;
  }

  if (s.state === S_DYING) {
    if (--s.stateTicks <= 0) {
      s.lives--;
      if (s.lives <= 0) {
        s.state = S_GAME_OVER;
      } else {
        s.score = s.levelStartScore; // poeng fra et mislykket forsøk teller ikke
        loadLevel(s, s.levelIndex);
      }
    }
  }
}

/** Gi opp brettet (f.eks. hvis man har gravd seg inn i en blindvei): koster ett liv. */
export function giveUp(s) {
  if (s.state === S_PLAYING) loseLife(s, 'Ga opp');
}

export function restartGame(s) {
  s.lives = START_LIVES;
  s.score = 0;
  loadLevel(s, 0);
}

export function hadExplosion(s) {
  return (s.events & EV_EXPLODE) !== 0;
}
