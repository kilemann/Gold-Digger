// Gold Digger – brettdata
// Hvert brett er ren tekst, én streng per rad, nøyaktig COLS tegn bred.
// Tegn:  # stål   W murvegg (avrundet)   . jord   (mellomrom) tom
//        o stein  * gull                 P spiller   X utgang
// Formatet er lett å konvertere til en byte-tabell (INCBIN/dc.b) for Amiga.

export const COLS = 40;
export const ROWS = 22;

export const LEVELS = [
  {
    name: 'Testbrett 1 – Grunnkurs',
    hint: 'Grav, hopp og klatr. Leire (rødlig) må hakkes to ganger, grus (gul) raser. Dytt steiner ned i hullene i tunnelen – innerst venter en diamant.',
    time: 150,       // sekunder
    required: 8,     // gull før utgangen åpner
    playerGravity: true, // tyngdekraft på spilleren (hopp 1 rute, stige ved graving opp, fallskjerm)
    map: [
      '########################################',
      '#P...........o.....o.......*...........#',
      '#............o.....*......***..........#',
      '#.........   .  ......................*#',
      '#..*......   .  .....................o.#',
      '#.........   .  .....................W.#',
      '#...................ccccccccccccccc....#',
      '#.....oooo.............................#',
      '#.....*..*.............................#',
      '#WWWWWWWWWWWWW...WWWWWWWWWWWWWWWWWWWWWW#',
      '#.   o   o    ...    o        *  o    D#',
      '#WWWWWWWWWWWWW...WWWWWWWWWW WWWWWWWW WW#',
      '#......................................#',
      '#...*......o..............ssssssss.....#',
      '#.................o.......ssssssss.....#',
      '#..............WWWoWWWW................#',
      '#......*.......W..D..*W..........*.....#',
      '#..............W.WWWWWW................#',
      '#......................................#',
      '#...........o.o.o......................#',
      '#.......................*...........X..#',
      '########################################',
    ],
  },
  {
    name: 'Testbrett 2 – Kjedereaksjon',
    hint: 'Pyramider, tårn og gull under steiner. Tre diamanter er godt gjemt. Grav forsiktig – alt henger sammen.',
    time: 200,
    required: 20,
    playerGravity: true,
    map: [
      '########################################',
      '#P.....o.......ooDoo........*o*o*......#',
      '#......o......ooooooo.......ooooo......#',
      '#......o.....ooooooooo......WWWWW......#',
      '#......o.....WWWWWWWWW.................#',
      '#......o......ooooo....................#',
      '#...........cccccccccc.................#',
      '#.....*.....         .........ssss.....#',
      '#...........  W   W  .....   .ssss.*...#',
      '#.....o.....  W D W  ..... * .ssss.....#',
      '#.....o.....  WWWWW  .....   .ssss.....#',
      '#.....o.....         ...oo.............#',
      '#.....*................................#',
      '#...................WWWW..WWWW.........#',
      '#.ooooooooooo.......W........W.....o...#',
      '#.***********.......W........W.....o...#',
      '#...................W....*...W.....o...#',
      '#...................WWWWWWWWWW.....*...#',
      '#..................................D...#',
      '#.o.o.o.o.o............................#',
      '#.*.*.*.*.*.........................X..#',
      '########################################',
    ],
  },
];
