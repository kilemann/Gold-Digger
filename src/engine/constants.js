// Gold Digger – motor-konstanter
// Alt her er rene heltall slik at det kan oversettes 1:1 til C / m68k (#define / EQU).

export const VERSION = '0.10.0';

// ---- Celletyper (1 byte per celle) ----
export const T_EMPTY = 0;
export const T_DIRT = 1;
export const T_ROCK = 2;
export const T_GOLD = 3;
export const T_WALL = 4;      // murvegg – AVRUNDET: stein/gull ruller av
export const T_STEEL = 5;     // stålvegg – kantvegg, flat, uknuselig
export const T_PLAYER = 6;
export const T_EXIT = 7;      // lukket/åpen avgjøres av spilltilstand (gold >= required)
export const T_EXPLODE = 8;   // kortvarig eksplosjon (teller i cell-data)
export const T_DIAMOND = 9;   // diamant – faller/ruller som gull, ekstrapoeng, ikke del av gullkravet
export const T_CLAY = 10;     // leire – hard jord, må hakkes CLAY_HITS ganger (aux = antall slag så langt)
export const T_SAND = 11;     // grus – løs jord som raser ned i tomrom; flat (ingenting ruller av den), knuser ikke

export const TYPE_NAMES = ['EMPTY', 'DIRT', 'ROCK', 'GOLD', 'WALL', 'STEEL', 'PLAYER', 'EXIT', 'EXPLODE', 'DIAMOND', 'CLAY', 'SAND'];

// ---- Flagg (1 byte per celle, bitmaske) ----
export const F_FALLING = 1;   // objektet var i fritt fall forrige tick (kan knuse)
export const F_MOVED = 2;     // allerede håndtert denne ticken – rør ikke igjen

// ---- Retninger ----
export const DIR_NONE = 0;
export const DIR_UP = 1;
export const DIR_DOWN = 2;
export const DIR_LEFT = 3;
export const DIR_RIGHT = 4;
export const DX = [0, 0, 0, -1, 1];
export const DY = [0, -1, 1, 0, 0];

// ---- Spillerens handling denne ticken (for animasjon/lyd – påvirker ikke fysikken) ----
export const A_NONE = 0;    // står i ro
export const A_WALK = 1;    // gikk inn i tom celle
export const A_DIG = 2;     // gravde bort jord
export const A_GOLD = 3;    // plukket opp gull
export const A_PUSH = 4;    // dyttet en stein
export const A_STRAIN = 5;  // presser mot en stein (venter på dytte-forsinkelsen)
export const A_BLOCKED = 6; // gikk mot vegg/stein som ikke rikker seg
export const A_FALL = 7;    // faller (tyngdekraft på spilleren)
export const A_JUMP = 8;    // stiger i et hopp (opptil JUMP_HEIGHT ruter)
export const A_HANG = 9;    // henger i lufta etter hopp (kan gå sidelengs inn på en kant)
export const A_CLIMB = 10;  // klatrer ned stigen i egen sjakt

// ---- Timing ----
export const TICK_RATE = 7;          // ticks per sekund
export const JUMP_HEIGHT = 2;      // hvor mange ruter spilleren kan hoppe opp
export const JUMP_HANG_TICKS = 2;  // ticks spilleren henger i lufta på toppen av hoppet
export const PUSH_DELAY = 1;
export const CLAY_HITS = 2;         // antall hakk for å grave gjennom leire         // antall ekstra ticks spilleren må presse før steinen flytter seg
export const EXPLODE_TICKS = 4;      // levetid for eksplosjonscelle
export const DEATH_DELAY_TICKS = 14; // pause (2 s) etter død før liv trekkes og brettet restartes
export const EXIT_DELAY_TICKS = 7;   // pause etter fullført brett
export const STUCK_TICKS = 14;       // 2 s uten mulig utvei før spilleren mister et liv

// ---- Poeng ----
export const SCORE_GOLD = 10;
export const SCORE_DIAMOND = 100;
export const SCORE_DODGE = 5;     // unnslapp en fallende stein/gull/diamant
export const SCORE_TIME_BONUS = 1;   // per sekund igjen på klokka

// ---- Spilltilstander ----
export const S_PLAYING = 0;
export const S_DYING = 1;       // spiller knust/tid ute – venter på DEATH_DELAY
export const S_LEVEL_DONE = 2;
export const S_GAME_OVER = 3;
export const S_WON = 4;         // alle brett ferdig
