# Endringslogg – Gold Digger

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
