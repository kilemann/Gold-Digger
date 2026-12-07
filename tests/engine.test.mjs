// Kjør: node --test tests/
// Rene motortester – ingen nettleser nødvendig.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  T_EMPTY, T_ROCK, T_GOLD, T_PLAYER, T_EXPLODE, F_FALLING,
  DIR_NONE, DIR_LEFT, DIR_RIGHT, DIR_UP, DIR_DOWN, S_DYING, S_LEVEL_DONE,
  A_NONE, A_WALK, A_DIG, A_GOLD, A_PUSH, A_STRAIN, A_BLOCKED, A_FALL, A_JUMP, A_HANG, A_CLIMB,
  JUMP_HANG_TICKS, JUMP_HEIGHT, STUCK_TICKS, DIR_NONE as NONE,
} from '../src/engine/constants.js';
import { parseLevel } from '../src/engine/grid.js';
import { stepPhysics } from '../src/engine/physics.js';
import { createGame, tick, giveUp } from '../src/engine/game.js';
import { LEVELS, COLS, ROWS } from '../src/engine/levels.js';
import { isPlayerStuck, worldIsStatic } from '../src/engine/stuck.js';

// Lite hjelpebrett: lager tilstand direkte fra tekst
function mk(map, extra = {}) {
  const cols = map[0].length;
  const { grid, px, py } = parseLevel(map, cols, map.length);
  return { grid, px, py, gold: 0, required: 99, score: 0, pushTicks: 0,
    playerAlive: true, exited: false, events: 0, diamonds: 0, dodges: 0, leftIdx: -1, ...extra };
}
const at = (s, x, y) => s.grid.type[y * s.grid.cols + x];
const fl = (s, x, y) => s.grid.flags[y * s.grid.cols + x];

test('alle brett har riktig størrelse og nok gull', () => {
  for (const lv of LEVELS) {
    assert.equal(lv.map.length, ROWS, lv.name);
    lv.map.forEach((r, y) => assert.equal(r.length, COLS, `${lv.name} rad ${y}: ${r.length}`));
    const gold = lv.map.join('').split('*').length - 1;
    assert.ok(gold >= lv.required, `${lv.name}: ${gold} gull < krav ${lv.required}`);
  }
});

test('stein faller ett hakk per tick og blir merket som fallende', () => {
  const s = mk(['#####', '#Po #', '#   #', '#   #', '#####']);
  stepPhysics(s, DIR_NONE);
  assert.equal(at(s, 2, 2), T_ROCK);
  assert.equal(at(s, 2, 1), T_EMPTY);
  assert.ok(fl(s, 2, 2) & F_FALLING);
  stepPhysics(s, DIR_NONE);
  assert.equal(at(s, 2, 3), T_ROCK);   // ikke to hakk i én tick
  stepPhysics(s, DIR_NONE);
  assert.equal(at(s, 2, 3), T_ROCK);   // ligger på stål
  assert.equal(fl(s, 2, 3) & F_FALLING, 0);
});

test('stein i ro skader ikke spiller under', () => {
  const s = mk(['#####', '# o #', '# P #', '#...#', '#####']);
  for (let i = 0; i < 5; i++) stepPhysics(s, DIR_NONE);
  assert.ok(s.playerAlive);
  assert.equal(at(s, 2, 2), T_PLAYER);
});

test('fallende stein knuser spiller', () => {
  const s = mk(['#####', '# o #', '#   #', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_NONE); // stein faller til rad 2
  stepPhysics(s, DIR_NONE); // treffer spiller
  assert.equal(s.playerAlive, false);
  assert.equal(at(s, 2, 3), T_EXPLODE);
});

test('spiller som går bort fra under en stein, unnslipper (spiller skannes først)', () => {
  const s = mk(['#####', '# o #', '# P #', '#. .#', '#####']);
  stepPhysics(s, DIR_LEFT);
  assert.equal(at(s, 1, 2), T_PLAYER);
  assert.equal(at(s, 2, 2), T_ROCK);   // steinen falt inn i ledig plass
  assert.ok(s.playerAlive);
});

test('grave rett ned under stein dreper hvis man stopper', () => {
  const s = mk(['#####', '# o #', '# P #', '# . #', '# . #', '#####']);
  stepPhysics(s, DIR_DOWN);  // spiller ned, stein følger og blir fallende
  assert.ok(fl(s, 2, 2) & F_FALLING);
  stepPhysics(s, DIR_NONE);  // spiller står – knust
  assert.equal(s.playerAlive, false);
});

test('stein ruller av stein/vegg til venstre først, så høyre', () => {
  const s = mk(['#######', '#  o  #', '#  W  #', '#P....#', '#######']);
  stepPhysics(s, DIR_NONE);
  assert.equal(at(s, 2, 1), T_ROCK);
  assert.ok(fl(s, 2, 1) & F_FALLING);
  const r = mk(['#######', '# .o  #', '# .W  #', '#P....#', '#######']);
  stepPhysics(r, DIR_NONE);
  assert.equal(at(r, 4, 1), T_ROCK);
});

test('ruller mot høyre flyttes ikke to ganger i samme tick', () => {
  // Uten F_MOVED ville steinen rullet til x=3 og så falt videre i samme skann.
  const s = mk(['######', '#.o  #', '#.o  #', '#.W .#', '#P...#', '######']);
  stepPhysics(s, DIR_NONE);
  assert.equal(at(s, 3, 2), T_ROCK);   // rullet ett hakk til høyre
  assert.equal(at(s, 3, 3), T_EMPTY);  // men falt IKKE videre i samme tick
  stepPhysics(s, DIR_NONE);
  assert.equal(at(s, 3, 3), T_ROCK);   // faller først neste tick
});

test('stein på jord eller flat stål ruller ikke', () => {
  const s = mk(['#######', '#  o  #', '#  .  #', '#P....#', '#######']);
  stepPhysics(s, DIR_NONE);
  assert.equal(at(s, 3, 1), T_ROCK);
});

test('stabel faller samlet når underlaget forsvinner', () => {
  const s = mk(['#####', '# o #', '# o #', '# o #', '#   #', '#   #', '#P..#', '#####']);
  stepPhysics(s, DIR_NONE);
  assert.equal(at(s, 2, 2), T_ROCK);
  assert.equal(at(s, 2, 3), T_ROCK);
  assert.equal(at(s, 2, 4), T_ROCK);
  assert.equal(at(s, 2, 1), T_EMPTY);
});

test('dytting: krever forsinkelse, bare sidelengs, bare inn i tom celle', () => {
  const s = mk(['#######', '#Po   #', '#.....#', '#######']);
  stepPhysics(s, DIR_RIGHT);
  assert.equal(at(s, 2, 1), T_ROCK);   // første tick: presser
  stepPhysics(s, DIR_RIGHT);
  assert.equal(at(s, 3, 1), T_ROCK);   // andre tick: flytter
  assert.equal(at(s, 2, 1), T_PLAYER);
  const b = mk(['#######', '#Poo  #', '#.....#', '#######']);
  for (let i = 0; i < 4; i++) stepPhysics(b, DIR_RIGHT);
  assert.equal(at(b, 1, 1), T_PLAYER); // to steiner kan ikke dyttes
  const u = mk(['####', '# o#', '# P#', '#..#', '####']);
  for (let i = 0; i < 4; i++) stepPhysics(u, DIR_UP);
  assert.equal(at(u, 2, 2), T_PLAYER); // aldri oppover
});

test('gull samles og utgang åpner ved nok gull', () => {
  const g = createGame([{ name: 't', time: 10, required: 1,
    map: ['######', '#P*X.#', '#....#', '######'] }]);
  tick(g, DIR_RIGHT);
  assert.equal(g.gold, 1);
  tick(g, DIR_RIGHT);
  assert.equal(g.state, S_LEVEL_DONE);
});

test('lukket utgang blokkerer', () => {
  const g = createGame([{ name: 't', time: 10, required: 1,
    map: ['#####', '#PX.#', '#...#', '#####'] }]);
  tick(g, DIR_RIGHT);
  assert.equal(g.px, 1);
});

test('tiden går ut gir dødstilstand', () => {
  const g = createGame([{ name: 't', time: 1, required: 1,
    map: ['#####', '#PX*#', '#...#', '#####'] }]);
  for (let i = 0; i < 7; i++) tick(g, DIR_NONE);
  assert.equal(g.state, S_DYING);
});

test('fallende gull knuser også', () => {
  const s = mk(['#####', '# * #', '#   #', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_NONE);
  stepPhysics(s, DIR_NONE);
  assert.equal(s.playerAlive, false);
  assert.notEqual(at(s, 2, 2), T_GOLD);
});

test('determinisme: samme input gir samme brett', () => {
  const seq = [4, 4, 2, 2, 2, 3, 0, 0, 2, 4, 4, 4, 1, 0, 2, 2, 4, 4];
  const run = () => { const g = createGame(); for (const d of seq) tick(g, d); return Array.from(g.grid.type).join(''); };
  assert.equal(run(), run());
});

test('motoren melder spillerens handling hver tick (til animasjon)', () => {
  const s = mk(['########', '#P.* o #', '#......#', '########']);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.act, A_DIG);   assert.equal(s.actDir, DIR_RIGHT);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.act, A_GOLD);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.act, A_WALK);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.act, A_STRAIN);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.act, A_PUSH);
  stepPhysics(s, DIR_NONE);  assert.equal(s.act, A_NONE);
  stepPhysics(s, DIR_UP);    assert.equal(s.act, A_BLOCKED);
});

/* ---------------- 0.3.0: tyngdekraft på spilleren ---------------- */
// Hjelper med tyngdekraft påslått
const mkG = (map) => mk(map, { gravity: true, climbing: false, hang: 0, rise: 0, playerFalling: false, fallRows: 0 });

test('tyngdekraft: spiller faller 1 rute per tick uten styring, og lander uten skade (fallskjerm)', () => {
  const s = mkG(['#####', '# P #', '#   #', '#   #', '#   #', '#   #', '#   #', '#...#', '#####']);
  stepPhysics(s, DIR_LEFT);              // input ignoreres i fall
  assert.equal(s.px, 2); assert.equal(s.py, 2);
  assert.equal(s.act, A_FALL); assert.ok(s.playerFalling);
  for (let k = 0; k < 4; k++) stepPhysics(s, DIR_NONE);
  assert.equal(s.py, 6); assert.equal(s.fallRows, 5);
  stepPhysics(s, DIR_NONE);              // lander
  assert.equal(s.py, 6); assert.ok(s.playerAlive); assert.equal(s.playerFalling, false);
});

test('tyngdekraft: går man utfor en kant, faller man', () => {
  const s = mkG(['######', '#P   #', '#.   #', '#....#', '######']);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.px, 2); assert.equal(s.py, 1);
  stepPhysics(s, DIR_NONE);  assert.equal(s.py, 2); assert.equal(s.act, A_FALL);
});

test('hopp: stiger 2 ruter, henger i lufta, faller så tilbake', () => {
  const s = mkG(['#####', '#   #', '#   #', '#   #', '# P #', '#...#', '#####']);
  assert.equal(JUMP_HEIGHT, 2);
  stepPhysics(s, DIR_UP);   assert.equal(s.py, 3); assert.equal(s.act, A_JUMP);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 2); assert.equal(s.act, A_JUMP);   // stiger videre av seg selv
  for (let k = 0; k < JUMP_HANG_TICKS; k++) { stepPhysics(s, DIR_UP); assert.equal(s.py, 2); assert.equal(s.act, A_HANG); }
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 3); assert.equal(s.act, A_FALL);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 4);
});

test('hopp: stopper ved tak og henger der', () => {
  const s = mkG(['#####', '#...#', '#   #', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_UP);   assert.equal(s.py, 2);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 2); assert.equal(s.act, A_HANG);
});

test('hopp: kan klatre opp ett trinn ved å gå sidelengs mens man henger', () => {
  const s = mkG(['######', '#    #', '#  . #', '# P. #', '#....#', '######']);
  stepPhysics(s, DIR_UP);    assert.equal(s.py, 2);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.px, 3); assert.equal(s.py, 2); // gravde inn i kanten
  stepPhysics(s, DIR_NONE);  assert.equal(s.py, 2);                       // står støtt
});

test('hopp: kommer opp på et trinn som er 2 høyt', () => {
  const s = mkG(['######', '#    #', '#  . #', '#  W #', '# PW #', '#....#', '######']);
  stepPhysics(s, DIR_UP); stepPhysics(s, DIR_NONE);   // (2,2)
  assert.equal(s.py, 2);
  stepPhysics(s, DIR_RIGHT);                          // grav inn i kanten (3,2)
  assert.equal(s.px, 3); assert.equal(s.py, 2);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 2);    // står på muren
});

test('hopp: kan gå av på 1 rutes høyde mens han fortsatt stiger', () => {
  const s = mkG(['######', '#    #', '#    #', '#  . #', '# P. #', '#....#', '######']);
  stepPhysics(s, DIR_UP);    assert.equal(s.py, 3);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.px, 3); assert.equal(s.py, 3);
  stepPhysics(s, DIR_NONE);  assert.equal(s.py, 3);   // står på jorda i (3,4)
});

test('hopp: maks 2 ruter – kommer ikke opp på et trinn som er 3 høyt', () => {
  const s = mkG(['######', '#  ..#', '#  W #', '#  W #', '# PW #', '#....#', '######']);
  stepPhysics(s, DIR_UP); stepPhysics(s, DIR_UP);
  for (let k = 0; k < JUMP_HANG_TICKS; k++) stepPhysics(s, DIR_UP);
  assert.equal(s.py, 2);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 3);
});

test('NED mens han stiger = avbryt hoppet og fall', () => {
  const s = mkG(['#####', '#   #', '#   #', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_UP);   assert.equal(s.py, 2);
  stepPhysics(s, DIR_DOWN); assert.equal(s.py, 3); assert.equal(s.act, A_FALL);
});

test('tom sjakt 2 dyp: kommer seg ut med 2-hopp (fellen fra 0.4.0)', () => {
  const g = lvl([
    '#######',
    '#W...X#',
    '#W. .*#',
    '#WW WW#',
    '#WWPWW#',
    '#WWWWW#',
    '#######']);
  assert.equal(isPlayerStuck(g), false);
  tick(g, DIR_UP); tick(g, DIR_NONE);          // stiger til (3,2)
  assert.equal(g.py, 2);
  tick(g, DIR_LEFT);                           // graver inn i (2,2)
  assert.equal(g.px, 2); assert.equal(g.py, 2);
});

test('tom sjakt 3 dyp med glatte vegger: sitter fast', () => {
  const g = lvl([
    '#######',
    '#W...X#',
    '#W. .*#',
    '#WW WW#',
    '#WW WW#',
    '#WWPWW#',
    '#WWWWW#',
    '#######']);
  assert.equal(isPlayerStuck(g), true);
});

test('NED mens man henger = slipp med en gang', () => {
  const s = mkG(['#####', '#   #', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_UP); assert.equal(s.py, 1);
  stepPhysics(s, DIR_DOWN); assert.equal(s.py, 2); assert.equal(s.act, A_FALL);
});

test('grave oppover: klatrer på stige og faller ikke', () => {
  const s = mkG(['#####', '#...#', '#...#', '#...#', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_UP); assert.equal(s.py, 3); assert.equal(s.act, A_DIG); assert.ok(s.climbing);
  stepPhysics(s, DIR_UP); stepPhysics(s, DIR_UP);
  assert.equal(s.py, 1);
  for (let k = 0; k < 5; k++) stepPhysics(s, DIR_NONE);
  assert.equal(s.py, 1); assert.ok(s.climbing);   // henger trygt på stigen
});

test('stige: kan klatre ned igjen i egen sjakt', () => {
  const s = mkG(['#####', '#...#', '#...#', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_UP); stepPhysics(s, DIR_UP);
  stepPhysics(s, DIR_DOWN); assert.equal(s.py, 2); assert.equal(s.act, A_CLIMB); assert.ok(s.climbing);
});

test('stige: forsvinner ved graving sidelengs – står støtt hvis det er jord under', () => {
  const s = mkG(['#####', '#...#', '#...#', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_UP); stepPhysics(s, DIR_UP);   // py = 1
  stepPhysics(s, DIR_LEFT);
  assert.equal(s.px, 1); assert.equal(s.climbing, false);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 1);  // jord under (1,2)
});

test('stige: forsvinner ved bevegelse sidelengs – faller med fallskjerm hvis tomt under', () => {
  const s = mkG(['######', '#.. .#', '#..  #', '#.P  #', '#....#', '######']);
  stepPhysics(s, DIR_UP); stepPhysics(s, DIR_UP);   // gravde (2,2) og (2,1)
  assert.equal(s.py, 1);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.px, 3); assert.equal(s.climbing, false);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 2); assert.equal(s.act, A_FALL);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 3);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 3); assert.ok(s.playerAlive);
});

test('kan ikke dytte stein fra stigen (ingen fotfeste)', () => {
  const s = mkG(['#######', '#..o  #', '#.....#', '#.P...#', '#.....#', '#######']);
  // grav opp til raden med steinen: (2,2), (2,1)
  stepPhysics(s, DIR_UP); stepPhysics(s, DIR_UP);
  assert.equal(s.py, 1); assert.ok(s.climbing);
  for (let k = 0; k < 4; k++) stepPhysics(s, DIR_RIGHT);
  assert.equal(at(s, 3, 1), T_ROCK); assert.equal(s.px, 2);
});

test('stein som faller bak spilleren i en sjakt knuser ikke under fallet', () => {
  const s = mkG(['#####', '# o #', '# P #', '#   #', '#   #', '#   #', '#...#', '#####']);
  // spilleren står på ... ingenting: faller med en gang, steinen følger etter
  for (let k = 0; k < 3; k++) { stepPhysics(s, DIR_NONE); assert.ok(s.playerAlive, 'tick ' + k); }
  assert.equal(s.py, 5); assert.equal(at(s, 2, 4), T_ROCK);
  assert.ok(fl(s, 2, 4) & F_FALLING);
});

test('...men knuser hvis spilleren blir stående når han lander', () => {
  const s = mkG(['#####', '# o #', '# P #', '#   #', '#...#', '#####']);
  stepPhysics(s, DIR_NONE);                              // faller til rad 3, steinen følger til rad 2
  assert.ok(s.playerAlive); assert.ok(fl(s, 2, 2) & F_FALLING);
  stepPhysics(s, DIR_NONE);                              // lander på jord, står stille → knust
  assert.equal(s.playerAlive, false);
});

test('...og man slipper unna ved å gå til siden i landings-ticken', () => {
  const s = mkG(['#####', '# o #', '# P #', '#   #', '#...#', '#####']);
  stepPhysics(s, DIR_NONE);                              // faller, steinen følger
  stepPhysics(s, DIR_LEFT);                              // landings-ticken: går unna
  assert.ok(s.playerAlive); assert.equal(s.px, 1);
  assert.equal(at(s, 2, 3), T_ROCK);                     // steinen falt ned der han sto
});

test('uten tyngdekraft (playerGravity: false) virker alt som før', () => {
  const s = mk(['#####', '# P #', '#   #', '#...#', '#####']);
  stepPhysics(s, DIR_NONE); assert.equal(s.py, 1);
  stepPhysics(s, DIR_UP);   assert.equal(s.py, 1); // stål over
});

test('gi opp koster ett liv og starter brettet på nytt', () => {
  const g = createGame([{ name: 't', time: 10, required: 1, playerGravity: true,
    map: ['#####', '#PX*#', '#...#', '#####'] }]);
  giveUp(g);
  assert.equal(g.state, S_DYING);
  for (let k = 0; k < 20; k++) tick(g, DIR_NONE);
  assert.equal(g.lives, 2);
});

test('begge testbrett har tyngdekraft på', () => {
  for (const lv of LEVELS) assert.equal(lv.playerGravity, true, lv.name);
});

/* ---------------- 0.4.0: sitter fast ---------------- */
const lvl = (map, extra = {}) => createGame([{ name: 't', time: 99, required: 1, playerGravity: true, map, ...extra }]);

test('sitter fast: innestengt i murboks (som på bildet) → mister et liv etter en kort stund', () => {
  const g = lvl([
    '##########',
    '#...WW..X#',
    '#WWWWWWWW#',
    '#W      W#',
    '#W      W#',
    '#W    PoW#',
    '#WWWWWWWW#',
    '#.......*#',
    '##########']);
  assert.equal(isPlayerStuck(g), true);
  for (let k = 0; k < STUCK_TICKS - 1; k++) tick(g, DIR_LEFT);
  assert.equal(g.state, 0);                         // ikke ennå – litt tid til å innse det
  tick(g, DIR_NONE);
  assert.equal(g.state, S_DYING);
  assert.equal(g.deathReason, 'Sitter fast!');
});

test('fast: jord rett over hoppet kan ikke graves fra lufta (OPP ignoreres i hengen)', () => {
  const g = lvl([
    '########',
    '#WWW.WX#',
    '#W    W#',
    '#W  P W#',
    '#WWWWWW#',
    '#.....*#',
    '########']);
  assert.equal(isPlayerStuck(g), true);
});

test('ikke fast: jord ved siden av hoppet kan graves fra lufta', () => {
  const g = lvl([
    '########',
    '#WWWWWX#',
    '#W   .W#',
    '#W  P W#',
    '#WWWWWW#',
    '#.....*#',
    '########']);
  // hopp fra (4,3) til (4,2), grav høyre inn i (5,2)
  assert.equal(isPlayerStuck(g), false);
});

test('fast: jord for høyt oppe (3 ruter over hoppet)', () => {
  const g = lvl([
    '########',
    '#WWW.WX#',
    '#W    W#',
    '#W    W#',
    '#W    W#',
    '#W  P W#',
    '#WWWWWW#',
    '#.....*#',
    '########']);
  assert.equal(isPlayerStuck(g), true);
});

test('ikke fast: stein som kan dyttes', () => {
  const g = lvl([
    '#########',
    '#WWWWWWX#',
    '#WPo   W#',
    '#WWWWWWW#',
    '#......*#',
    '#########']);
  assert.equal(isPlayerStuck(g), false);
});

test('ikke fast mens noe fortsatt faller (verden står ikke stille)', () => {
  const g = lvl([
    '#########',
    '#WWoWWWX#',
    '#W     W#',
    '#W  P  W#',
    '#WWWWWWW#',
    '#......*#',
    '#########']);
  // steinen i (3,1) ligger på mur – ruller ikke, så dette er stille. Lag en som faller:
  g.grid.type[1 * 9 + 3] = 4; // mur
  g.grid.type[2 * 9 + 2] = 2; // stein i lufta
  assert.equal(worldIsStatic(g.grid), false);
  assert.equal(isPlayerStuck(g), false);
});

test('ikke fast: kan gå ut gjennom åpen utgang', () => {
  const g = lvl([
    '#######',
    '#WWWWW#',
    '#WP X #',
    '#WWWWW#',
    '#######'], { required: 0 });
  assert.equal(isPlayerStuck(g), false);
});

test('fast: lukket utgang og ingenting å grave', () => {
  const g = lvl([
    '#######',
    '#WWWWW#',
    '#WP XW#',
    '#WWWWW#',
    '#.*...#',
    '#######']);
  assert.equal(isPlayerStuck(g), true);
});

test('uten tyngdekraft: fast bare når det lukkede rommet ikke har noe å grave', () => {
  const free = lvl(['#######', '#WWWWW#', '#W P W#', '#W   W#', '#W.WWW#', '#WWWWX#', '#*....#', '#######'], { playerGravity: false });
  assert.equal(isPlayerStuck(free), false);
  const shut = lvl(['#######', '#WWWWW#', '#W P W#', '#W   W#', '#WWWWW#', '#WWWWX#', '#*....#', '#######'], { playerGravity: false });
  assert.equal(isPlayerStuck(shut), true);
});

test('testbrettene starter ikke med en spiller som sitter fast', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const lv = createGame([LEVELS[i]]);
    assert.equal(isPlayerStuck(lv), false, LEVELS[i].name);
  }
});

test('stein/gull husker flytteretning (til myk animasjon)', () => {
  const s = mk(['#######', '#  o  #', '#  W  #', '#P....#', '#######']);
  stepPhysics(s, DIR_NONE);
  assert.equal(s.grid.aux[1 * 7 + 2], DIR_LEFT);   // rullet til venstre
  stepPhysics(s, DIR_NONE);
  assert.equal(s.grid.aux[2 * 7 + 2], DIR_DOWN);   // falt
});

/* ---------------- 0.6.0: opptak og feilrapport ---------------- */
import { encodeInputs, decodeInputs, createRecorder, makeReport, parseReport, replayAttempt, hashLevel } from '../src/engine/replay.js';

test('opptak: komprimering frem og tilbake', () => {
  const list = [...'NNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNRRRUGDDL'];
  const enc = encodeInputs(list);
  assert.ok(enc.length < 20, enc);
  assert.deepEqual(decodeInputs(enc), list);
});

test('opptak: tilfeldig spill → kode → avspilling gir nøyaktig samme brett', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const g = createGame(); g.lives = 99;
  const rec = createRecorder();
  let dir = 0;
  for (let t = 0; t < 600; t++) {
    if (rnd() < 0.3) dir = Math.floor(rnd() * 5);
    if (t === 300 && g.state === 0) { rec.giveUp(g); giveUp(g); }
    rec.tick(g, dir); tick(g, dir);
  }
  const code = makeReport(rec, g, '0.6.0');
  assert.match(code, /^GD1-[A-Za-z0-9_-]+$/);
  const rep = parseReport('Her er koden: ' + code + ' (sendt fra mobil)');
  const lastA = rep.a[rep.a.length - 1];
  const { game, mismatch } = replayAttempt(LEVELS, lastA);
  assert.equal(mismatch, false);
  assert.equal(game.px, g.px); assert.equal(game.py, g.py);
  assert.equal(game.gold, g.gold);
  assert.deepEqual(Array.from(game.grid.type), Array.from(g.grid.type));
});

test('opptak: holder bare de siste 3 forsøkene, og ser når brettet er endret', () => {
  const g = createGame(); g.lives = 99;
  const rec = createRecorder();
  for (let k = 0; k < 5; k++) { rec.tick(g, 0); tick(g, 0); rec.giveUp(g); giveUp(g); for (let t = 0; t < 20; t++) { rec.tick(g, 0); tick(g, 0); } }
  assert.equal(rec.attempts.length, 3);
  const changed = LEVELS.map((lv) => ({ ...lv, time: lv.time + 1 }));
  const a = parseReport(makeReport(rec, g, 'x')).a[0];
  assert.equal(replayAttempt(changed, a).mismatch, true);
  assert.notEqual(hashLevel(changed[0]), hashLevel(LEVELS[0]));
});

test('opptak: ugyldig kode gir forståelig feil', () => {
  assert.throws(() => parseReport('hei'), /GD1-/);
});

/* ---------------- 0.7.0: diamanter og unnslapp-poeng ---------------- */
import { T_DIAMOND, SCORE_DIAMOND, SCORE_DODGE } from '../src/engine/constants.js';
import { EV_DIAMOND, EV_DODGE } from '../src/engine/physics.js';

test('diamant: plukkes opp, gir poeng og teller ikke mot gullkravet', () => {
  const s = mk(['######', '#PD..#', '#....#', '######']);
  stepPhysics(s, DIR_RIGHT);
  assert.equal(s.diamonds, 1); assert.equal(s.gold, 0);
  assert.equal(s.score, SCORE_DIAMOND); assert.ok(s.events & EV_DIAMOND);
});

test('diamant: faller, ruller og knuser som gull', () => {
  const s = mk(['#####', '# D #', '#   #', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_NONE); stepPhysics(s, DIR_NONE);
  assert.equal(s.playerAlive, false);
  const r = mk(['#######', '#  D  #', '#  o  #', '#P....#', '#######']);
  stepPhysics(r, DIR_NONE);
  assert.equal(at(r, 2, 1), T_DIAMOND);
});

test('unnslapp: går man unna en fallende stein, gir det poeng', () => {
  const s = mk(['#####', '# o #', '#   #', '# P #', '#. .#', '#####']);
  stepPhysics(s, DIR_NONE);                 // steinen begynner å falle
  stepPhysics(s, DIR_LEFT);                 // spilleren går unna, steinen faller ned der han sto
  assert.ok(s.playerAlive);
  assert.ok(s.events & EV_DODGE);
  assert.equal(s.dodges, 1); assert.equal(s.score, SCORE_DODGE);
});

test('unnslapp: ingen poeng for stein som ligger i ro og så faller etter deg', () => {
  const s = mk(['#####', '# o #', '# P #', '#. .#', '#####']);
  stepPhysics(s, DIR_LEFT);                 // steinen lå i ro oppå ham
  assert.equal(s.dodges, 0); assert.equal(s.score, 0);
});

test('unnslapp: ingen poeng mens spilleren selv faller med steinen bak seg', () => {
  const s = mkG(['#####', '# o #', '# P #', '#   #', '#   #', '#   #', '#...#', '#####']);
  for (let k = 0; k < 4; k++) stepPhysics(s, DIR_NONE);
  assert.equal(s.dodges, 0);
});

test('brett 1: tunnelgåten kan løses – to steiner i hull, så diamanten', () => {
  const g = createGame(); g.lives = 99;
  const G = g.grid; const i = (x, y) => y * G.cols + x;
  // sett spilleren inn i tunnelen rett til venstre for første stein
  G.type[i(g.px, g.py)] = T_EMPTY; G.type[i(20, 10)] = T_PLAYER; g.px = 20; g.py = 10;
  for (let k = 0; k < 40 && g.px < 38; k++) tick(g, DIR_RIGHT);
  assert.equal(at(g, 27, 11), T_ROCK, 'stein 1 i hull 1');
  assert.equal(at(g, 36, 11), T_ROCK, 'stein 2 i hull 2');
  assert.equal(g.diamonds, 1);
  assert.ok(g.playerAlive);
});

test('diamanter: brett 1 har 2, brett 2 har 3', () => {
  assert.equal(createGame([LEVELS[0]]).diamondTotal, 2);
  assert.equal(createGame([LEVELS[1]]).diamondTotal, 3);
});

test('sitter fast: diamant innen rekkevidde = ikke fast', () => {
  const g = lvl(['#######', '#WWWWW#', '#WPDXW#', '#WWWWW#', '#.*...#', '#######']);
  assert.equal(isPlayerStuck(g), false);
});

/* ---------------- 0.8.0: leire og grus ---------------- */
import { T_CLAY, T_SAND, CLAY_HITS, T_DIRT } from '../src/engine/constants.js';
import { EV_CLAY_HIT, EV_SAND } from '../src/engine/physics.js';

test('leire: må hakkes 2 ganger, første hakk sprekker den uten at spilleren flytter seg', () => {
  assert.equal(CLAY_HITS, 2);
  const s = mk(['######', '#Pc..#', '#....#', '######']);
  stepPhysics(s, DIR_RIGHT);
  assert.equal(s.px, 1); assert.equal(at(s, 2, 1), T_CLAY); assert.equal(s.act, A_DIG);
  assert.ok(s.events & EV_CLAY_HIT); assert.equal(s.grid.aux[1 * 6 + 2], 1);
  stepPhysics(s, DIR_RIGHT);
  assert.equal(s.px, 2); assert.equal(s.digType, T_CLAY);
});

test('leire: sprekkene blir værende om man går fra og kommer tilbake', () => {
  const s = mk(['#######', '#.Pc..#', '#.....#', '#######']);
  stepPhysics(s, DIR_RIGHT);           // 1 hakk
  stepPhysics(s, DIR_LEFT);            // går bort
  stepPhysics(s, DIR_RIGHT);           // tilbake
  stepPhysics(s, DIR_RIGHT);           // 2. hakk → gjennom
  assert.equal(s.px, 3);
});

test('leire: grave oppover i leire gir også stige', () => {
  const s = mkG(['#####', '#.c.#', '#.P.#', '#...#', '#####']);
  stepPhysics(s, DIR_UP); assert.equal(s.py, 2);
  stepPhysics(s, DIR_UP); assert.equal(s.py, 1); assert.ok(s.climbing);
});

test('grus: faller 1 rute per tick, ruller ikke, og knuser ikke spilleren', () => {
  const s = mk(['#####', '# s #', '#   #', '# P #', '#...#', '#####']);
  stepPhysics(s, DIR_NONE); assert.equal(at(s, 2, 2), T_SAND); assert.ok(s.events & EV_SAND);
  stepPhysics(s, DIR_NONE); assert.equal(at(s, 2, 2), T_SAND);   // stopper oppå spilleren
  assert.ok(s.playerAlive);
  stepPhysics(s, DIR_LEFT);                                       // går unna – grusen raser ned
  assert.equal(at(s, 2, 3), T_SAND); assert.ok(s.playerAlive);
  const r = mk(['#######', '#  o  #', '#  s  #', '#P....#', '#######']);
  stepPhysics(r, DIR_NONE); assert.equal(at(r, 3, 1), T_ROCK);    // stein ruller ikke av grus
});

test('grus: kan graves som jord', () => {
  const s = mk(['######', '#Ps..#', '#....#', '######']);
  stepPhysics(s, DIR_RIGHT); assert.equal(s.px, 2); assert.equal(s.digType, T_SAND);
});

test('sitter fast: leire eller grus innen rekkevidde = ikke fast', () => {
  assert.equal(isPlayerStuck(lvl(['#######', '#WWWWW#', '#WPcXW#', '#WWWWW#', '#.*...#', '#######'])), false);
  assert.equal(isPlayerStuck(lvl(['#######', '#WWWWW#', '#WPsXW#', '#WWWWW#', '#.*...#', '#######'])), false);
});

test('tidsbonus huskes til statistikken', () => {
  const g = createGame([{ name: 't', time: 10, required: 1, map: ['######', '#P*X.#', '#....#', '######'] }]);
  tick(g, DIR_RIGHT); tick(g, DIR_RIGHT);
  assert.equal(g.state, S_LEVEL_DONE); assert.equal(g.lastBonus, 10);
});

test('brett 1: diamanten i murboksen har to steiner over seg', () => {
  const g = createGame([LEVELS[0]]);
  assert.equal(at(g, 18, 16), T_DIAMOND);
  assert.equal(at(g, 18, 15), T_ROCK);
  assert.equal(at(g, 18, 14), T_ROCK);
  assert.equal(at(g, 18, 6), T_DIRT);
});
