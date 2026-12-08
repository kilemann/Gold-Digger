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
    hint: 'Grav, hopp og klatr. Blåleire (blågrå) må hakkes to ganger, grus (gul) raser. Dytt steiner ned i hullene i tunnelen – innerst venter en diamant.',
    time: 170,       // sekunder (økt fra 150 i 0.9.0: mer leire gir tregere graving)
    required: 8,     // gull før utgangen åpner
    playerGravity: true, // tyngdekraft på spilleren (hopp 1 rute, stige ved graving opp, fallskjerm)
    map: [
      '########################################',
      '#P......ssssso...ccos.s....*sssssssss..#',
      '#......sss...o.....*sss...***ccccccccc.#',
      '#.......cc   .  ......s...ssss........*#',
      '#..*s...cc   c  cccc..s...sssss......o.#',
      '#..ssss...   c  cccccccc..sssss......W.#',
      '#.ssssss............ccccccccccccccc....#',
      '#..s..oooo.................sss.........#',
      '#.....*.c*cccccc............s..........#',
      '#WWWWWWWWWWWWWcccWWWWWWWWWWWWWWWWWWWWWW#',
      '#s   o   o    ...    o        *  o    D#',
      '#WWWWWWWWWWWWW...WWWWWWWWWW WWWWWWWW WW#',
      '#ssssssss.................ssss.........#',
      '#ss.*ssss..o...........s..ssssssss.....#',
      '#...ssssss........o....sccssssssss....c#',
      '#...sssssssssssWWWoWWWWss..............#',
      '#......*.ssssssW..D..*Wsss.......*.ss..#',
      '#.........ssss.W.WWWWWWssss.....ssssccc#',
      '#...........sss........sscccccccccssccc#',
      '#...........o.o.o..ssss..cccccccc.s....#',
      '#...........cccc.......c*cccc.......X..#',
      '########################################',
    ],
  },
  {
    name: 'Testbrett 2 – Kjedereaksjon',
    hint: 'Pyramider, tårn og gull under steiner. Tre diamanter er godt gjemt. Grav forsiktig – alt henger sammen.',
    time: 230,
    required: 20,
    playerGravity: true,
    map: [
      '########################################',
      '#P.....os.....cooDoocc......*o*o*sss...#',
      '#....c.os.....ooooooo..s....ooooossss..#',
      '#......os....ooooooooo.ss...WWWWWss....#',
      '#....sso.....WWWWWWWWWs.s.cccc..ssss...#',
      '#..sssso......ooooo..sssssccccssss.ss..#',
      '#...sss.....ccccccccccs.ccc....sss.ss.c#',
      '#.....*.....         ........csssscss..#',
      '#...........  W   W  .....   .ssssc*...#',
      '#.....o.....  W D W  .cccc * cssss.....#',
      '#.....o.....  WWWWW  .....   .ssss...ss#',
      '#...ccocccc.         ...oo........sssss#',
      '#.....*....sssccccccc...cccccccc.ssssss#',
      '#...ccc.sssssss.sss.WWWWccWWWWss.ss...s#',
      '#.ooooooooooo..sss..Wsss.s...Wss...o.ss#',
      '#.***********.s.sss.Wssssss..Wss...o..s#',
      '#............ssss...Wssss*...W.s...o...#',
      '#.....cccccccc.....cWWWWWWWWWW.ss..*...#',
      '#ccccc...s.....................ss..D...#',
      '#.o.o.o.oso....cccccccc........ss.sss..#',
      '#.*.*.*.*s*..............ccccc..ssssX..#',
      '########################################',
    ],
  },
];
