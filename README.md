# Gold Digger

Grave- og fysikkspill i Boulder Dash-tradisjonen. Først PWA for mobil/nett, senere port av motoren til Amiga 500 (A500 Mini).

## Kjør lokalt
```
python3 -m http.server 8000      # ES-moduler krever en webserver, ikke file://
# åpne http://localhost:8000
node --test tests/engine.test.mjs  # motortester
```

## Mappestruktur
```
index.html               UI-skall (HUD, brett, styrekors, info-dialog)
manifest.webmanifest     PWA
sw.js                    offline-cache (bytt CACHE ved ny versjon)
src/
  main.js                liming: tick-løkke med akkumulator, HUD, overlays
  engine/                REN LOGIKK – ingen DOM, ingen klokke, ingen tilfeldighet
    constants.js         celletyper, flagg, retninger, timing, poeng
    grid.js              Uint8Array-rutenett + ASCII-parser for brett
    physics.js           stepPhysics(): én tick
    game.js              liv, tid, poeng, brettbytte (tilstandsmaskin)
    levels.js            brett som tekst
  ui/
    renderer.js          Canvas 2D – leser tilstand, endrer den aldri
    controls.js          tastatur + touch → én retning per tick
tests/engine.test.mjs    node:test, kjører motoren uten nettleser
```

## Tick-motoren (kjernen)
1. Nullstill `F_MOVED` på alle celler.
2. Skann rad `rows-1 → 0`, kolonne `0 → cols-1`. Hopp over celler med `F_MOVED`.
3. Hver flytting setter `F_MOVED` på **målcellen**.

Hvorfor: flytting mot høyre (rulling, dytting) og oppover (spiller) havner i celler som ennå ikke er skannet. Uten flagget ville de blitt behandlet en gang til i samme tick («teleportering»). Testen `ruller mot høyre flyttes ikke to ganger i samme tick` feiler hvis flagget fjernes.

Konsekvenser av bunn-og-opp-skann (bevisste valg):
- En stabel som mister underlaget faller samlet som én kolonne.
- Spilleren skannes før steinen over seg, så du rekker å gå unna en stein som begynner å falle.
- Graver du rett ned under en stein og stopper, følger steinen etter og knuser deg (klassisk Boulder Dash).

## Tyngdekraft på spilleren (fra 0.3.0)
Slås på per brett med `playerGravity: true`. Spillerens tilstand ligger i spilltilstanden (`climbing`, `hang`, `playerFalling`, `fallRows`), ikke i cellene – det finnes bare én spiller.
- Fall 1 rute/tick uten styring, aldri dødelig (fallskjerm).
- Hopp opptil `JUMP_HEIGHT` (2) ruter opp i tomrom, heng `JUMP_HANG_TICKS` ticks, sidelengs = opp på kant.
- Graving oppover gir stige (`climbing`), som forsvinner ved sidelengs bevegelse.
- Knusing: fallende stein over spiller knuser bare når spilleren ikke selv faller.

## Sitter fast (fra 0.4.0)
`engine/stuck.js` gjør et bredde-først-søk over posisjoner spilleren kan nå når verden står stille. Finnes det ingenting å grave, dytte eller gå ut gjennom, teller `stuckTicks` opp, og etter `STUCK_TICKS` mister han et liv.

## Myk animasjon
Fysikken går i hele ruter (7 ticks/s). Rendereren interpolerer mellom forrige og nåværende posisjon med `alpha = akkumulator / tick-tid`, så alt glir. Stein/gull som flyttet seg har retningen i `aux` og `F_MOVED` satt.

## Feilrapport og avspilling (fra 0.6.0)
Spillet tar opp input per tick (`engine/replay.js`). (i) → «Lag feilrapport» gir en kode `GD1-…`.
```
npm run replay -- "GD1-..."            # sammendrag og brettet til slutt
npm run replay -- "GD1-..." --at 120   # brettet ved tick 120
npm run replay -- "GD1-..." --trace    # én linje per tick
```

## Jordtyper i brettene
`tools/strata.mjs` fordeler grus og leire i vanlig jord (lag og lommer, fast frø):
```
npm run strata -- 1 25 15 7    # brett 1, 25 % grus, 15 % leire, frø 7 → skriver ny map-tekst
```

## Farer og tidsgrense
```
npm run hazards -- 1 3     # brett 1, frø 3: steiner over gull, løse steiner, fallfeller
npm run route -- 1 13      # anslått ticks for en effektiv runde med krav 13 gull
```

## Lyd
`ui/sound.js` lager alle effekter med Web Audio ut fra motorens hendelser (`events`, `act`). På Amiga kan de samme hendelsene trigge Paula-samples.

## Amiga-porten
Motoren er skrevet bevisst «C-aktig»: flate byte-arrayer, bare heltall, ingen allokering i tick, ingen closures i fysikken. `physics.js` kan oversettes nesten linje for linje til C (VBCC/GCC m68k) eller assembler. Brett-teksten blir `dc.b`/`INCBIN`. Renderer og kontroller skrives på nytt for Amiga (blitter + joystick), motoren gjenbrukes.
