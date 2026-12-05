// Gold Digger – gruvearbeideren
// Tegnes som vektorgrafikk hver frame (bare én figur, så det er billig).
// Koordinater er i en 32×32-boks, figuren ser mot HØYRE; venstre speiles.
// Ren UI-kode: leser en "pose", rører aldri spilltilstanden.

import { A_WALK, A_DIG, A_PUSH, A_STRAIN, A_FALL, A_JUMP, A_HANG, A_CLIMB, DIR_UP, DIR_DOWN } from '../engine/constants.js';

const C = {
  hat: '#f2b705', hatDark: '#b8860b', hatHi: '#ffe27a',
  lamp: '#fff4b8', lampRim: '#5b5b5b',
  skin: '#f0c39a', skinDark: '#d9a273',
  beard: '#7a4320', beardDark: '#5a2f14',
  shirt: '#c8492c', shirtDark: '#8f2f1b',
  denim: '#2f63b8', denimDark: '#1f4585', brass: '#e8c25a',
  boot: '#3b2414', bootHi: '#5c3a22',
  glove: '#8a5a2b',
  handle: '#9c6b3c', handleDark: '#6b4423',
  steel: '#c9ced6', steelDark: '#7d8694',
  chuteA: '#e8442e', chuteB: '#f4efe6', chuteLine: '#d8cfc0',
};

function parachute(g, open, t) {
  // Kalott over hodet med snorer ned til skuldrene. open: 0..1 (folder seg ut)
  const w = 8 + 22 * open;
  const top = -6 - 16 * open;
  const cx = 16;
  g.save();
  g.translate(16, 12); g.rotate(Math.sin(t / 320) * 0.07 * open); g.translate(-16, -12);
  g.strokeStyle = C.chuteLine; g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(cx - w / 2, top + 6); g.lineTo(12, 14);
  g.moveTo(cx - w / 6, top + 6.5); g.lineTo(12.5, 14);
  g.moveTo(cx + w / 6, top + 6.5); g.lineTo(18.5, 14);
  g.moveTo(cx + w / 2, top + 6); g.lineTo(19, 14);
  g.stroke();
  // kalott i striper
  const seg = 5;
  for (let k = 0; k < seg; k++) {
    const a0 = Math.PI + (k / seg) * Math.PI;
    const a1 = Math.PI + ((k + 1) / seg) * Math.PI;
    g.fillStyle = k % 2 ? C.chuteB : C.chuteA;
    g.beginPath(); g.moveTo(cx, top + 6);
    g.ellipse(cx, top + 6, w / 2, 7 * (0.4 + 0.6 * open), 0, a0, a1);
    g.closePath(); g.fill();
  }
  // bølget underkant
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.beginPath(); g.ellipse(cx, top + 6, w / 2, 1.2, 0, 0, Math.PI); g.fill();
  g.restore();
}

const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, k) => a + (b - a) * k;
const D = Math.PI / 180;

/** Vinkel på arm (a) og hakkeskaft (h) gjennom et hakk. p = 0..1 */
function swing(p, dir) {
  // hvile → løft bak → slag → tilbake
  const rest = { a: 75, h: -75 };
  let hit;
  if (dir === DIR_UP) hit = { a: -80, h: -95 };
  else if (dir === DIR_DOWN) hit = { a: 40, h: 75 };
  else hit = { a: 15, h: 5 };
  const up = { a: -95, h: -170 };
  if (p < 0.35) { const k = ease(p / 0.35); return { a: lerp(rest.a, up.a, k), h: lerp(rest.h, up.h, k) }; }
  if (p < 0.6) { const k = ease((p - 0.35) / 0.25); return { a: lerp(up.a, hit.a, k), h: lerp(up.h, hit.h, k) }; }
  const k = ease((p - 0.6) / 0.4);
  return { a: lerp(hit.a, rest.a, k), h: lerp(hit.h, rest.h, k) };
}

function pickaxe(g, x, y, ang) {
  const L = 12;
  const ex = x + Math.cos(ang) * L;
  const ey = y + Math.sin(ang) * L;
  // skaft
  g.strokeStyle = C.handleDark; g.lineWidth = 2.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
  g.strokeStyle = C.handle; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
  // hode: buet blad på tvers av skaftet
  g.save();
  g.translate(ex, ey); g.rotate(ang);
  g.fillStyle = C.steelDark;
  g.beginPath();
  g.moveTo(0.5, -8.5); g.quadraticCurveTo(4.2, 0, 0.5, 8.5);
  g.quadraticCurveTo(2, 0, 0.5, -8.5); g.closePath(); g.fill();
  g.fillStyle = C.steel;
  g.beginPath();
  g.moveTo(0.8, -7.6); g.quadraticCurveTo(3.4, -1, 1.8, 0); g.lineTo(1.2, 0);
  g.quadraticCurveTo(2, -3, 0.8, -7.6); g.closePath(); g.fill();
  g.fillStyle = C.handleDark; g.fillRect(-1.2, -1.6, 2.6, 3.2); // hylse
  g.restore();
}

function arm(g, sx, sy, ang, len, color) {
  const hx = sx + Math.cos(ang) * len;
  const hy = sy + Math.sin(ang) * len;
  g.strokeStyle = color; g.lineWidth = 3.2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(hx, hy); g.stroke();
  g.fillStyle = C.glove;
  g.beginPath(); g.arc(hx, hy, 1.9, 0, Math.PI * 2); g.fill();
  return [hx, hy];
}

/**
 * @param g     CanvasRenderingContext2D
 * @param x,y   øvre venstre hjørne av cellen (CSS-piksler)
 * @param size  cellestørrelse
 * @param P     pose: { face, act, dir, p, t, gold, pocketP, golds }
 *   p       0..1 fremdrift i gjeldende handling
 *   t       tid i ms (pust, blunk, lykteflimmer)
 *   pocketP 0..1 mens gull legges i lomma, ellers -1
 *   golds   antall gull samlet (lomma buler litt)
 *   climb   står på stige (graving oppover)
 *   chute   0..1 fallskjerm åpen
 */
export function drawMiner(g, x, y, size, P) {
  const s = size / 32;
  g.save();
  g.translate(x + size / 2, y);
  g.scale(P.face * s, s);
  g.translate(-16, 0);

  const breathe = Math.sin(P.t / 650) * 0.35;
  let lean = 0;
  let bob = breathe;
  let shake = 0;
  let stride = 0;

  if (P.act === A_WALK || P.act === A_DIG || P.act === A_PUSH) {
    stride = Math.sin(P.p * Math.PI) * (P.stepSide ? 1 : -1);
    bob = -Math.abs(Math.sin(P.p * Math.PI)) * 0.9;
  }
  if (P.act === A_PUSH || P.act === A_STRAIN) lean = 12;
  if (P.act === A_STRAIN) shake = Math.sin(P.t / 18) * 0.35;
  let tuck = 0; // løfter støvlene (hopp/heng)
  if (P.act === A_JUMP) tuck = 2.5 * Math.sin(Math.min(1, P.p) * Math.PI) + 1;
  if (P.act === A_HANG) tuck = 1.5;
  if (P.act === A_FALL) { stride = Math.sin(P.t / 160) * 0.5; bob = 0; }
  if (P.act === A_CLIMB || (P.climb && P.act === A_DIG)) { stride = Math.sin(P.p * Math.PI) * (P.stepSide ? 1 : -1); }

  if (P.chute > 0) parachute(g, P.chute, P.t);

  // ---- lyskjegle fra hjelmlykta (tegnes først, bak figuren) ----
  const flick = 0.85 + Math.sin(P.t / 90) * 0.06 + Math.sin(P.t / 37) * 0.04;
  const beam = g.createLinearGradient(22, 6, 46, 6);
  beam.addColorStop(0, `rgba(255,240,170,${0.22 * flick})`);
  beam.addColorStop(1, 'rgba(255,240,170,0)');
  g.fillStyle = beam;
  g.beginPath(); g.moveTo(22, 5); g.lineTo(46, -3); g.lineTo(46, 16); g.closePath(); g.fill();

  // ---- støvler og bein ----
  g.save();
  g.translate(shake, 0);
  const legL = stride * 2.2;
  const legR = -stride * 2.2;
  const legH = 7 - tuck;
  const footY = 27.2 - tuck;
  g.fillStyle = C.denimDark; g.fillRect(11.5 + legL * 0.4, 21 + bob, 4, legH);
  g.fillStyle = C.denim; g.fillRect(16.5 + legR * 0.4, 21 + bob, 4, legH);
  g.fillStyle = C.boot;
  g.beginPath(); g.roundRect(10.5 + legL, footY, 6, 4, [1.5, 2.5, 1, 1]); g.fill();
  g.beginPath(); g.roundRect(15.5 + legR, footY, 6.5, 4, [1.5, 2.5, 1, 1]); g.fill();
  g.fillStyle = C.bootHi; g.fillRect(16 + legR, footY + 0.4, 4, 0.9);

  // ---- overkropp (kan lene seg fram ved dytting) ----
  g.translate(16, 22 + bob);
  g.rotate(lean * D);
  g.translate(-16, -22);

  // bakre arm (fri arm): mot lomma ved gull, framover ved dytting
  let freeAng = 100 * D;
  if (P.act === A_PUSH || P.act === A_STRAIN) freeAng = 5 * D;
  if (P.climb) freeAng = (-95 + Math.sin(P.p * Math.PI) * 15) * D;   // griper stigen
  if (P.act === A_FALL) freeAng = -112 * D;                          // holder i fallskjermsnorene
  if (P.act === A_JUMP || P.act === A_HANG) freeAng = -100 * D;      // strekker seg opp
  if (P.pocketP >= 0) {
    const k = P.pocketP < 0.5 ? ease(P.pocketP / 0.5) : 1 - ease((P.pocketP - 0.5) / 0.5);
    freeAng = lerp(100, 48, k) * D;
  }

  // skjorte
  g.fillStyle = C.shirt;
  g.beginPath(); g.roundRect(9.5, 12.5, 13, 10.5, 3); g.fill();
  g.fillStyle = C.shirtDark;
  for (const yy of [15, 18, 21]) g.fillRect(10, yy, 12, 0.7);
  // overall-smekke med stropper, lomme og messingknapper
  g.fillStyle = C.denim;
  g.beginPath(); g.roundRect(11.5, 15.5, 9.5, 7.5, 1.2); g.fill();
  g.fillRect(11.5, 12.5, 1.8, 4); g.fillRect(19.2, 12.5, 1.8, 4);
  g.fillStyle = C.brass;
  g.beginPath(); g.arc(12.4, 16.2, 0.8, 0, Math.PI * 2); g.arc(20.1, 16.2, 0.8, 0, Math.PI * 2); g.fill();
  // lomme – buler og glimter når det er gull i den
  const bulge = Math.min(P.golds, 20) * 0.06;
  g.fillStyle = C.denimDark;
  g.beginPath(); g.roundRect(13.4 - bulge, 18 - bulge, 5.6 + bulge * 2, 3.8 + bulge, 1); g.fill();
  if (P.golds > 0) {
    g.fillStyle = C.hat;
    g.beginPath(); g.moveTo(15, 18); g.lineTo(16.2, 16.9); g.lineTo(17.4, 18); g.closePath(); g.fill();
  }

  // fri arm tegnes over kroppen når den går til lomma, ellers bak
  arm(g, 12, 14.5, freeAng, 6.5, C.shirtDark);

  // ---- hode ----
  // hals/ansikt
  g.fillStyle = C.skin;
  g.beginPath(); g.ellipse(17, 8.5, 5.2, 5, 0, 0, Math.PI * 2); g.fill();
  // nese
  g.fillStyle = C.skinDark;
  g.beginPath(); g.ellipse(21.8, 9, 1.6, 1.3, 0, 0, Math.PI * 2); g.fill();
  // skjegg
  g.fillStyle = C.beard;
  g.beginPath();
  g.moveTo(12, 8.5); g.quadraticCurveTo(12.5, 15.5, 17.5, 15.2);
  g.quadraticCurveTo(22.5, 14.8, 22.3, 10.5); g.lineTo(19.5, 11.6); g.lineTo(13.8, 9.6); g.closePath(); g.fill();
  g.fillStyle = C.beardDark;
  g.beginPath(); g.moveTo(18, 11.4); g.quadraticCurveTo(20, 10.3, 22, 10.8); g.lineTo(21.6, 11.8); g.closePath(); g.fill();
  // øye (blunker innimellom)
  const blink = (P.t % 3400) < 130;
  g.fillStyle = '#1b1b1b';
  if (blink) g.fillRect(18.6, 7.3, 2, 0.6);
  else { g.beginPath(); g.arc(19.6, 7.4, 0.95, 0, Math.PI * 2); g.fill(); }
  // øyebryn
  g.fillStyle = C.beardDark;
  g.fillRect(18.2, 5.6 + (P.act === A_STRAIN ? 0.5 : 0), 2.8, 0.8);

  // hjelm
  g.fillStyle = C.hatDark;
  g.beginPath(); g.roundRect(10, 4.3, 14.5, 2.2, 1); g.fill();          // brem
  g.fillStyle = C.hat;
  g.beginPath(); g.ellipse(16.8, 4.8, 6.2, 4.6, 0, Math.PI, 0); g.fill(); // kuppel
  g.fillStyle = C.hatHi;
  g.beginPath(); g.ellipse(15.2, 2.6, 2.6, 1, -0.3, 0, Math.PI * 2); g.fill();
  g.fillStyle = C.hatDark; g.fillRect(16.4, 0.4, 0.9, 4.4);             // kam
  // lykt
  g.fillStyle = C.lampRim;
  g.beginPath(); g.roundRect(20.6, 1.8, 3.2, 3.4, 0.8); g.fill();
  g.fillStyle = C.lamp;
  g.beginPath(); g.arc(22.6, 3.5, 1.3 * flick + 0.2, 0, Math.PI * 2); g.fill();

  // ---- arm med hakke (foran kroppen) ----
  let a = 75 * D;
  let h = -75 * D;
  if (P.act === A_DIG) {
    const sw = swing(P.p, P.dir);
    a = sw.a * D; h = sw.h * D;
  } else if (P.act === A_PUSH || P.act === A_STRAIN) {
    a = -2 * D; h = 105 * D; // begge hender mot steinen, hakka henger ned
  } else if (P.act === A_FALL) {
    a = -75 * D; h = 100 * D; // hånda i snorene, hakka dingler
  } else if (P.act === A_JUMP || P.act === A_HANG) {
    a = -45 * D; h = -115 * D;
  } else if (P.climb) {
    a = -60 * D; h = -100 * D; // klar til å hakke oppover
  }
  const [hx, hy] = arm(g, 18.5, 14, a, 6, C.shirt);
  pickaxe(g, hx, hy, h);

  g.restore();
  g.restore();
}
