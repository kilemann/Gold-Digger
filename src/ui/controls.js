// Gold Digger – input (tastatur + touch-styrekors)
// Gir motoren én retning per tick via readDir().
//
// To mekanismer:
//  - "held": retningen som holdes nå (siste trykte tast vinner)
//  - "queued": et trykk som kom og gikk MELLOM to ticks. Uten denne ville raske
//    tap på mobil (kortere enn 143 ms) noen ganger bli borte.

import { DIR_NONE, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../engine/constants.js';

const KEYMAP = {
  ArrowUp: DIR_UP, KeyW: DIR_UP,
  ArrowDown: DIR_DOWN, KeyS: DIR_DOWN,
  ArrowLeft: DIR_LEFT, KeyA: DIR_LEFT,
  ArrowRight: DIR_RIGHT, KeyD: DIR_RIGHT,
};

export function createControls({ pad, onAction }) {
  const keyStack = [];     // retninger fra tastatur, sist trykt øverst
  let padDir = DIR_NONE;
  let queued = DIR_NONE;
  let lastFace = 1;

  function press(dir) {
    queued = dir;
    if (dir === DIR_LEFT) lastFace = -1;
    if (dir === DIR_RIGHT) lastFace = 1;
    onAction('any');
  }

  // ---------- Tastatur ----------
  window.addEventListener('keydown', (e) => {
    const d = KEYMAP[e.code];
    if (d) {
      e.preventDefault();
      if (e.repeat) return;
      const k = keyStack.indexOf(d);
      if (k >= 0) keyStack.splice(k, 1);
      keyStack.push(d);
      press(d);
      return;
    }
    if (e.code === 'Space' || e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); onAction('pause'); }
    else if (e.code === 'KeyR' || e.code === 'KeyG') onAction('restart');
    else if (e.code === 'KeyF') onAction('debug');
    else if (e.code === 'KeyM') onAction('mute');
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') onAction('zoomIn');
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') onAction('zoomOut');
    else if (e.code === 'Enter') onAction('any');
  });
  window.addEventListener('keyup', (e) => {
    const d = KEYMAP[e.code];
    if (!d) return;
    const k = keyStack.indexOf(d);
    if (k >= 0) keyStack.splice(k, 1);
  });
  window.addEventListener('blur', () => { keyStack.length = 0; padDir = DIR_NONE; setPadVisual(DIR_NONE); });

  // ---------- Touch-styrekors ----------
  // Ett element med fire soner. Fingeren kan gli fra én retning til en annen uten å løftes.
  let activePointer = null;

  function dirFromPoint(ev) {
    const r = pad.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width / 2);
    const dy = ev.clientY - (r.top + r.height / 2);
    const dead = r.width * 0.12;
    if (Math.abs(dx) < dead && Math.abs(dy) < dead) return DIR_NONE;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? DIR_LEFT : DIR_RIGHT;
    return dy < 0 ? DIR_UP : DIR_DOWN;
  }

  function setPadVisual(d) {
    pad.dataset.dir = ['', 'up', 'down', 'left', 'right'][d];
  }

  function padUpdate(ev) {
    const d = dirFromPoint(ev);
    if (d !== padDir) {
      padDir = d;
      setPadVisual(d);
      if (d !== DIR_NONE) {
        press(d);
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_) { /* ignorer */ } }
      }
    }
  }

  pad.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    activePointer = ev.pointerId;
    try { pad.setPointerCapture(ev.pointerId); } catch (_) { /* ignorer */ }
    padUpdate(ev);
  });
  pad.addEventListener('pointermove', (ev) => { if (ev.pointerId === activePointer) padUpdate(ev); });
  const end = (ev) => {
    if (ev.pointerId !== activePointer) return;
    activePointer = null;
    padDir = DIR_NONE;
    setPadVisual(DIR_NONE);
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** Kalles én gang per tick. */
    readDir() {
      const held = padDir !== DIR_NONE ? padDir : (keyStack.length ? keyStack[keyStack.length - 1] : DIR_NONE);
      const d = held !== DIR_NONE ? held : queued;
      queued = DIR_NONE;
      return d;
    },
    clear() { queued = DIR_NONE; },
    get face() { return lastFace; },
  };
}
