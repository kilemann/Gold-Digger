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
    hint: 'Det haster, og nesten alt gullet trengs. Steiner ligger over gullet og over skjulte hulrom. Blåleire (blågrå) må hakkes to ganger, grus (gul) raser.',
    time: 85,        // sekunder – ca. 3,5 × en idealisert rute (tools/route.mjs)
    required: 13,    // av 15 gull før utgangen åpner
    playerGravity: true, // tyngdekraft på spilleren (hopp 1 rute, stige ved graving opp, fallskjerm)
    map: [
      '########################################',
      '#P......ssssso...ccos.s...o*sssssssss..#',
      '#......sss...o.....*sos...***cccccoccco#',
      '#.......cc   .  ......s...ssss...o.o..*#',
      '#..*soo.cc   c  cccco.o...ssoss......o.#',
      '#..soos...   c  ccccoccc..sssss...  .W.#',
      '#.ssssss............c  ccccccccccc  ...#',
      '#..oo.oooo...o.......  ....oss.........#',
      '#..o..*.c*cccccc............o..........#',
      '#WWWWWWWWWWWWWcccWWWWWWWWWWWWWWWWWWWWWW#',
      '#s   o   o    ...    o        *  o    D#',
      '#WWWWWWWWWWWWW...WWWWWWWWWW WWWWWWWW WW#',
      '#sssossss.................ssss.........#',
      '#ss.*soss..o...........s..ssssosso.o...#',
      '#...sssoss.o......o....socssssssss....c#',
      '#...sssosssssssWWWoWWWWss....o..oo.  ..#',
      '#......*.ssssssW..D..*Wsss.o.o...*.  ..#',
      '#.........osss.W.WWWWWWssss.....sssscoc#',
      '#.........o.sss........sscccccooccoscco#',
      '#...o.......o.ooo..ssss.occcccccc.o....#',
      '#...o..o....ccco.......c*cocc.......X.o#',
      '########################################',
    ],
  },
  {
    name: 'Testbrett 2 – Kjedereaksjon',
    hint: 'Pyramider, tårn og gull under steiner – og du trenger nesten alt. Tre diamanter er godt gjemt. Grav forsiktig – alt henger sammen.',
    time: 80,
    required: 22,    // av 25
    playerGravity: true,
    map: [
      '########################################',
      '#P.....os.....cooDoocc......*o*o*sss...#',
      '#....c.os.....ooooooo..s..o.ooooososs..#',
      '#......os.o..ooooooooo.ss...WWWWWos....#',
      '#....oso..o..WWWWWWWWWs.s.cccc..ssss...#',
      '#o.sooso......ooooo..sssosccccssss.sso.#',
      '#...sso.....ccccccccccs.ccc....sss.ss.c#',
      '#...o.*.....         ..  ....cssssoss..#',
      '#..o..o.....  W   W  ..  .   .osssc*...#',
      '#..oo.o.o...  W D W  .cccc * cosos.....#',
      '#.....o.....  WWWWW  .....   .ssss...os#',
      '#..  cooccc.         ...oo........sssos#',
      '#o.  .*o...sssccccccc...cccccccc.ssssss#',
      '#...cccosssssososss.WWWWccWWWWss.ss...o#',
      '#.ooooooooooo..sss..Wsss.s...Wss...o.ss#',
      '#.***********.sosso.Wssssss..Wss...o..s#',
      '#............ssos...Wssss*...W.s...o...#',
      '#.....coccoccc...  cWWWWWWWWWW.ss..*...#',
      '#ccccc...so......  ............ss..D...#',
      '#.o.o.o.oso..o.occccccc........ss.sss..#',
      '#o*.*.*.*s*..o.o..o.....occccc..ssssX..#',
      '########################################',
    ],
  },
];
