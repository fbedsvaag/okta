# Notater til Claude

Det Claude har lært om å jobbe i dette prosjektet, og som ikke står andre
steder. Flyttet hit 21.12.2026 fra hukommelsen på én maskin, så det følger
med koden til en annen. Claude kan oppdatere fila fritt.

## Slik jobber vi

- **DESIGN.md er en guide, ikke en kontrakt.** Avvik er ofte bevisste og
  kan være forbedringer. Nevn dem nøytralt («står annerledes enn
  DESIGN.md: …»), ikke som feil. Skjermbilder fra Claude Design-lerretet
  er den beste referansen når de finnes.
- **Claude skriver ikke i SPEC.md**, bare foreslår. STATUS.md og
  ARBEIDSLISTE.md kan oppdateres fritt.
- **Én ting om gangen, en commit for hver.** Større runder gjøres på en
  egen gren og flettes inn i `main` når eieren sier fra.
- **Det som skal tegnes, tegnes i Claude Design først** (for eksempel
  33.3, felles handlingsliste for høyreklikk, ⋯ og ⌘K).

## Prøvebenken: appen i nettleser mot en dummybase

Appen kan prøves uten Tauri med `prove-app.html` (`src/prove-app.tsx`),
som sender SQL til en bro på `127.0.0.1:8799`. Broen ligger ikke i git og
lages på nytt i en midlertidig mappe hver gang:

- **Dummybase:** kopier `scripts/lag-testdata.ts` til den midlertidige
  mappa med absolutte importstier og `MAPPE` pekt dit. Lag en tom base
  ved å kjøre alle `src-tauri/migrations/*.sql` med `node:sqlite`, og
  kjør kopien med vitest (symlenk `node_modules`).
- **Kjør aldri `npm run testdata` direkte.** Skriptet i repoet skriver i
  den ekte arbeidsfila under
  `~/Library/Application Support/no.elevtracking.app/`.
- **Bro:** en liten node-server som svarer på `plugin:sql|select`
  (rader), `plugin:sql|execute` (`[changes, lastInsertRowid]`) og
  `transaksjon` (`{setninger}`), med `$1`-parametre som navngitte
  (`{"1": v}`).
- **Nettleser:** `npm i playwright-core` i den midlertidige mappa og
  `npx playwright-core install webkit`. Start `npx vite --port 1420` i
  repoet. `?naa=2026-12-17T10:30` setter klokka, `?dbfeil=1` viser
  skjermen for databasefeil.
- **Stopp vite etterpå.** Port 1420 er `strictPort` og blokkerer ellers
  `tauri dev`.
- React-advarselen «Cannot update a component while rendering» fra
  `Notat` dukker opp av og til i benken. Stakken går gjennom WebKits
  fjernstyring, og den er ikke gjenskapt i appen.

Det som er prøvd i benken, er ikke prøvd i den bygde appen. Si det i
rapporten.

## Interne versjoner (0.6.1 og senere)

`docs/release.md` beskriver en full release til kolleger. Versjonene
0.6.1–0.7.2 er laget enklere, som interne bygg for eierens egne maskiner:

1. Nytt nummer i `package.json`, `src-tauri/Cargo.toml` og
   `src-tauri/tauri.conf.json` (låsefilene følger med). Guidene og
   hjemmesiden røres ikke; de står på siste versjon til kolleger.
2. Kjør testene, commit «Versjon x.y.z» og push til `main`.
3. `npm run tauri build` (bare Apple Silicon, ikke `npm run dmg`).
4. Kopier dmg-en til `Okta-mac-arm64.dmg` og publiser:
   `gh release create vx.y.z Okta-mac-arm64.dmg --prerelease --title "Økta x.y.z (pre-release)" --notes "Intern bygg for Apple Silicon. …"`.
   Skriv i notatet om det er en ny migrasjon.

Bygget er ikke notarisert, så macOS kan gi en advarsel ved første åpning.
Windows-installeren bygges av GitHub når releasen publiseres.

## To maskiner

- Databasen ligger i `~/Library/Application Support/no.elevtracking.app/`
  og er aldri i git. Den flyttes for hånd, og brukes på én maskin om
  gangen.
- En base som er åpnet i en nyere versjon, kan ikke åpnes i en eldre.
  Ha samme versjon på begge maskinene.
