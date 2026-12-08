// Gold Digger – Canvas-renderer
// Leser KUN spilltilstanden; endrer den aldri. Kan byttes ut (WebGL, Amiga-blitter)
// uten at motoren merker det.

import {
  T_EMPTY, T_DIRT, T_ROCK, T_GOLD, T_WALL, T_STEEL, T_PLAYER, T_EXIT, T_EXPLODE, T_DIAMOND, T_CLAY, T_SAND,
  SCORE_DIAMOND, SCORE_DODGE,
  F_FALLING, F_MOVED, EXPLODE_TICKS, TICK_RATE, SCORE_GOLD,
  A_NONE, A_WALK, A_DIG, A_GOLD, A_PUSH, A_STRAIN, A_BLOCKED, A_FALL, A_JUMP, A_HANG, A_CLIMB,
  DIR_LEFT, DIR_RIGHT, DX, DY,
} from '../engine/constants.js';
import { isExitOpen } from '../engine/game.js';
import { EV_DIAMOND, EV_DODGE, EV_CLAY_HIT } from '../engine/physics.js';
import { drawMiner } from './miner.js';

const TICK_MS = 1000 / TICK_RATE;
// Varighet på animasjoner (ms). Hakk og skritt varer én tick, så de gjentas jevnt når man holder inne.
const DUR = { [A_WALK]: TICK_MS, [A_DIG]: TICK_MS * 1.05, [A_PUSH]: TICK_MS, [A_STRAIN]: TICK_MS,
  [A_FALL]: TICK_MS, [A_JUMP]: TICK_MS, [A_HANG]: TICK_MS, [A_CLIMB]: TICK_MS };
const CHUTE_MS = 220; // fallskjermen folder seg ut
const POCKET_MS = 520;

const MIN_TILE = 22; // CSS-piksler – under dette scroller kameraet i stedet for å krympe
// Zoomnivåer: hvor mange rader som skal synes i høyden (siste = hele brettet)
export const ZOOM_ROWS = [8, 11, 15, 99];
export const ZOOM_DEFAULT = 1;
const MIN_COLS = 9; // vis alltid minst så mange kolonner i bredden (smal mobil)

const PAL = {
  empty: '#140d08',
  dirtA: '#6b4223', dirtB: '#5a361c', dirtC: '#7d5030',
  rock: '#8d8a86', rockDark: '#57534f', rockLight: '#c9c5bf',
  gold: '#f5c542', goldDark: '#b07d12', goldLight: '#fff1b0',
  wall: '#7a3b2e', wallMortar: '#3e1d16', wallLight: '#a0564a',
  steel: '#3d4650', steelLight: '#6b7785', steelDark: '#22282f',
  fall: '#ff5a36',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const cache = new Map();
  let tile = 24;
  let dpr = 1;
  let camX = 0;
  let camY = 0;
  let viewW = 0;
  let viewH = 0;

  let zoom = ZOOM_DEFAULT;
  let lastCols = 40;
  let lastRows = 22;

  function setZoom(z) {
    zoom = Math.max(0, Math.min(ZOOM_ROWS.length - 1, z));
    resize(lastCols, lastRows);
    return zoom;
  }

  function resize(cols, rows) {
    lastCols = cols; lastRows = rows;
    const r = canvas.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    viewW = Math.max(1, Math.floor(r.width));
    viewH = Math.max(1, Math.floor(r.height));
    // Hele brettet: største flis som får plass (men aldri mindre enn MIN_TILE)
    const fitAll = Math.floor(Math.min(viewW / cols, viewH / rows));
    const whole = fitAll >= MIN_TILE ? fitAll : Math.max(MIN_TILE, Math.floor(viewH / rows));
    // Zoom: ønsket antall rader i høyden, men minst MIN_COLS kolonner i bredden
    const want = Math.min(viewH / Math.min(ZOOM_ROWS[zoom], rows), viewW / MIN_COLS);
    tile = Math.max(whole, Math.floor(want));
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';
    cache.clear();
  }

  // ---------- Fliser tegnes én gang per størrelse og caches ----------
  function sprite(key, draw) {
    const k = key + '@' + tile + '@' + dpr;
    let c = cache.get(k);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = Math.ceil(tile * dpr);
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      draw(g, tile);
      cache.set(k, c);
    }
    return c;
  }

  const drawDirt = (g, s) => {
    g.fillStyle = PAL.dirtA; g.fillRect(0, 0, s, s);
    // fast mønster (ingen Math.random – samme bilde hver gang)
    const dots = [[.2, .25, PAL.dirtB], [.7, .15, PAL.dirtC], [.45, .55, PAL.dirtB],
      [.15, .75, PAL.dirtC], [.8, .7, PAL.dirtB], [.55, .9, PAL.dirtC], [.9, .4, PAL.dirtC]];
    for (const [x, y, c] of dots) { g.fillStyle = c; g.fillRect(x * s, y * s, s * .14, s * .1); }
  };

  const drawRock = (g, s) => {
    const r = s * .44;
    const grad = g.createRadialGradient(s * .38, s * .35, s * .05, s / 2, s / 2, r);
    grad.addColorStop(0, PAL.rockLight); grad.addColorStop(.55, PAL.rock); grad.addColorStop(1, PAL.rockDark);
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(s / 2, s * .53, r, r * .92, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, s * .04);
    g.beginPath(); g.moveTo(s * .55, s * .3); g.lineTo(s * .62, s * .5); g.lineTo(s * .52, s * .66); g.stroke();
  };

  const drawGold = (g, s) => {
    const cx = s / 2; const cy = s * .52;
    g.fillStyle = PAL.goldDark;
    g.beginPath(); g.moveTo(cx, s * .1); g.lineTo(s * .9, cy); g.lineTo(cx, s * .92); g.lineTo(s * .1, cy); g.closePath(); g.fill();
    g.fillStyle = PAL.gold;
    g.beginPath(); g.moveTo(cx, s * .18); g.lineTo(s * .8, cy); g.lineTo(cx, s * .82); g.lineTo(s * .2, cy); g.closePath(); g.fill();
    g.fillStyle = PAL.goldLight;
    g.beginPath(); g.moveTo(cx, s * .18); g.lineTo(s * .5, cy); g.lineTo(s * .2, cy); g.closePath(); g.fill();
  };

  const drawClay = (g, s) => {
    // Blåleire: tett, blågrå, med lagdelte striper (skal ikke forveksles med murvegg)
    g.fillStyle = '#5f6f7c'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#71828f';
    for (let k = 0; k < 4; k++) g.fillRect(0, s * (0.08 + k * 0.25), s, s * 0.1);
    g.fillStyle = '#4a5864';
    g.fillRect(s * .15, s * .2, s * .25, s * .05); g.fillRect(s * .55, s * .45, s * .3, s * .05); g.fillRect(s * .2, s * .7, s * .3, s * .05);
  };
  const drawClayCrack = (g, s) => {
    g.strokeStyle = '#1c242b'; g.lineWidth = Math.max(1.2, s * .06); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(s * .5, s * .05); g.lineTo(s * .42, s * .35); g.lineTo(s * .6, s * .55); g.lineTo(s * .48, s * .95);
    g.moveTo(s * .42, s * .35); g.lineTo(s * .12, s * .45);
    g.moveTo(s * .6, s * .55); g.lineTo(s * .9, s * .62);
    g.stroke();
  };
  const drawSand = (g, s) => {
    // Grus: lys, kornete, løs
    g.fillStyle = '#c9a25c'; g.fillRect(0, 0, s, s);
    const dots = [[.1, .15, '#e0bd78'], [.4, .1, '#a8803f'], [.75, .2, '#e0bd78'], [.25, .45, '#a8803f'], [.6, .4, '#f0d08f'],
      [.85, .55, '#a8803f'], [.15, .8, '#e0bd78'], [.5, .7, '#a8803f'], [.75, .88, '#f0d08f'], [.35, .92, '#a8803f']];
    for (const [x, y, c] of dots) { g.fillStyle = c; g.beginPath(); g.arc(x * s, y * s, s * .06, 0, Math.PI * 2); g.fill(); }
  };
  const groundSprite = (t) => (t === T_CLAY ? sprite('clay', drawClay) : t === T_SAND ? sprite('sand', drawSand) : sprite('dirt', drawDirt));

  const drawDiamond = (g, s) => {
    // Briljantslipt diamant: krone (øvre trapes) + paviljong (spiss nedover)
    const cx = s / 2; const top = s * .2; const mid = s * .42; const bot = s * .9;
    const w = s * .4; const t = s * .2;
    g.fillStyle = '#1b6f8c';
    g.beginPath(); g.moveTo(cx - t, top); g.lineTo(cx + t, top); g.lineTo(cx + w, mid);
    g.lineTo(cx, bot); g.lineTo(cx - w, mid); g.closePath(); g.fill();
    g.fillStyle = '#5fd8f5';
    g.beginPath(); g.moveTo(cx - t + 1, top + 1); g.lineTo(cx + t - 1, top + 1); g.lineTo(cx + w - 1.5, mid);
    g.lineTo(cx, bot - 2); g.lineTo(cx - w + 1.5, mid); g.closePath(); g.fill();
    g.fillStyle = '#b8f3ff';  // fasetter
    g.beginPath(); g.moveTo(cx - t + 1, top + 1); g.lineTo(cx, mid); g.lineTo(cx - w + 1.5, mid); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx, mid); g.lineTo(cx + w - 1.5, mid); g.lineTo(cx, bot - 2); g.closePath(); g.fillStyle = '#2aa6cf'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = Math.max(1, s * .03);
    g.beginPath(); g.moveTo(cx - w + 1.5, mid); g.lineTo(cx + w - 1.5, mid); g.stroke();
  };

  const drawWall = (g, s) => {
    g.fillStyle = PAL.wallMortar; g.fillRect(0, 0, s, s);
    g.fillStyle = PAL.wall;
    const h = s / 2; const m = Math.max(1, s * .06);
    g.fillRect(m, m, s - 2 * m, h - 2 * m);
    g.fillRect(-s / 2 + m, h + m, s - 2 * m, h - 2 * m);
    g.fillRect(s / 2 + m, h + m, s - 2 * m, h - 2 * m);
    g.fillStyle = PAL.wallLight;
    g.fillRect(m, m, s - 2 * m, m);
  };

  const drawSteel = (g, s) => {
    g.fillStyle = PAL.steelDark; g.fillRect(0, 0, s, s);
    g.fillStyle = PAL.steel; g.fillRect(1, 1, s - 2, s - 2);
    g.fillStyle = PAL.steelLight; g.fillRect(1, 1, s - 2, Math.max(1, s * .08));
    g.fillStyle = PAL.steelDark;
    for (const [x, y] of [[.2, .2], [.8, .2], [.2, .8], [.8, .8]]) {
      g.beginPath(); g.arc(x * s, y * s, s * .06, 0, Math.PI * 2); g.fill();
    }
  };

  const drawExit = (open) => (g, s) => {
    g.fillStyle = PAL.steelDark; g.fillRect(0, 0, s, s);
    g.fillStyle = open ? '#2bd99a' : '#1b2a24';
    g.fillRect(s * .18, s * .12, s * .64, s * .88);
    if (!open) {
      g.fillStyle = PAL.steelLight;
      for (let i = 0; i < 3; i++) g.fillRect(s * (.26 + i * .2), s * .12, s * .07, s * .88);
    } else {
      g.fillStyle = '#d9fff0'; g.fillRect(s * .3, s * .25, s * .4, s * .75);
    }
  };

  // ---------- Animasjonstilstand (kun UI) ----------
  const anim = { act: A_NONE, dir: 0, t0: 0, face: 1, step: false, pocketT0: -1e9, chuteT0: -1e9,
    fromX: 0, fromY: 0, toX: 0, toY: 0, dug: false, dugType: 0 };
  let fx = [];   // partikler: jordsmuler, gullglimt, poeng-tekst (i rutenett-koordinater)

  /** Kalles av main etter hver tick, så animasjonen følger det motoren faktisk gjorde. */
  function onTick(state, now) {
    const act = state.act;
    // Myk bevegelse: husk hvor spilleren var før denne ticken
    anim.fromX = anim.toX; anim.fromY = anim.toY;
    anim.toX = state.px; anim.toY = state.py;
    if (Math.abs(anim.toX - anim.fromX) + Math.abs(anim.toY - anim.fromY) > 1) { anim.fromX = anim.toX; anim.fromY = anim.toY; }
    anim.dug = act === A_DIG && state.digType !== 0;
    anim.dugType = state.digType;
    if (state.actDir === DIR_LEFT) anim.face = -1;
    else if (state.actDir === DIR_RIGHT) anim.face = 1;
    if (state.events & EV_DODGE) {
      fx.push({ kind: 'text', t0: now, life: 900, x: state.px + 0.5, y: state.py - 0.2, text: 'Puh! +' + SCORE_DODGE, color: '#9fe870' });
    }
    if (act === A_NONE || act === A_BLOCKED) {
      if (anim.act === A_STRAIN) anim.act = A_NONE;
      return;
    }
    if (act === A_FALL && state.fallRows === 2) anim.chuteT0 = now; // fallskjerm ut etter 1 rute fritt fall
    if (act === A_HANG && anim.act === A_HANG) return;             // fortsett samme heng
    anim.act = act === A_GOLD ? A_WALK : act;
    anim.dir = state.actDir;
    anim.t0 = now;
    anim.step = !anim.step;
    const cx = state.px + 0.5;
    const cy = state.py + 0.5;
    if (act === A_DIG) {
      // jordsmuler spruter bakover fra der hakka traff
      const dx = DX[state.actDir]; const dy = DY[state.actDir];
      // Leire som bare sprakk: smulene kommer fra kanten av leirruta foran spilleren
      const clayHit = (state.events & EV_CLAY_HIT) !== 0;
      const reach = clayHit ? 0.6 : 0.35;
      const t = clayHit ? T_CLAY : state.digType;
      const cA = t === T_CLAY ? '#71828f' : t === T_SAND ? '#e0bd78' : '#7d5030';
      const cB = t === T_CLAY ? '#4a5864' : t === T_SAND ? '#a8803f' : '#5a361c';
      for (let k = 0; k < 7; k++) {
        const spread = (k - 3) * 0.35;
        fx.push({ kind: 'crumb', t0: now, life: 380 + k * 25,
          x: cx + dx * reach, y: cy + dy * reach + 0.1,
          vx: -dx * (1.2 + (k % 3) * 0.5) + (dy ? spread : spread * 0.4),
          vy: -2.2 - (k % 4) * 0.5 - dy * 0.8,
          c: k % 2 ? cA : cB, r: 0.05 + (k % 3) * 0.025 });
      }
    }
    if (act === A_GOLD) {
      const dia = (state.events & EV_DIAMOND) !== 0;
      anim.pocketT0 = now;
      fx.push({ kind: 'nugget', t0: now, life: POCKET_MS, x: cx, y: cy, dia });
      fx.push({ kind: 'text', t0: now, life: dia ? 1100 : 800, x: cx, y: state.py - 0.1,
        text: '+' + (dia ? SCORE_DIAMOND : SCORE_GOLD), color: dia ? '#8ee9ff' : '#f5c542' });
      const n = dia ? 10 : 6;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        const v = dia ? 2.3 : 1.6;
        fx.push({ kind: 'spark', t0: now + 160, life: dia ? 520 : 360, x: cx, y: cy - 0.1,
          vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, c: dia ? '#d8fbff' : '#fff1b0' });
      }
    }
  }

  function playerPose(state, now) {
    const dur = DUR[anim.act] || 1;
    let p = (now - anim.t0) / dur;
    let act = anim.act;
    if (p >= 1) {
      // ferdig: hold dytte-positur mens man fortsatt presser, ellers hvile
      if (act !== A_STRAIN) act = A_NONE;
      p = 1;
    }
    // Tilstander som varer over flere ticks styres av motoren, ikke av klokka
    if (state.playerFalling) act = A_FALL;
    else if (state.hang > 0 && act !== A_JUMP) act = A_HANG;
    let chute = 0;
    if (state.playerFalling && state.fallRows >= 2) chute = Math.min(1, (now - anim.chuteT0) / CHUTE_MS);
    const pk = (now - anim.pocketT0) / POCKET_MS;
    return { face: anim.face, act, dir: anim.dir, p, t: now, stepSide: anim.step,
      pocketP: pk >= 0 && pk <= 1 ? pk : -1, golds: state.gold, climb: state.climbing, chute };
  }

  function drawFx(ox, oy, now, state) {
    const keep = [];
    for (const f of fx) {
      const k = (now - f.t0) / f.life;
      if (k < 0) { keep.push(f); continue; }
      if (k >= 1) continue;
      keep.push(f);
      const sec = (now - f.t0) / 1000;
      if (f.kind === 'crumb') {
        const x = f.x + f.vx * sec; const y = f.y + f.vy * sec + 9 * sec * sec;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = f.c;
        ctx.fillRect(ox + x * tile, oy + y * tile, f.r * tile * 2, f.r * tile * 2);
      } else if (f.kind === 'spark') {
        const x = f.x + f.vx * sec; const y = f.y + f.vy * sec;
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = f.c || '#fff1b0';
        const r = tile * 0.06 * (1 - k) + 1;
        ctx.fillRect(ox + x * tile - r, oy + y * tile - r / 3, r * 2, r * 0.66);
        ctx.fillRect(ox + x * tile - r / 3, oy + y * tile - r, r * 0.66, r * 2);
      } else if (f.kind === 'nugget') {
        // gullklumpen hopper opp og ned i lomma (lomma sitter ca. 60 % ned på figuren)
        const e = k * k * (3 - 2 * k);
        const tx = state.px + 0.5; const ty = state.py + 0.6;
        const x = f.x + (tx - f.x) * e;
        const y = f.y - 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.1)) + (ty - f.y) * e;
        const r = tile * (0.2 - 0.12 * e);
        ctx.globalAlpha = 1;
        ctx.fillStyle = f.dia ? '#1b6f8c' : '#b07d12';
        ctx.beginPath(); ctx.moveTo(ox + x * tile, oy + y * tile - r); ctx.lineTo(ox + x * tile + r, oy + y * tile);
        ctx.lineTo(ox + x * tile, oy + y * tile + r); ctx.lineTo(ox + x * tile - r, oy + y * tile); ctx.closePath(); ctx.fill();
        ctx.fillStyle = f.dia ? '#8ee9ff' : '#f5c542';
        ctx.beginPath(); ctx.arc(ox + x * tile, oy + y * tile, r * 0.55, 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 'text') {
        ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
        ctx.font = `700 ${Math.max(11, tile * 0.42) | 0}px Silkscreen, ui-monospace, monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const x = ox + f.x * tile; const y = oy + (f.y - k * 0.9) * tile;
        ctx.fillStyle = '#3a2408'; ctx.fillText(f.text, x + 1, y + 1);
        ctx.fillStyle = f.color || '#f5c542'; ctx.fillText(f.text, x, y);
        ctx.textAlign = 'start';
      }
    }
    ctx.globalAlpha = 1;
    fx = keep.length > 200 ? keep.slice(-200) : keep;
  }

  // Stigen: fra spilleren og ned gjennom egen sjakt til første ikke-tomme celle
  function drawLadder(ox, oy, state) {
    const { cols, rows, type } = state.grid;
    let y1 = state.py;
    while (y1 + 1 < rows && type[(y1 + 1) * cols + state.px] === T_EMPTY) y1++;
    const x = ox + state.px * tile;
    const top = oy + state.py * tile + tile * 0.05;
    const bot = oy + (y1 + 1) * tile;
    const rail = Math.max(2, tile * 0.09);
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x + tile * 0.2, top, rail, bot - top);
    ctx.fillRect(x + tile * 0.8 - rail, top, rail, bot - top);
    ctx.fillStyle = '#a8763e';
    for (let y = bot - tile * 0.15; y > top; y -= tile * 0.28) {
      ctx.fillRect(x + tile * 0.2, y, tile * 0.6, Math.max(1.5, tile * 0.07));
    }
    ctx.fillStyle = 'rgba(255,220,160,.25)';
    ctx.fillRect(x + tile * 0.2, top, Math.max(1, rail * 0.4), bot - top);
  }

  function resetFx(state) {
    fx = []; anim.act = A_NONE; anim.pocketT0 = -1e9; anim.chuteT0 = -1e9; anim.dug = false;
    if (state) { anim.fromX = anim.toX = state.px; anim.fromY = anim.toY = state.py; }
  }

  // ---------- Tegning per frame ----------
  function draw(state, opts) {
    const grid = state.grid;
    const { cols, rows, type, flags, aux } = grid;
    const W = cols * tile;
    const H = rows * tile;

    // Kamera: følg spilleren når brettet er større enn visningen, ellers sentrer.
    // Interpolert posisjon mellom forrige og nåværende tick (alpha 0..1) gir myk bevegelse
    const k = opts.alpha;
    const pxF = anim.fromX + (anim.toX - anim.fromX) * k;
    const pyF = anim.fromY + (anim.toY - anim.fromY) * k;
    const targetX = W <= viewW ? (W - viewW) / 2 : clamp(pxF * tile + tile / 2 - viewW / 2, 0, W - viewW);
    const targetY = H <= viewH ? (H - viewH) / 2 : clamp(pyF * tile + tile / 2 - viewH / 2, 0, H - viewH);
    camX += (targetX - camX) * (opts.snapCamera ? 1 : 0.25);
    camY += (targetY - camY) * (opts.snapCamera ? 1 : 0.25);
    const ox = Math.round(-camX);
    const oy = Math.round(-camY);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b0705';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.fillStyle = PAL.empty;
    ctx.fillRect(ox, oy, W, H);

    const x0 = Math.max(0, Math.floor(-ox / tile));
    const y0 = Math.max(0, Math.floor(-oy / tile));
    const x1 = Math.min(cols - 1, Math.ceil((viewW - ox) / tile));
    const y1 = Math.min(rows - 1, Math.ceil((viewH - oy) / tile));
    const exitOpen = isExitOpen(state);
    const blink = (opts.frame >> 4) & 1;
    const sz = tile;

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * cols + x;
        const t = type[i];
        let px = ox + x * tile;
        let py = oy + y * tile;
        // Stein/gull som flyttet seg denne ticken glir inn fra ruta den kom fra
        if ((t === T_ROCK || t === T_GOLD || t === T_DIAMOND || t === T_SAND) && (flags[i] & F_MOVED) && aux[i]) {
          px -= DX[aux[i]] * (1 - k) * tile;
          py -= DY[aux[i]] * (1 - k) * tile;
        }
        let spr = null;
        switch (t) {
          case T_EMPTY: break;
          case T_DIRT: spr = sprite('dirt', drawDirt); break;
          case T_SAND: spr = sprite('sand', drawSand); break;
          case T_CLAY:
            ctx.drawImage(sprite('clay', drawClay), px, py, sz, sz);
            if (aux[i] > 0) spr = sprite('crack', drawClayCrack); // sprukket etter første hakk
            break;
          case T_ROCK: spr = sprite('rock', drawRock); break;
          case T_GOLD: spr = sprite('gold', drawGold); break;
          case T_DIAMOND: spr = sprite('diamond', drawDiamond); break;
          case T_WALL: spr = sprite('wall', drawWall); break;
          case T_STEEL: spr = sprite('steel', drawSteel); break;
          case T_EXIT: spr = exitOpen ? sprite('exitO', drawExit(true)) : sprite('exitC', drawExit(false)); break;
          case T_PLAYER: break; // tegnes i eget lag under, så hakka kan nå utenfor cellen
          case T_EXPLODE: drawExplosion(px, py, aux[i]); break;
          default: break;
        }
        if (spr) ctx.drawImage(spr, px, py, sz, sz);
        if (t === T_DIAMOND) {
          // glimt som vandrer, forskjøvet per diamant så de ikke blinker i takt
          const ph = ((opts.now / 900) + (x * 7 + y * 13) * 0.137) % 1;
          if (ph < 0.35) {
            const a = Math.sin((ph / 0.35) * Math.PI);
            const r = tile * 0.16 * a;
            const gx = px + tile * 0.62; const gy = py + tile * 0.3;
            ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
            ctx.fillRect(gx - r, gy - r * 0.12, r * 2, r * 0.24);
            ctx.fillRect(gx - r * 0.12, gy - r, r * 0.24, r * 2);
          }
        }
        if (t === T_EXIT && exitOpen && blink) {
          ctx.fillStyle = 'rgba(200,255,230,.35)'; ctx.fillRect(px, py, sz, sz);
        }

        // Visuell skillelinje: fallende stein/gull får fartsstriper og rød ring.
        if ((t === T_ROCK || t === T_GOLD || t === T_DIAMOND) && (flags[i] & F_FALLING)) {
          ctx.strokeStyle = PAL.fall;
          ctx.lineWidth = Math.max(1.5, tile * .07);
          ctx.beginPath(); ctx.arc(px + tile / 2, py + tile * .53, tile * .46, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,90,54,.55)';
          for (const fx of [.3, .5, .7]) ctx.fillRect(px + tile * fx - 1, py - tile * .35, 2, tile * .3);
        }

        if (opts.debug) drawDebug(px, py, t, flags[i]);
      }
    }

    // Eget lag: spilleren og effekter over alle fliser
    const now = opts.now;
    if (state.playerAlive && !state.exited && type[state.py * cols + state.px] === T_PLAYER) {
      // Jorda han graver seg inn i smuldrer bort mens han beveger seg inn
      if (anim.dug && k < 1) {
        ctx.globalAlpha = 1 - k;
        ctx.drawImage(groundSprite(anim.dugType), ox + anim.toX * tile, oy + anim.toY * tile, tile, tile);
        ctx.globalAlpha = 1;
      }
      if (state.climbing) drawLadder(ox, oy, state);
      drawMiner(ctx, ox + pxF * tile, oy + pyF * tile, tile, playerPose(state, now));
    }
    drawFx(ox, oy, now, state);
  }

  function drawExplosion(px, py, left) {
    const k = left / EXPLODE_TICKS; // 1 → 0
    const c = px + tile / 2; const m = py + tile / 2;
    ctx.fillStyle = `rgba(255,${120 + 100 * (1 - k) | 0},40,${0.4 + 0.6 * k})`;
    ctx.beginPath(); ctx.arc(c, m, tile * (0.25 + 0.3 * (1 - k)), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,240,180,${k})`;
    ctx.beginPath(); ctx.arc(c, m, tile * 0.18 * k + 1, 0, Math.PI * 2); ctx.fill();
  }

  function drawDebug(px, py, t, f) {
    if (t === T_EMPTY || t === T_DIRT || t === T_STEEL) return;
    ctx.font = `bold ${Math.max(9, tile * .32) | 0}px ui-monospace, monospace`;
    ctx.textBaseline = 'top';
    let s = '';
    if (f & F_FALLING) s += 'F';
    if (f & F_MOVED) s += 'M';
    if (!s) return;
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(px, py, tile * .5, tile * .36);
    ctx.fillStyle = '#7cf'; ctx.fillText(s, px + 2, py + 1);
  }

  /** Etter pause: ikke spill av siste bevegelse på nytt */
  function settle() { anim.fromX = anim.toX; anim.fromY = anim.toY; }

  return { resize, draw, onTick, resetFx, settle, setZoom, get zoom() { return zoom; }, get tile() { return tile; } };
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
