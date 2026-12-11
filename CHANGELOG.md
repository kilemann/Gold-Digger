# Endringslogg – Gold Digger

## 0.10.0 – 2026-12-11
Brettene er gjort vanskeligere (for god tid, for lett gull, for få trusler).
- **Gullkrav:** brett 1 13 av 15 (fra 8), brett 2 22 av 25 (fra 20) – de farlige klumpene må også hentes.
- **Tid:** brett 1 85 s (fra 170), brett 2 80 s (fra 230). Satt til ca. 3,5 × en idealisert rute beregnet med nytt verktøy `tools/route.mjs` (korteste vei via nærmeste gull, leire teller dobbelt).
- **Flere farer** lagt inn med nytt verktøy `tools/hazards.mjs` (fast frø 3):
  - steiner rett over det meste av gullet som ikke allerede hadde det,
  - ca. 40 ekstra løse steiner per brett, noen i stabler,
  - 3 fallfeller per brett: 2×2 hulrom med jordtak og en stein over taket.
- Verktøyet rører ikke gåtene (tunnelen, murboksene, pyramiden, hulen med koppen, diamantplassene) eller startområdet, og sjekker med motoren at ingenting nytt raser ved start.
- Farten er uendret (7 ticks/s).

## 0.9.0 – 2026-12-08
- **Mer grus og leire:** begge brett har nå ca. 60 % vanlig jord, 25 % grus og 15 % leire (målt av all gravbar jord). Leire ligger som liggende lag (linser), grus som lommer – ikke som spredte prikker.
- Nytt verktøy `tools/strata.mjs` (`npm run strata -- <brett> <grus%> <leire%> <frø>`) som fordeler jordtypene. Fast frø gir alltid samme resultat (brett 1: frø 7, brett 2: frø 11). Rører bare vanlig jord, holder området rundt startpunktet fritt og legger aldri grus over tomrom (så ingenting raser ved start).
- Gåtene er urørt: tunnelen med hullene og alle diamantplassene.
- **Blåleire:** leira er nå blågrå i stedet for rødbrun, fordi den lignet for mye på murvegger (som ikke kan graves).
- Mer tid fordi leire tar dobbelt så lang tid å grave: brett 1 170 s (fra 150), brett 2 230 s (fra 200).
- Feilrapporter fra tidligere versjoner gir varsel om at brettet er endret.

## 0.8.0 – 2026-12-07
- **Statistikk som venter på deg:** etter død og fullført brett vises først bare et kort varsel («Knust!», «Brett fullført!») så eksplosjonen/utgangen synes. Når pausen er over, kommer et statistikkort (gull, diamanter, unnslapp, liv igjen / tidsbonus, poeng) som står til du trykker. Trykk de første 0,7 s ignoreres, så et tastetrykk fra spillet ikke hopper over det.
- Nytt forsøk på samme brett starter rett etter trykket (ingen ekstra intro). Nytt brett viser fortsatt introen. Siste liv går rett til «Game over», som også viser poeng.
- **Leire** (`c`, rødbrun med striper): hard jord som må hakkes 2 ganger. Første hakk gir sprekk som blir værende. Graving oppover i leire gir stige som vanlig.
- **Grus** (`s`, gul og kornete): løs jord som raser 1 rute per tick ned i tomrom. Ruller ikke, ingenting ruller av den, og den knuser ikke – den legger seg oppå deg og fyller ruta når du går. Graves som jord.
- Brett 1: leirlag i rad 6, gruslomme over nedre del. Brett 2: leire over hulen (lengre vei ned til diamanten i koppen), grushaug til høyre.
- Rettet: steinen som skulle ligge over diamanten i murboksen (brett 1) lå i rad 6. Nå ligger begge steinene over diamanten, med test.
- Egne smuler, lyder og grafikk for leire og grus. Motoren melder `digType` og tidsbonus (`lastBonus`).
- 71 motortester (8 nye).

## 0.7.0 – 2026-12-07
- **Diamanter** (ny celletype `T_DIAMOND`, tegn `D`): faller, ruller og knuser som gull, gir 100 poeng, teller ikke mot gullkravet. Egen glitrende tegning, blå «+100», egen lyd og vibrasjon. HUD viser Diamant x/y, og «Brett fullført» viser hvor mange du fant.
  - Brett 1 (2): innerst i tunnelen – to steiner må dyttes ned i hull i gulvet i riktig rekkefølge (nye hull i rad 11) – og inne i murboksen under to steiner.
  - Brett 2 (3): på toppen av steinpyramiden, i murkoppen i hulen (fall inn, gå unna steinene, hopp 2 ut) og under steinsøylen til høyre.
- **Unnslapp-poeng:** 5 poeng («Puh! +5») når noe som allerede faller, faller ned i ruta du nettopp gikk ut av. Ikke for steiner som lå i ro, og ikke mens du selv faller. Antallet vises ved fullført brett.
- **Vibrasjon** (`ui/haptics.js`): styrekors, gull, diamant, unnslapp, knusing og fullført brett. Kan skrus av i (i) → Innstillinger, sammen med lyd. iPhone-nettlesere støtter ikke vibrasjon – det står da i innstillingene.
- Tunnelen i brett 1 kunne ikke fullføres før (steinen ble sittende fast mot gull) – nå løsbar.
- Feilrapporter fra 0.6.0 for brett 1 og 2 spilles av med varsel om at brettet er endret.
- 63 motortester (8 nye, blant annet at tunnelgåten kan løses).

## 0.6.0 – 2026-12-06
- **Feilrapport:** spillet tar opp input per tick for de 3 siste forsøkene (`engine/replay.js`). I (i)-dialogen: «Lag feilrapport» gir en kort kode (`GD1-…`) som kan kopieres eller deles. Fordi motoren er deterministisk, spilles den av nøyaktig likt.
- «Spill av en kode» i samme dialog viser opptaket i spillet (merket «Avspilling»).
- `node tools/replay.mjs "GD1-…"` spiller av uten nettleser (`--at N` viser brettet ved tick N, `--trace` én linje per tick). Varsler hvis brettet er endret siden opptaket (hash).
- **Lyd:** syntetiske effekter med Web Audio, ingen lydfiler: graving, gull, dytting, landende stein, eksplosjon, hopp, fallskjerm, landing, utgang åpner, brett fullført, død, game over og tikk de siste 10 sekundene. Knapp oppe til høyre og tasten M slår lyden av/på (huskes).
- Motoren teller forsøk (`attempt`), brukes av opptaket.
- 55 motortester (4 nye for opptak og rapport).

## 0.5.0 – 2026-12-06
- **Hopp opptil 2 ruter** (`JUMP_HEIGHT = 2`): spilleren stiger 1 rute per tick til 2 ruter eller tak, og henger så 2 ticks. Sidelengs mens han stiger eller henger = opp på en kant i begge høyder. NED avbryter hoppet. Løser at man ble sittende nederst i en tom sjakt man hadde gravd selv.
- «Sitter fast»-sjekken regner med begge hopphøydene.
- 51 motortester (hopptestene skrevet om for 2 ruter, nye for tak, kanter og tomme sjakter).

## 0.4.0 – 2026-12-06
- **Sitter fast = mister et liv:** ny `engine/stuck.js`. Når verden står helt stille og ingen posisjon spilleren kan nå (gå, falle, hoppe 1, stige) har noe å grave, en stein å dytte eller en åpen utgang, mister han et liv etter 2 s («Sitter fast!»). Søket er bevisst rausere enn spillet, så det dreper aldri noen som kunne kommet seg ut. Kjørt mot 400 tilfeldige spill uten feilaktige dommer.
- **Myk bevegelse:** spiller, steiner og gull glir mellom rutene i stedet for å hoppe (interpolasjon mellom ticks, `alpha`). Kameraet følger den myke posisjonen. Jord spilleren graver seg inn i smuldrer bort. Fysikken er uendret – fortsatt 7 ticks/s og helt deterministisk.
- Motoren lagrer flytteretning for stein/gull i `aux` når de flytter seg (kun for animasjon).
- **Zoom:** 4 nivåer (8, 11, 15 rader eller hele brettet), standard 11 rader. Knapper +/− oppe til høyre på brettet, tastene +/− eller musehjul. Valget huskes i nettleseren.
- 45 motortester (11 nye).

## 0.3.0 – 2026-12-05
Tyngdekraft på spilleren.
- Nytt valg per brett: `playerGravity: true` (på i begge testbrettene). Med `false` virker alt som før.
- Fall: 1 rute per tick, ingen styring mens han faller. Fallskjerm – fall er aldri dødelig. Skjermen folder seg ut etter 1 rute.
- Hopp (endret til 2 ruter i 0.5.0): opp i tomrom = 1 rute opp, henger 2 ticks. Sidelengs i den tiden = opp på kanten. NED = slipp. Maks 1 rute.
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
