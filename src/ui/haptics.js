// Gold Digger – vibrasjon (Android; iPhone-nettlesere støtter ikke navigator.vibrate)
// Kan skrus av i (i)-dialogen. Valget huskes i nettleseren.

import { S_DYING, S_LEVEL_DONE } from '../engine/constants.js';
import { EV_GOLD, EV_DIAMOND, EV_DODGE, EV_EXPLODE } from '../engine/physics.js';

export function createHaptics() {
  let enabled = true;
  try { enabled = localStorage.getItem('gd-vib') !== '0'; } catch (_) { /* ignorer */ }
  const supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  let prevState = 0;
  let prevAttempt = -1;

  function buzz(pattern) {
    if (!enabled || !supported) return;
    try { navigator.vibrate(pattern); } catch (_) { /* ignorer */ }
  }

  return {
    buzz,
    /** Kort klikk når styrekorset trykkes */
    tap() { buzz(8); },
    onTick(s) {
      if (s.attempt !== prevAttempt) { prevAttempt = s.attempt; prevState = s.state; return; }
      const ev = s.events;
      if (ev & EV_EXPLODE) buzz(160);
      else if (ev & EV_DIAMOND) buzz([25, 40, 25, 40, 40]);
      else if (ev & EV_GOLD) buzz(15);
      else if (ev & EV_DODGE) buzz([10, 30, 10]);
      if (s.state !== prevState && s.state === S_LEVEL_DONE) buzz([40, 60, 40, 60, 80]);
      if (s.state !== prevState && s.state === S_DYING && !(ev & EV_EXPLODE)) buzz(120);
      prevState = s.state;
    },
    setEnabled(v) {
      enabled = v;
      try { localStorage.setItem('gd-vib', v ? '1' : '0'); } catch (_) { /* ignorer */ }
      if (v) buzz(30);
    },
    get enabled() { return enabled; },
    get supported() { return supported; },
  };
}
