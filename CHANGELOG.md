# Endringslogg – Gold Digger

## 0.3.0 – 2026-12-05
Tyngdekraft på spilleren.
- Nytt valg per brett: `playerGravity: true` (på i begge testbrettene). Med `false` virker alt som før.
- Fall: 1 rute per tick, ingen styring mens han faller. Fallskjerm – fall er aldri dødelig. Skjermen folder seg ut etter 1 rute.
- Hopp: opp i tomrom = 1 rute opp, henger 2 ticks. Sidelengs i den tiden = opp på kanten. NED = slipp. Maks 1 rute.
- Stige: graving oppover i jord/gull gir stige i egen sjakt – ingen fall. Kan klatre ned igjen. Stigen forsvinner ved bevegelse eller graving sidelengs, og ved graving ned i jord.
- Dytting krever fast grunn (ikke fra stige eller i lufta).
- Fallende stein knuser ikke en spiller som selv faller; bare hvis han blir stående når han lander (han kan gå unna i landings-ticken).
- «Gi opp» (knapp og R) erstatter «Restart»: starter brettet på nytt og koster ett liv – for blindveier.
- Nye animasjoner: fallskjerm med striper og snorer, hopp med trukne bein, heng med arm opp, klatring på trestige som tegnes ned gjennom sjakta.
- Testbrett 2: lukket boks fylt med jord, så man ikke kan bli sittende fast i den.
- 34 motortester (17 nye for tyngdekraft, hopp, stige og knuseregler).

## 0.2.0 – 2026-12-04
Animert gruvearbeider.
- Ny figur (`ui/miner.js`): gul hjelm med lykt og lyskjegle, skjegg, rutete skjorte, overall med lomme, støvler og hakke. Tegnes som vektorgrafikk, skarp i alle størrelser.
- Hakker når jord graves bort (løft → slag → tilbake, retning følger graveretningen opp/ned/sidelengs), med jordsmuler som spruter bakover.
- Plukker gull: klumpen hopper ned i lomma, glimt og «+10» flyter opp. Lomma glimter og buler litt mer jo mer gull du har.
- Lener seg fram og skjelver litt mens han presser mot en stein, går med skritt, puster og blunker når han står stille.
- Motoren melder hva spilleren gjorde hver tick (`act`/`actDir`: gå, grave, gull, dytte, presse, blokkert). Ren data, påvirker ikke fysikken – kan brukes til lyd senere og på Amiga.
- Spilleren tegnes i eget lag over brettet, så hakka kan svinge utenfor sin egen rute.
- Ny motortest for handlingene (17 tester).

## 0.1.0 – 2026-12-04
Første spillbare prototype (Steg 1: kjernemotor).
- Ren spillmotor uten DOM-avhengigheter: `engine/constants.js`, `grid.js`, `physics.js`, `game.js`, `levels.js`.
- Rutenett 40 × 22 lagret som tre flate `Uint8Array` (type, flagg, aux).
- Deterministisk tick-motor, 7 ticks/s, skann nedenfra og opp / venstre mot høyre, `F_MOVED` mot dobbel-oppdatering.
- Fysikk: fall, knusing (kun fallende objekter), rulling av stein/gull/murvegg (venstre først), dytting sidelengs med 1 tick forsinkelse.
- Regler: gull-krav åpner utgang, tidsgrense, 3 liv, poeng + tidsbonus, eksplosjon 3×3 ved knusing.
- 2 testbrett: «Grunnkurs» og «Kjedereaksjon».
- Canvas-renderer med flis-cache, kamera som følger spilleren på små skjermer, rød ring + fartsstriper på fallende objekter, flagg-visning (F).
- Kontroller: piltaster/WASD, styrekors med gli-støtte, tap-buffer mellom ticks.
- PWA: manifest + service worker (offline).
- 16 motortester (`node --test tests/engine.test.mjs`).
