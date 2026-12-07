// Gold Digger – liming mellom motor og nettleser.
// Fast tick-rate med akkumulator: fysikken går 7 ticks/s uansett om skjermen er 60 eller 120 Hz.

import {
  VERSION, TICK_RATE, S_PLAYING, S_DYING, S_LEVEL_DONE, S_GAME_OVER, S_WON,
} from './engine/constants.js';
import { createGame, tick, restartGame, loadLevel, isExitOpen, secondsLeft, giveUp } from './engine/game.js';
import { COLS, ROWS } from './engine/levels.js';
import { createRenderer, ZOOM_DEFAULT } from './ui/renderer.js';
import { createControls } from './ui/controls.js';
import { createSound } from './ui/sound.js';
import { createHaptics } from './ui/haptics.js';
import { createRecorder, makeReport, parseReport, decodeInputs, LETTERS } from './engine/replay.js';

const $ = (id) => document.getElementById(id);
const TICK_MS = 1000 / TICK_RATE;
const MAX_STEPS = 5; // hindrer "dødsspiral" etter at fanen har vært i bakgrunnen

const game = createGame();
const renderer = createRenderer($('board'));
let paused = true;          // starter med brett-intro
let debug = false;
let acc = 0;
let last = performance.now();
let frame = 0;
let snap = true;
let shownState = -1;
let shownLevel = -1;
// Statistikk-skjerm etter død / fullført brett: venter på trykk før neste tick
let statsAck = false;      // spilleren har trykket «fortsett»
let statsShownAt = 0;      // tidspunkt (ms) – trykk de første 700 ms ignoreres
const STATS_GUARD_MS = 700;

const haptics = createHaptics();
const controls = createControls({ pad: $('pad'), onAction, haptics });
const sound = createSound();
const recorder = createRecorder();
let replay = null; // { list, i, attempt } under avspilling av en feilrapport

// Lyd kan bare startes etter et trykk/tastetrykk (nettleserregel)
window.addEventListener('pointerdown', () => sound.unlock(), { capture: true });
window.addEventListener('keydown', () => sound.unlock(), { capture: true });

function onAction(a) {
  if (a === 'pause') { setPaused(!paused); return; }
  if (a === 'restart') {
    // Gi opp brettet (koster ett liv) – nyttig hvis man har gravd seg inn i en blindvei.
    if (game.state === S_PLAYING && !replay) {
      if (paused) setPaused(false);
      recorder.giveUp(game);
      giveUp(game);
    }
    return;
  }
  if (a === 'mute') { $('btnMute').click(); return; }
  if (a === 'zoomIn') { setZoom(renderer.zoom - 1); return; }
  if (a === 'zoomOut') { setZoom(renderer.zoom + 1); return; }
  if (a === 'debug') { debug = !debug; $('btnDebug').setAttribute('aria-pressed', String(debug)); return; }
  if (a === 'any') {
    if (game.state === S_GAME_OVER || game.state === S_WON) {
      if (performance.now() - statsShownAt < STATS_GUARD_MS) return;
      restartGame(game); resetView(); return;
    }
    if (game.state === S_DYING || game.state === S_LEVEL_DONE) {
      // Statistikk-skjermen: vent litt så et tastetrykk fra spillet ikke hopper over den
      if (!paused || performance.now() - statsShownAt < STATS_GUARD_MS || $('info').open) return;
      statsAck = true;
      setPaused(false);
      return;
    }
    if (paused && !$('info').open) setPaused(false);
  }
}

function setPaused(p) {
  paused = p;
  $('overlay').hidden = !p;
  if (p && game.state === S_PLAYING) setOverlay('Pause', 'Trykk en retning eller mellomrom for å fortsette.');
  if (!p) { controls.clear(); renderer.settle(); last = performance.now(); acc = 0; }
  $('btnPause').textContent = p ? 'Fortsett' : 'Pause';
}

function setOverlay(title, text, rows = null, hint = '') {
  $('ovTitle').textContent = title;
  $('ovText').textContent = text;
  $('ovText').hidden = !text;
  const box = $('ovStats');
  box.textContent = '';
  if (rows) {
    for (const [k, v] of rows) {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      box.append(dt, dd);
    }
  }
  box.hidden = !rows;
  $('ovHint').textContent = hint;
  $('ovHint').hidden = !hint;
  $('overlay').hidden = false;
}

/** Kort melding øverst på brettet som forsvinner av seg selv */
let toastTimer = 0;
function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 1800);
}

function levelRows() {
  return [
    ['Gull', `${game.gold} av ${game.goldTotal} (krav ${game.required})`],
    ['Diamanter', `${game.diamonds} av ${game.diamondTotal}`],
    ['Unnslapp', String(game.dodges)],
  ];
}

/** Vises når pausen etter død / fullført brett er over. Spillet står til man trykker. */
function showStats() {
  const tapHint = matchMedia('(pointer: coarse)').matches ? 'Trykk for å fortsette' : 'Trykk en tast eller klikk for å fortsette';
  if (game.state === S_LEVEL_DONE) {
    const last = game.levelIndex + 1 >= game.levels.length;
    setOverlay('Brett fullført!', '', [
      ...levelRows(),
      ['Tidsbonus', `+${game.lastBonus}`],
      ['Poeng', String(game.score)],
    ], last ? tapHint : `${tapHint} til brett ${game.levelIndex + 2}`);
  } else {
    const lost = game.score - game.levelStartScore;
    setOverlay(game.deathReason, '', [
      ...levelRows(),
      ['Liv igjen', String(game.lives - 1)],
      ['Poeng', String(game.levelStartScore)],
      ...(lost > 0 ? [['Tapt fra forsøket', `−${lost}`]] : []),
    ], `${tapHint} – brettet starter på nytt`);
  }
  statsShownAt = performance.now();
  paused = true;
  $('btnPause').textContent = 'Fortsett';
}

function showIntro() {
  const lv = game.levels[game.levelIndex];
  paused = true;
  setOverlay(lv.name, `${lv.hint} Samle ${lv.required} gull på ${lv.time} sekunder. Trykk en retning for å starte.`);
  $('btnPause').textContent = 'Start';
}

// Etter manuell restart/brettbytte: synk det UI-et har vist, så vi ikke viser intro to ganger.
function resetView() {
  renderer.resetFx(game);
  shownState = game.state;
  shownLevel = game.levelIndex;
  snap = true;
  showIntro();
}

// ---------- HUD ----------
function hud() {
  $('hLevel').textContent = `${game.levelIndex + 1}/${game.levels.length}`;
  $('hGold').textContent = `${game.gold}/${game.required}`;
  $('hGold').parentElement.classList.toggle('done', isExitOpen(game));
  const t = secondsLeft(game);
  $('hTime').textContent = String(t);
  $('hTime').parentElement.classList.toggle('low', t <= 20 && game.state === S_PLAYING);
  $('hLives').textContent = '♥'.repeat(Math.max(0, game.lives)) || '–';
  $('hScore').textContent = String(game.score).padStart(5, '0');
  $('hDia').textContent = `${game.diamonds}/${game.diamondTotal}`;
  $('hDia').parentElement.classList.toggle('done', game.diamondTotal > 0 && game.diamonds === game.diamondTotal);
}

function onStateChange() {
  if (game.state === shownState && game.levelIndex === shownLevel) return;
  const levelChanged = game.levelIndex !== shownLevel;
  shownState = game.state;
  shownLevel = game.levelIndex;
  switch (game.state) {
    case S_DYING:
      // Ikke dekk til brettet – la eksplosjonen synes. Statistikk kommer når pausen er over.
      toast(game.deathReason);
      break;
    case S_LEVEL_DONE:
      toast('Brett fullført!');
      break;
    case S_GAME_OVER:
      setOverlay('Game over', '', [['Poeng', String(game.score)], ['Brett nådd', `${game.levelIndex + 1} av ${game.levels.length}`]],
        'Trykk for å spille igjen');
      statsShownAt = performance.now();
      break;
    case S_WON:
      setOverlay('Alle brett klart!', '', [['Sluttpoeng', String(game.score)], ['Liv igjen', String(game.lives)]],
        'Trykk for å spille igjen');
      statsShownAt = performance.now();
      break;
    case S_PLAYING: // nytt forsøk eller nytt brett
      renderer.resetFx(game);
      snap = true;
      statsAck = false;
      if (levelChanged) showIntro();
      else { $('overlay').hidden = true; controls.clear(); } // nytt forsøk: rett i gang
      break;
    default:
      break;
  }
}

// ---------- Avspilling av feilrapport ----------
function startReplay(code) {
  const rep = parseReport(code);
  const a = rep.a[rep.a.length - 1];
  if (!a) throw new Error('Koden inneholder ingen forsøk');
  if (a.l >= game.levels.length) throw new Error('Ukjent brett i koden');
  loadLevel(game, a.l);
  game.lives = 99;
  replay = { list: decodeInputs(a.t), i: 0, attempt: game.attempt };
  resetView();
  $('replayBadge').hidden = false;
  setPaused(false);
  return rep.v !== VERSION ? `Opptaket er fra v${rep.v}, du kjører v${VERSION} – kan avvike.` : '';
}

function endReplay() {
  replay = null;
  $('replayBadge').hidden = true;
  restartGame(game);
  resetView();
  setOverlay('Avspilling ferdig', 'Trykk en retning for å spille selv.');
}

// ---------- Hovedløkke ----------
function loop(now) {
  let dt = now - last;
  last = now;
  if (!paused) {
    acc += Math.min(dt, TICK_MS * MAX_STEPS);
    let steps = 0;
    while (acc >= TICK_MS && steps < MAX_STEPS) {
      // Pausen etter død / fullført brett er over: vis statistikk og vent på trykk.
      // (Ved siste liv går vi rett til «Game over», og avspilling venter aldri.)
      const waiting = (game.state === S_DYING || game.state === S_LEVEL_DONE) && game.stateTicks <= 1
        && !statsAck && !replay && !(game.state === S_DYING && game.lives <= 1);
      if (waiting) { showStats(); acc = 0; break; }
      let dir;
      if (replay) {
        while (replay.list[replay.i] === 'G') { giveUp(game); replay.i++; }
        dir = replay.i < replay.list.length ? LETTERS.indexOf(replay.list[replay.i++]) : 0;
        controls.readDir(); // tøm input fra brukeren
      } else {
        dir = controls.readDir();
        recorder.tick(game, dir);
      }
      tick(game, dir);
      renderer.onTick(game, now);
      sound.onTick(game, secondsLeft(game));
      haptics.onTick(game);
      if (!replay && (game.state === S_DYING || game.state === S_LEVEL_DONE)) recorder.note(game, game.state === S_DYING ? game.deathReason : 'Fullført');
      if (replay && (replay.i >= replay.list.length || game.attempt !== replay.attempt)) { endReplay(); break; }
      acc -= TICK_MS;
      steps++;
      onStateChange();
      if (paused) break;
    }
  }
  frame++;
  // alpha: hvor langt vi er kommet mot neste tick (0..1) – brukes til myk bevegelse
  const alpha = paused ? 1 : Math.min(1, acc / TICK_MS);
  renderer.draw(game, { debug, frame, now, alpha, snapCamera: snap });
  snap = false;
  hud();
  requestAnimationFrame(loop);
}

function fit() { renderer.resize(COLS, ROWS); snap = true; }

// ---------- Zoom (huskes i denne nettleseren) ----------
function setZoom(z) {
  const v = renderer.setZoom(z);
  snap = true;
  $('zoomIn').disabled = v === 0;
  $('zoomOut').disabled = v === 3;
  try { localStorage.setItem('gd-zoom', String(v)); } catch (_) { /* ikke tilgjengelig */ }
}
let savedZoom = ZOOM_DEFAULT;
try { const z = parseInt(localStorage.getItem('gd-zoom'), 10); if (z >= 0 && z <= 3) savedZoom = z; } catch (_) { /* ignorer */ }
$('zoomIn').addEventListener('click', (e) => { e.stopPropagation(); onAction('zoomIn'); });
$('zoomOut').addEventListener('click', (e) => { e.stopPropagation(); onAction('zoomOut'); });
$('stage').addEventListener('wheel', (e) => { e.preventDefault(); onAction(e.deltaY < 0 ? 'zoomIn' : 'zoomOut'); }, { passive: false });
new ResizeObserver(fit).observe($('stage'));
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused && game.state === S_PLAYING) setPaused(true); });

// ---------- Knapper ----------
$('btnPause').addEventListener('click', () => onAction(paused ? 'any' : 'pause'));
$('btnRestart').addEventListener('click', () => onAction('restart'));
$('btnDebug').addEventListener('click', () => onAction('debug'));
$('btnLevel').addEventListener('click', () => {
  loadLevel(game, (game.levelIndex + 1) % game.levels.length);
  resetView();
});
$('btnInfo').addEventListener('click', () => { if (!paused && game.state === S_PLAYING) setPaused(true); $('info').showModal(); });
$('infoClose').addEventListener('click', () => $('info').close());

// ---------- Feilrapport ----------
$('btnReport').addEventListener('click', () => {
  const code = makeReport(recorder, game, VERSION);
  $('reportCode').value = code;
  $('reportBox').hidden = false;
  $('reportMsg').textContent = `${code.length} tegn. Kopier eller del koden og lim den inn i chatten.`;
});
$('btnCopy').addEventListener('click', async () => {
  const code = $('reportCode').value;
  try { await navigator.clipboard.writeText(code); $('reportMsg').textContent = 'Kopiert!'; }
  catch (_) { $('reportCode').select(); $('reportMsg').textContent = 'Merket – trykk og hold for å kopiere.'; }
});
$('btnShare').addEventListener('click', async () => {
  const code = $('reportCode').value;
  try { await navigator.share({ title: 'Gold Digger feilrapport', text: code }); }
  catch (_) { $('btnCopy').click(); }
});
if (!navigator.share) $('btnShare').hidden = true;
$('btnReplay').addEventListener('click', () => {
  try {
    const warn = startReplay($('replayCode').value);
    $('info').close();
    if (warn) setTimeout(() => { $('ovText').textContent = warn; }, 0);
  } catch (e) { $('replayMsg').textContent = e.message; }
});

// ---------- Lyd av/på ----------
function showMute() {
  $('btnMute').setAttribute('aria-pressed', String(sound.muted));
  $('btnMute').setAttribute('aria-label', sound.muted ? 'Slå på lyd' : 'Slå av lyd');
  $('muteX').style.display = sound.muted ? '' : 'none';
  $('muteWave').style.display = sound.muted ? 'none' : '';
}
$('btnMute').addEventListener('click', () => { sound.setMuted(!sound.muted); showMute(); syncSettings(); });
showMute();

// ---------- Innstillinger i (i)-dialogen ----------
function syncSettings() {
  $('optSound').checked = !sound.muted;
  $('optVib').checked = haptics.enabled;
  $('optVib').disabled = !haptics.supported;
  $('vibNote').hidden = haptics.supported;
}
$('optSound').addEventListener('change', (e) => { sound.setMuted(!e.target.checked); showMute(); });
$('optVib').addEventListener('change', (e) => haptics.setEnabled(e.target.checked));
syncSettings();
$('overlay').addEventListener('click', () => onAction('any'));
$('ver').textContent = 'v' + VERSION;
$('infoVer').textContent = VERSION;

// PWA: service worker (fungerer på GitHub Pages; ignoreres stille der det ikke er tillatt)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Feilsøking fra nettleserkonsollen: gd.game viser hele tilstanden.
window.gd = { game };

fit();
setZoom(savedZoom);
resetView();
requestAnimationFrame(loop);
