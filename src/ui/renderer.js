// Gold Digger – Canvas-renderer
// Leser KUN spilltilstanden; endrer den aldri. Kan byttes ut (WebGL, Amiga-blitter)
// uten at motoren merker det.

import {
  T_EMPTY, T_DIRT, T_ROCK, T_GOLD, T_WALL, T_STEEL, T_PLAYER, T_EXIT, T_EXPLODE,
  F_FALLING, F_MOVED, EXPLODE_TICKS,
} from '../engine/constants.js';
import { isExitOpen } from '../engine/game.js';

const MIN_TILE = 22; // CSS-piksler – under dette scroller kameraet i stedet for å krympe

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

  function resize(cols, rows) {
    const r = canvas.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    viewW = Math.max(1, Math.floor(r.width));
    viewH = Math.max(1, Math.floor(r.height));
    const fit = Math.floor(Math.min(viewW / cols, viewH / rows));
    // Får ikke hele brettet plass (typisk mobil på høykant)? Fyll høyden og scroll sideveis.
    tile = fit >= MIN_TILE ? fit : Math.max(MIN_TILE, Math.floor(viewH / rows));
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

  const drawPlayer = (face) => (g, s) => {
    // kropp
    g.fillStyle = '#2f6fd6'; g.fillRect(s * .3, s * .48, s * .4, s * .32);
    // bein
    g.fillStyle = '#1c2f55'; g.fillRect(s * .32, s * .8, s * .13, s * .18); g.fillRect(s * .55, s * .8, s * .13, s * .18);
    // hode
    g.fillStyle = '#f2c9a0'; g.fillRect(s * .32, s * .22, s * .36, s * .27);
    // hjelm
    g.fillStyle = '#ffcc00'; g.fillRect(s * .26, s * .12, s * .48, s * .14);
    g.fillStyle = '#fff6c0';
    const lx = face < 0 ? s * .22 : s * .66;
    g.fillRect(lx, s * .14, s * .12, s * .09);
    // øye
    g.fillStyle = '#1a1a1a';
    g.fillRect(face < 0 ? s * .37 : s * .55, s * .3, s * .07, s * .07);
    // hakke
    g.strokeStyle = '#c0c0c0'; g.lineWidth = Math.max(1.5, s * .07);
    const hx = face < 0 ? s * .2 : s * .8;
    g.beginPath(); g.moveTo(hx, s * .5); g.lineTo(hx, s * .85); g.stroke();
  };

  // ---------- Tegning per frame ----------
  function draw(state, opts) {
    const grid = state.grid;
    const { cols, rows, type, flags, aux } = grid;
    const W = cols * tile;
    const H = rows * tile;

    // Kamera: følg spilleren når brettet er større enn visningen, ellers sentrer.
    const targetX = W <= viewW ? (W - viewW) / 2 : clamp(state.px * tile + tile / 2 - viewW / 2, 0, W - viewW);
    const targetY = H <= viewH ? (H - viewH) / 2 : clamp(state.py * tile + tile / 2 - viewH / 2, 0, H - viewH);
    camX += (targetX - camX) * (opts.snapCamera ? 1 : 0.2);
    camY += (targetY - camY) * (opts.snapCamera ? 1 : 0.2);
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
        const px = ox + x * tile;
        const py = oy + y * tile;
        let spr = null;
        switch (t) {
          case T_EMPTY: break;
          case T_DIRT: spr = sprite('dirt', drawDirt); break;
          case T_ROCK: spr = sprite('rock', drawRock); break;
          case T_GOLD: spr = sprite('gold', drawGold); break;
          case T_WALL: spr = sprite('wall', drawWall); break;
          case T_STEEL: spr = sprite('steel', drawSteel); break;
          case T_EXIT: spr = exitOpen ? sprite('exitO', drawExit(true)) : sprite('exitC', drawExit(false)); break;
          case T_PLAYER: spr = sprite(opts.face < 0 ? 'plL' : 'plR', drawPlayer(opts.face)); break;
          case T_EXPLODE: drawExplosion(px, py, aux[i]); break;
          default: break;
        }
        if (spr) ctx.drawImage(spr, px, py, sz, sz);
        if (t === T_EXIT && exitOpen && blink) {
          ctx.fillStyle = 'rgba(200,255,230,.35)'; ctx.fillRect(px, py, sz, sz);
        }

        // Visuell skillelinje: fallende stein/gull får fartsstriper og rød ring.
        if ((t === T_ROCK || t === T_GOLD) && (flags[i] & F_FALLING)) {
          ctx.strokeStyle = PAL.fall;
          ctx.lineWidth = Math.max(1.5, tile * .07);
          ctx.beginPath(); ctx.arc(px + tile / 2, py + tile * .53, tile * .46, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,90,54,.55)';
          for (const fx of [.3, .5, .7]) ctx.fillRect(px + tile * fx - 1, py - tile * .35, 2, tile * .3);
        }

        if (opts.debug) drawDebug(px, py, t, flags[i]);
      }
    }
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

  return { resize, draw, get tile() { return tile; } };
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
