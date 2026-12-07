// Gold Digger – lydeffekter
// Alt syntetiseres med Web Audio (oscillatorer + støy). Ingen lydfiler, virker offline.
// Lyden styres av det motoren melder hver tick (events-bitmaske og act), så den
// kan gjenbrukes 1:1 på Amiga (Paula-samples trigget av de samme hendelsene).

import { A_JUMP, A_STRAIN, S_DYING, S_LEVEL_DONE, S_GAME_OVER } from '../engine/constants.js';
import { EV_DIG, EV_GOLD, EV_PUSH, EV_LAND, EV_EXPLODE, EV_DIAMOND, EV_DODGE, EV_CLAY_HIT, EV_SAND } from '../engine/physics.js';
import { T_SAND } from '../engine/constants.js';

export function createSound() {
  let ctx = null;
  let master = null;
  let noise = null;
  let muted = false;
  try { muted = localStorage.getItem('gd-mute') === '1'; } catch (_) { /* ignorer */ }

  // Prev-verdier for å oppdage overganger
  let prev = { gold: 0, open: false, falling: false, fallRows: 0, state: 0, attempt: -1, sec: 999 };

  /** Må kalles fra et trykk/tastetrykk – nettlesere krever det før lyd kan spilles */
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
        // 1 s hvit støy, gjenbrukes av alle støyeffekter
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0);
        let r = 1;
        for (let i = 0; i < d.length; i++) { r = (r * 16807) % 2147483647; d[i] = (r / 2147483647) * 2 - 1; }
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (_) { ctx = null; }
  }

  const ready = () => ctx && !muted && ctx.state === 'running';

  // ---------- byggeklosser ----------
  function tone(type, f0, f1, dur, vol, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function hiss(dur, vol, filterType, f0, f1, delay = 0, q = 1) {
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = filterType; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  // ---------- effekter ----------
  const fx = {
    clayHit() { tone('square', 320, 180, 0.06, 0.12); hiss(0.07, 0.25, 'bandpass', 1400, 700, 0, 2); },
    sandDig() { hiss(0.14, 0.28, 'highpass', 1800, 900, 0, 0.6); },
    sandFall() { hiss(0.2, 0.07, 'bandpass', 3000, 1500, 0, 0.5); },
    dig() { hiss(0.09, 0.35, 'bandpass', 900, 400, 0, 1.2); tone('square', 140, 90, 0.05, 0.06); },
    diamond() { [1568, 2093, 2637, 3136].forEach((f, k) => tone('sine', f, f, 0.22, 0.16, k * 0.06)); tone('triangle', 784, 784, 0.4, 0.12); },
    dodge() { hiss(0.18, 0.18, 'bandpass', 2400, 600, 0, 0.8); tone('triangle', 660, 990, 0.12, 0.12, 0.05); },
    gold() { tone('triangle', 880, 880, 0.09, 0.28); tone('triangle', 1320, 1320, 0.16, 0.25, 0.07); tone('sine', 2640, 2640, 0.12, 0.06, 0.07); },
    push() { hiss(0.16, 0.3, 'lowpass', 500, 200); tone('sine', 70, 55, 0.14, 0.25); },
    strain() { hiss(0.05, 0.08, 'lowpass', 300, 300); },
    land() { tone('sine', 120, 45, 0.18, 0.45); hiss(0.12, 0.25, 'lowpass', 700, 150); },
    explode() { hiss(0.7, 0.7, 'lowpass', 2500, 80); tone('sine', 90, 30, 0.6, 0.5); },
    jump() { tone('square', 260, 520, 0.09, 0.08); },
    chute() { hiss(0.28, 0.18, 'bandpass', 600, 1800, 0, 0.7); },
    softLand() { tone('sine', 160, 90, 0.08, 0.18); hiss(0.05, 0.1, 'lowpass', 600, 300); },
    exitOpen() { [523, 659, 784, 1047].forEach((f, k) => tone('triangle', f, f, 0.18, 0.22, k * 0.09)); },
    levelDone() { [392, 523, 659, 784, 1047, 1319].forEach((f, k) => tone('square', f, f, 0.14, 0.12, k * 0.08)); },
    die() { tone('sawtooth', 440, 70, 0.7, 0.18); },
    gameOver() { [392, 330, 262, 196].forEach((f, k) => tone('triangle', f, f * 0.98, 0.3, 0.22, k * 0.25)); },
    tickWarn() { tone('square', 1500, 1500, 0.04, 0.08); },
  };

  function play(name) { if (ready()) { try { fx[name](); } catch (_) { /* ignorer */ } } }

  /** Kalles etter hver tick med spilltilstanden */
  function onTick(s, secondsLeft) {
    if (s.attempt !== prev.attempt) {
      prev = { gold: s.gold, open: s.gold >= s.required, falling: false, fallRows: 0, state: s.state, attempt: s.attempt, sec: secondsLeft };
      return;
    }
    if (ready()) {
      const ev = s.events;
      if (ev & EV_EXPLODE) play('explode');
      else if (ev & EV_LAND) play('land');
      if (ev & EV_DIAMOND) play('diamond');
      else if (ev & EV_GOLD) play('gold');
      else if (ev & EV_DIG) play(s.digType === T_SAND ? 'sandDig' : 'dig');
      else if (ev & EV_CLAY_HIT) play('clayHit');
      if ((ev & EV_SAND) && !prev.sand) play('sandFall');
      if (ev & EV_DODGE) play('dodge');
      if (ev & EV_PUSH) play('push');
      else if (s.act === A_STRAIN) play('strain');
      if (s.act === A_JUMP && s.rise > 0) play('jump');
      if (s.playerFalling && s.fallRows === 2) play('chute');
      if (prev.falling && !s.playerFalling && s.playerAlive) play('softLand');
      const open = s.gold >= s.required;
      if (open && !prev.open) play('exitOpen');
      if (s.state !== prev.state) {
        if (s.state === S_DYING) play('die');
        else if (s.state === S_LEVEL_DONE) play('levelDone');
        else if (s.state === S_GAME_OVER) play('gameOver');
      }
      if (s.state === 0 && secondsLeft <= 10 && secondsLeft !== prev.sec && secondsLeft > 0) play('tickWarn');
    }
    prev.sand = (s.events & EV_SAND) !== 0;
    prev.gold = s.gold; prev.open = s.gold >= s.required; prev.falling = s.playerFalling;
    prev.fallRows = s.fallRows; prev.state = s.state; prev.sec = secondsLeft;
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('gd-mute', m ? '1' : '0'); } catch (_) { /* ignorer */ }
    if (!m) unlock();
    if (master) master.gain.value = m ? 0 : 0.55;
  }

  return { unlock, onTick, play, setMuted, get muted() { return muted; } };
}
