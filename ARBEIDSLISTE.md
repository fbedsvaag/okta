# Økta — arbeidsliste

Prioritert rekkefølge. Punktene er de samme som i forbedringslista, bare
sortert etter hva som blokkerer hva, og hva som koster hva.

Kryss av underveis. Legg nye punkter nederst i riktig bolk, ikke øverst.

---

## 0. Blokkerende

- [x] **Sletting av skoleår låser appen.** Fikset i datalaget: `slettSkolear`
  flytter selv pekeren, `hentAktivtSkolear` faller tilbake på nyeste
  gjenværende år og rydder pekeren når det ikke er noen igjen. Baser som
  allerede har den døde pekeren repareres ved neste oppstart. `aktivt_skolear`
  var den eneste innstillingen som peker på en rad — resten er tall, stier og
  kolonnevalg. 8 tester i `skolear.test.ts`.

Dette er ikke en irritasjon. Det er en database som kan bli utilgjengelig,
og det finnes allerede baser med den døde pekeren i seg.

- [x] **Uleselig database låser appen.** Når den valgte basen ikke kan åpnes,
  viser Økta bare «Databasen svarte ikke som forventet» og feilteksten, uten
  knapp, meny eller vei ut. Sett 08.12 på MBP14 etter formatering: v0.6.0
  åpnet en base fra en nyere bygg og stoppet på `migration 41 was previously
  applied but is missing in the resolved migrations`. Feilskjermen må minst
  ha: velg en annen database, start med en ny tom base, og vis fila i Finder.
  Fila som feilet skal ikke røres. Gjenkjenn «basen er nyere enn appen» og si
  det i klartekst: «Denne databasen er laget med en nyere versjon av Økta.
  Oppdater appen.» Kritisk før betaen.
  Gjort 10.12 (`skjermer/Databasefeil.tsx`): Prøv igjen, Vis i Finder,
  sikkerhetskopiene med Åpne, Velg en annen database og Start med en tom
  base. Fila som feilet røres ikke før du velger noe, og legges da i
  backup-mappa (`for-gjenoppretting-…`) som ved en vanlig gjenoppretting.
  Feilen fra sqlx står under Detaljer. Ikke prøvd i en bygget app.

## 1. Layout — én ordentlig runde

Dashbordet som flytter seg og kalenderen som ikke er fast er samme problem.
Det er forsøkt lappet mange ganger uten å løse seg.

- [x] **Finn årsaken før du fikser.** Årsaken var ikke rammene — flex-kjeden
  og rullesonene var allerede riktige etter de tretten forsøkene, og det er
  én rullesone per skjerm. Høyden ble regnet nedenfra og opp: hvert element
  som burde vært en fast ramme brukte `min-height` (et gulv, ikke en høyde),
  og listene inni ble rendret uten tak.
- [x] Dashbordet står fast fra «dagens økt» og ned. Fire kilder fikset:
  Ukelinje regnet høyde fra antall overlappende økter, Forrigelogg viste
  fritekst uten lengdegrense, «Neste økter» dukket opp og forsvant, og
  paddingen i App.tsx var ulik med og uten sidepanel. Årsoversikten henter
  nå alle fire tallene samlet — én reflow ved åpning i stedet for fire.
- [x] Kalenderen har fast cellehøyde, regnet ut fra bredden på
  månedskortene i stedet for en hardkodet verdi. Økter som ikke får plass
  vises som «+n til» som kan klikkes.

## 2. Billige fikser

Hver av disse er under en time og fjerner daglig friksjon.

- [x] Riktig timetelling per fag. Feilen var at økter datert utenfor
  skoleåret ble talt med — to SAM3045-økter i august ga faget 126 timer
  der 120 hører til året. Rettet i alle tre stedene som regner timer.
- [x] Batch-slett økter. Avkrysning per rad, «merk alle», handlingslinje
  med antall og sum timer.
- [x] Batch-slett elever. Bekreftelsen teller opp skåringer,
  vurderingsresultater og oppfølging for hele utvalget, på tvers av år.
- [x] Høyreklikk på økt: rediger, slett. Kontekstmenyen er en
  felleskomponent, så elevtabellen og kalenderen kan bruke den senere.
- [x] Lim inn liste i formatet `navn; klasse`. Var allerede bygget hele
  veien — parser, forhåndsvisning og import. La til test på det siste
  leddet, som manglet dekning.
- [x] Kopier-knapp til Teams. Kopierer øktas elevrettede tekst: fagkode,
  når, tema og agenda. Plan og øktlogg går aldri ut, som i §8.1.
- [x] Generell hendelse i skoleruta med egen tag. Trengte ingen migrasjon —
  `fridag.type` er TEXT uten CHECK, så det holdt med en fjerde verdi.
- [x] **Knytt en vurdering til økta den ble holdt i.** Gjort 30.09:
  automatisk på fristdagen, for hånd fra begge panelene, migrasjon 015.
  Opprinnelig punkt: `vurdering.okt_id`
  finnes og leses av øktlistas Vurdering-kolonne, men ingenting skriver
  den — alle vurderinger i basen har den tom. I dag virker koblingen bare
  implisitt, ved at fristen tilfeldigvis er samme dato som økta. Trengs
  for «prøve i en vanlig time». MERK at muntlige vurderinger nå er
  dekket på en annen måte, gjennom `samtaledag.vurdering_id`.

## 3. Mentorelever — grunnmur ✱ ferdig

Låste opp Samtaletrekkeren. Klassekart bygges standalone først, og
integreres senere.

- [x] Mentorgruppe som undergruppe av en klasse. Flagg på elev_klasse
  (migrasjon 010), så gruppa følger skoleåret av seg selv.
- [x] Elever kan legges inn som mentorelever uten å være i noe fag.
  Gjennomgangen viste at bare importen faktisk stoppet — elevoversikt,
  filtre, elevside og duplikatgjenkjenning håndterte dem allerede.
- [x] Kontaktmøte med mentorelev: dekkes av møteloggen under.
- [x] Bygg §4.7 møtelogg (migrasjon 011). elev.notat migrert inn som
      første rad, datert elev.endret. Migreringen skriver før den
      tømmer, og tømmer bare det som faktisk ble kopiert.
- [x] Rydd §3.5 og §5.4. §3.5 beskriver nå elevnotat, §5.4 er fjernet.
      Tabellen oppfolging står igjen tom og uten kallsteder — kan
      slippes i en senere migrasjon når møteloggen har vært i bruk.
- [x] Elevpanelet er redigerbart: navn, klasse, mentorelev og fag.
      Heatmap, vurderingsresultater og elevkode er bevisst lesevisning —
      de føres der de hører hjemme.
- [x] «+ Legg til elev» tar alle feltene i én operasjon, og lagrer ikke
      før både fornavn og etternavn er fylt.

## 4. Store funksjoner

Tas én om gangen, etter at 0–3 er gjort. Rekkefølgen under er eierens
prioritering fra 30.09.

- [x] **Utskrift og eksport av årsplan.** Utskriften kuttet alt etter første
  side. Nå: ett fag per ark, med kompetansemål, faglærer, rom, timeregnskap,
  fritekst, og uke/dato/tema/lekse/vurdering. PDF, Word, markdown og CSV.
- [x] **Vurdering over flere økter, og trekkeren i øktene.** Gjort 30.09.
  Trekkeren fordeler elevene på avkryssede økter i faget.
- [x] **`⌘K` — søk på elev og økt.** Gjort 30.09, med alias på fag.

- [ ] **Visuell oppstramming.** Steg 1 gjort 21.09. Steg 2 påbegynt 30.09:
  DESIGN.md skrevet om, menyen på én rad, Elever bruker bredden og navn
  brekker ikke, uka på forsiden er en kalender med bla, Fag har samme
  bredde som resten. Gjenstår: Vurderinger og Innstillinger med ekte data,
  og det som står under «Ikke bygget ennå» i DESIGN.md. Opprinnelig: Neste: en ryddigere og
  strammere toppmeny — eieren synes det er for mange lister der. DESIGN.md
  må oppdateres til å beskrive serif-overskriftene og det som faktisk er
  valgt.
  **05.10: erstattet av §5 under.** Redesignrunden la ny retning;
  DESIGN.md er skrevet om etter den.

- [x] **Samtaletrekkeren.** Bygget i seks deler, §4.10. Migrasjon 012 og
  013, egen fane pluss inngang fra muntlige vurderinger. Notater fra
  samtalen havner i elevens møtelogg og ses begge veier. Samtaledager
  vises i kalenderen, på «I dag» og i timeregnskapet — mentorsamtaler
  som egen linje uten måltall. Gjenstår: å vise hvilken oppgave eleven
  fikk under selve vurderingen — gjort, gjennom en vurderingsvelger i
  samtaleoppsettet.
- [x] Ukesvisning av økter — tegnet 05.10, se §5.9.
- [x] **Elevbilder fra InSchool-PDF.** Bygget 30.09 (migrasjon 021), testet mot en ekte utskrift. Les den
  utskrevne klasselista (én–to sider PDF med navn og bilde) lokalt i appen:
  navnene blir klasseliste gjennom lim-inn-flyten (§7, duplikatsjekk og
  forhåndsvisning), og bildet til hver elev klippes ut og legges på
  elevkortet. Bildene gjøres sort-hvite med svak posterisering og lilla
  overlegg, i Økta-looken — kornet er en del av poenget. Vurderinger før
  bygging:
  - PDF-lesing uten nettverk: pdf.js lagt inn i appen, ikke fra CDN.
  - Hvis PDF-en har tekstlag: navn og bilder har posisjoner, og paret
    finnes ved nærhet. Hvis den er et skannet bilde: krever lokal OCR
    (tesseract, tungt) — sjekk en ekte fil først.
  - Egen tabell `elevbilde` (UUID, stempler, soft delete), bildet som BLOB
    eller fil i appmappa. Følger sikkerhetskopien.
  - Personvern: bildene går aldri ut — ikke i CalDAV, eksport eller arkiv
    (§1, §8). Sletting av elev tar bildet med.
  - Trenger en ekte (anonymisert) InSchool-utskrift å bygge mot.
- [x] AND/OR i filtrering av elever. Flere fag kan velges, med bryter
  mellom «har alle» og «minst ett».

## 5. Redesign fra lerretet (05.10)

Alt er tegnet i Claude Design-lerretet «Økta — redesign» og beskrevet i
DESIGN.md. Rekkefølgen er valgt så hvert steg kan bygges, testes og
committes alene, og så det som alt annet bygger på kommer først.

**Før du starter:** les DESIGN.md i sin helhet. (Forslaget til ny §13 er
tatt inn i SPEC.md 13.10.)

- [x] **5.1 Skrift.** Legg Geist (300/400/500/600, latin + latin-ext) i
  `public/fonts/` med OFL-lisensen, og bytt `--font-sans`. Sjekk at `tnum`
  virker. Fjern Fira, Fira Condensed og `--font-display` (Georgia).
  Overskrifter over 24 px får Light. Seksjonsoverskrifter med versaler blir
  vanlig skrift.
- [x] **5.2 Former og trafikklys.** Nye radier (4/6/10/22). Trafikklyset
  helfylt overalt (skåringsliste, heatmap, tegnforklaring) — én endring i
  `Ikon`/`farger.ts` hvis det er gjort riktig. Ny `Fagfirkant`-komponent i
  `felles.tsx`, og bytt ut alle fargestreker i venstremarg.
- [x] **5.3 Sidemeny.** Erstatt menyraden med sidemeny (DESIGN §6), med
  G-snarveier. Hovedflaten som ark med 10 px radius.
- [x] **5.4 Glass.** Fargeteppe i vinduet, glass på sidemeny, verktøylinje,
  ⌘K og kontekstmeny (DESIGN §7). Innstilling `glass` (på/av) i
  `innstilling`-tabellen, og `prefers-reduced-transparency` overstyrer.
  Mørke verdier.
- [x] **5.5 Paletter.** Seks paletter som `data-palett` på `:root`, lys og
  mørk. Velges i Utseende med forhåndsvisning. Fargeteppet følger paletten.
- [x] **5.6 I dag.** Dagens økter med tid i egen kolonne og fagfirkant på
  linje med tittelen. Notat fra forrige økt sammenleggbart. Fjern setningen
  over. Valget om sammenlagt huskes som de andre bolkene.
- [x] **5.7 Skåring.** Fjern symbol+tekst-kolonnen. Notat fra denne økta i
  egen kolonne på raden; N åpner feltet i raden. Plottet viser valgt verdi
  i full styrke. Raden holder 28 px.
- [x] **5.8 Økter og perioder.** Fjern periodevisningen og pensel/viskelær.
  Perioden blir merkelapp på raden, radene fargelegges ikke. Periodene øverst
  blir filtre. Marker rader + P setter periode. Sjekk
  `periode-fargelegg.test.ts` — testene for pensel kan gå, logikken for å
  sette periode på mange økter skal bestå.
- [x] **5.9 Kalender.** Måned: helligdager som egen type i `fridag.type`
  (`helligdag`, ingen migrasjon trengs — kolonnen har ingen CHECK) med egen
  tone, og årsheatmap i høyre kolonne. Uke: ny visning med heldagsrad,
  valgt-økt-panel og timer per fag.
- [x] **5.10 Elevkort.** Notater og møtelogg som tidslinje (gjenbruk
  `ui/Tidslinje.tsx` fra fagkortet).
- [x] **5.11 Innstillinger.** Venstremeny med grupper. Generelt får
  tekststørrelse (Mindre / Vanlig / Større → `--tekst-skala`). Utseende får
  glass og paletter. Del oppsett kommer i 5.13.
- [x] **5.12 Oppsettveiviser.** Fire steg + Ferdig, større tekst,
  «Fortsett senere», duplikatspørsmål med angre. Første steg har plass til
  oppsettfil, men knappen kan vente til 5.13.
- [ ] **5.13 Oppsettfil.** Spec og oppskrift i `docs/oppsettfil.md`.
  Spec-teksten må godkjennes inn i SPEC.md før koden skrives.
- [x] **5.14 Logo — Bolk med glass** (valgt 05.10). Kildene ligger i
  `src/assets/logo-glass.svg` (mørk, appikon), `logo-glass-lys.svg` og
  `logo-glass-tonet.svg`. Erstatt `logo.svg` og `logo-lys.svg` med dem.
  Oppdater `Merke` i `src/ui/logo.tsx` til de nye formene (plate x/y 40,
  rx 215; felt rx 44/40; lys variant har felt i aksenten) — glasskantene
  kan droppes under 32 px, der de bare blir grums. `scripts/lag-ikoner.mjs`
  må lære gjennomsiktighet og kantlinje for å tegne glasset; alternativt
  tegnes bare plate og felt der, uten glass. Kjør skriptet og sjekk
  ikonet i Dock. Kommentaren i `logo.tsx` om fargestreken i venstremarg er
  utdatert — feltene finnes igjen i fagfirkanten og heatmapet.
- [x] **5.15 Samtaletrekkeren.** Samme oppbygning som før (§4.10), strammet
  opp etter DESIGN §10: planlagte trekninger i sidemenyen, eksport i
  verktøylinja, oppsettet i én kolonne med blokker (modus, vurdering,
  samtalene, temaer, samtaledager med kapasitet, historikk, Generer + låser),
  kapasitetsvarsel som navngir hvem som mangler plass, og timeplanen med
  dagen i Light-overskrift. Oppgavenummer som liten rute i temafargen.
  «Møtte ikke» og lås som ikonknapper på raden.

## 6. Avvik etter §5 (06.10)

Det som står igjen fra DESIGN.md etter redesignet. Listet i STATUS.md
05.10. Samme arbeidsmåte: ett punkt, test, commit.

- [ ] **6.1 Verktøylinja på alle skjermene.** Bruk `ui/Verktoylinje.tsx`
  overalt, slik samtaletrekkeren gjør: skjermnavn til venstre, skjermens
  egne knapper til høyre, i glasskapselen. Ingen verktøylinje inni arket.
- [ ] **6.2 Skåringsskjermens høyre kolonne.** Forrige økt, plan, øktlogg
  og taster i en kolonne til høyre for elevlista (DESIGN §10), i stedet for
  feltene øverst i kortet. Lista holder fortsatt 28 px.
- [ ] **6.3 Innstillinger: resten som rader.** Skoleår, Skalaer,
  Sikkerhetskopi, Personvern, Del oppsett og de tre sjeldne sidene får
  samme radoppsett som Generelt og Utseende: etikett til venstre, kontroll
  og hjelpetekst til høyre. Sikkerhetskopi får den grønne statusboksen.
- [ ] **6.4 Samtaledager i ukevisningen.** Som timeplan i dagkolonna:
  elevene med klokkeslett, pause og lunsj, «+ n til» når det ikke får
  plass. Heldagsraden beholder bare vurderingen.
- [ ] **6.5 Bevegelse.** Bryteren På / Dempet / Av i Utseende, med
  `prefers-reduced-motion` som utgangspunkt. Stagger og FLIP kan vente.

## 7. Fra runde 6 i lerretet (06.10)

- [ ] **7.1 Sidemeny med undermeny (A).** Fjern «Fag i år» og «Planlagte
  trekninger» som faste bolker. Fagene blir undermeny under Økter (⌘0–9),
  trekningene under Samtaler. Åpen under aktiv skjerm, ruller ut ved hover
  ellers (DESIGN §6). Tynn strek foran, innrykk på markeringen.
- [ ] **7.2 Samtaler-oversikt.** Klikk på «Samtaler» gir en side med
  Planlagt · Utkast · Gjennomført: fag, datoer, plasser/elever, status.
- [ ] **7.3 Øktlista.** Kolonnene Uke · Dato · Tid · Tema · Periode ·
  Vurdering. Mellomrom (eller klikk) folder ut en rask titt under raden.
  Utseendet er erstattet av **9.1** (variant F).
- [ ] **7.4 Rediger i verktøylinja.** «Rediger fag» i Økter når et fag er
  valgt, «Rediger» på en trekning i Samtaler.
- [ ] **7.5 I dag.** Romnummer under hver økt i uka, i liten grå skrift.
  «↵ åpne økta» som hint på dagens økter.
- [ ] **7.6 Elevbilder overalt** der elevnavn står (DESIGN §6). Felles
  komponent med bilde eller plassholder i fast størrelse, så radhøyden aldri
  endres. Plassholderen er erstattet av **9.7** (illustrasjon, ikke initialer).

## 8. Klassekart og gruppegenerator (06.10)

Spec i SPEC §4.11, oppskrift i `docs/klassekart.md` del B. Tegnet i
lerretet runde 7; markupen ligger i `docs/lerret/`. Bygges i én bolk, men
ett steg og én commit om gangen.

- [ ] **8.1 Data** — migrasjon 024, `data/klassekart.ts`, tester.
- [ ] **8.2 Kjønn på eleven** — valgfritt felt, aldri i eksport. Gjettes ved
  import (9.8), velges på elevkortet.
- [ ] **8.3 Fordelingen** — `data/fordeling.ts`, ren funksjon med frø, tester.
- [ ] **8.4 Rom-editoren** — maler, dra inn, rutenett, roter/dupliser/slett.
- [ ] **8.5 Plasser** — lås, dra, ikke til stede, panelet, Stokk, Bruk, og
  Del-menyen: Skriv ut (⌘P), Lagre som PDF, Kopier som bilde (PNG, ⌘C),
  Lagre som PNG, Kopier som liste. Personvernlinja nederst i menyen.
- [ ] **8.6 Grupper** — antall, kort, dra, navn, Stokk, Teams, utskrift.
- [ ] **8.7 Sidemeny og oversikt** — Klassekart (G K) med kartene som undermeny.

## 9. Fra runde 8–10 i lerretet (06.10)

Tegnet i lerretet (`docs/lerret/`: `Utfolding`, `MenyA`, `Main`, `OktArk`,
`Import`). DESIGN.md §6, §7 og §10 er oppdatert. Ett punkt og én commit om
gangen, i denne rekkefølgen.

- [ ] **9.1 Utfoldet økt = variant F.** To spalter: Dato · Tid · Rom ·
  Vurdering til venstre, Plan og Fra forrige økt til høyre. Nederst en
  tonet stripe (#ece9f3) med «↑↓ neste økt · mellomrom lukk · Åpne økta ↵»
  samlet til høyre. Raden og feltet henger sammen (radius 8 8 0 0 / 0 0 8 8).
- [ ] **9.2 Vurderinger i øktlista.** Økt med vurdering får et ikon på
  16 × 16 i gull (#c9922e) foran tittelen: snakkeboble = muntlig,
  blyant = skriftlig (egne SVG-er, ikke emoji). Ikonet henger ut i
  mellomrommet foran Tema-kolonnen, så alle titler starter på samme linje.
  Gyllen strek (inset 3 px) til venstre på raden og feltet, svak gylden
  grunn (#fdf8ee) på lukkede rader, tittel i 600. Vurderingskolonnen viser
  bare typen («Muntlig», «Skriftlig»), ikke temaet. I feltet:
  «Vurdering — Åpne i *Samtaler* →» (skjermnavn i kursiv).
- [ ] **9.3 Uka på I dag.** Tidsakse til venstre (09, 10 …; timen nærmest
  nå skjules). Nå-strek: tykk lilla med prikk i dagens kolonne, tynn over
  resten av uka, klokkeslettet i aksen. Tiden som har gått i dag tegnes
  med fagfargene dempet (`backdrop-filter: saturate(.35)` + svakt lyst slør),
  ikke grått. Oppdateres hvert minutt.
- [ ] **9.4 Dagens økter viser fagkoden**, ikke fagnavnet:
  «MFL2 · Rom 214 · Markedsmiks».
- [ ] **9.5 Logg under Gjøremål.** «Logg · n fullført siste 14 dager»,
  sammenleggbar. Gruppert per dag, gjennomstreket tekst, hvem/fag, klokkeslett.
  Avkrysset nå havner øverst med «Angre». Eldre står i arkivet og på
  elevkortet. Ingen ny tabell: bruker `lukket`-tidspunktet på notatet (§3.5).
- [ ] **9.6 Økta som ark.** «Åpne økta» (fra I dag, øktlista, kalenderen)
  åpner økta som et ark over skjermen du står på, ikke som full skjerm.
  Samme matte glass og inngang som notatvinduet. Esc lukker (alt lagres
  fortløpende), ⌘↵ = Ferdig. Topp: fagfirkant, kode i fagfarge, tittel i
  Light 28 px, «Pågår · n min igjen» med rolig puls (av ved redusert
  bevegelse), naturlig dato · tid · rom · periode. Over lista:
  «n av 28 skåret» med tynn fremdriftslinje. Høyre spalte: Fra forrige økt,
  Plan med avkrysning, Øktlogg. Taster i en stripe nederst (som 9.1).
  Radhøyde 38 px med 28 px bilde (bestemt av eieren 06.10). Lista ruller
  og følger markøren.
  **Bevegelse:** markøren er én flate som glir til neste elev (translateY,
  340 ms, `cubic-bezier(.34,1.32,.5,1)` — en S-kurve med lite overskudd).
  Trafikklyset som settes «popper» (skala .4 → 1.18 → 1, 380 ms,
  `cubic-bezier(.34,1.56,.64,1)`). Av ved redusert bevegelse.
- [ ] **9.7 Plassholder for elevbilde.** Uten bilde: liten illustrasjon av
  jente, gutt eller nøytral (etter `elev.kjonn`) i palettens farger
  (`--pal`, `--pal-lys`, `--pal-mid`), så den følger fargevalget i
  Utseende. Én komponent, `ui/Elevbilde.tsx`, overalt.
- [ ] **9.8 Kjønn gjettes ved import.** SSBs navnestatistikk følger appen
  som en liten lokal tabell (fornavn → andel jenter). ≥ 95 % ett kjønn =
  gjettet; ellers tomt («Velg»). Ny kolonne i forhåndsvisningen: stiplet
  pille = gjettet, fylt = bekreftet, gul «Velg» = brukes om begge. Klikk
  bytter Jente → Gutt → Ikke satt. «Bekreft alle gjettede». Elever som
  finnes fra før beholder sitt. Telling øverst («3 må velges · 8 gjettet»).
  Krever `elev.kjonn_kilde` (`gjettet` | `satt`) i migrasjon 024.
  **Navnelista:** et lite skript (`scripts/hent_navn.py`, kjøres av eieren,
  ikke av appen) henter SSBs åpne navnestatistikk (fornavn med antall
  jenter og gutter) og skriver `src/data/fornavn.json` (fornavn → andel
  jenter, bare navn med ≥ 50 bærere). Fila committes. Appen gjør ingen
  nettverkskall. **«Om» i Innstillinger** får linja «Kjønn gjettes fra
  fornavn med navnestatistikk fra Statistisk sentralbyrå (SSB), CC BY 4.0.»
- [ ] **9.10 S-kurven overalt** (DESIGN §8, lerretet `Bevegelse`):
  `--ease-sprett` som token i `ui/bevegelse.ts`; sidemeny, brytere,
  liste-markører, undermeny og Stokk på nytt (FLIP).
- [ ] **9.11 Elevkortet som ark i stabel** (lerretet `ElevArk`). Åpnes over
  økta eller lista og glir inn fra høyre; det bak skaleres litt ned.
  Identitet: bilde/plassholder 76 px, navn Light 32 px, «Mentorelev»-pille,
  år · klasse · fag med firkant, fjorårets linje i grått. **Kjønn som
  bryter** Jente | Gutt | Ikke satt; gjettet = stiplet tommel og «Gjettet fra
  fornavnet ved import. Klikk for å bekrefte.». Bekreftet kjønn skjules; det vises
  igjen bare i **redigeringsmodus** («Rediger ⌘E» i verktøylinja → «Ferdig»),
  der også navnet får stiplet strek. I år | Alle år. Over spaltene: **«Innsats gjennom året»** i
  full bredde — én linje per fag, kvadratiske ruter (8 px, radius 2),
  aug–jun på én linje, uke for uke i felles kolonner (19 px per uke) så
  fagene står under hverandre; kommende økter som tomme ruter med tynn kant,
  inneværende måned uthevet. Venstre: vurderinger per fag (med ikon; kommende muntlig med
  gyllen strek og «Åpne i *Samtaler* →»), så notater og møtelogg med filter.
  Høyre: «Åpent for <fornavn>» (oppfølginger), Klassekart (plass, sidemann,
  låst, «Kan ikke sitte med:»), fravær i år («Fraværende i 3 av 24 økter»). Personvernlinje på én linje i bunnen av arket.
  Verktøylinja: «Rediger ⌘E» og «⋯». Menyen bak ⋯: Nytt notat (N), Ny
  møtelogg (M), Legg til i fag…, Legg til bilde…, Mentorelev av/på, Bytt
  klasse…, Slå sammen med… (§4.3), Eksporter elevens data (⇧⌘E, innsyn §6),
  og i rødt: Ta ut av <fag>, Slett eleven… (spør alltid).
- [ ] **9.9 Glass på arkene:** notatvindu, samtalenotat og økta får
  `blur(22px)` i stedet for 1,5 px — teksten bak skinte gjennom.

## 10. Etter første kjøring (07.10) ✱ ferdig

Eieren har kjørt appen. Disse er feil eller mangler i det som er bygd, og
skal rettes før noe nytt. Start appen (`npm run tauri dev`) og se på hver
skjerm mot `docs/lerret/` — ikke bare tester.

- [x] **10.1 Animasjonene ved åpning.** Ark, elevkort, ⌘K og menyer
  «spretter» og skjermen blinker når de åpnes; lukking er fin. Sannsynlig
  årsak: elementet monteres i sluttilstand og animerer fra en tilstand det
  aldri hadde (eller `backdrop-filter` slås på midt i overgangen). Montér i
  starttilstand, la én frame gå (`requestAnimationFrame`), så overgang til
  slutt. Uskarpheten skal være på fra første frame, ikke tones inn.
- [x] **10.2 Valgt rad i ⌘K er nesten usynlig.** Valgt treff har hvit flate,
  men teksten blir lys grå (se skjermbilde: «Per Pålsen» i blek tekst).
  Valgt rad skal ha full tekstfarge og aksentflate `rgba(74,61,125,.12)`,
  ikke svakere enn de andre.
- [x] **10.3 Hover med glass og S-kurve.** Én markør-flate som glir (DESIGN §8,
  `--ease-sprett`, 220 ms) mellom punktene ved hover — i sidemenyen, i
  ⋯-menyer og kontekstmenyer, Del-menyen og Innstillinger-lista. Flaten er
  glass (`rgba(255,255,255,.55)`, `backdrop-filter: blur(12px) saturate(160%)`,
  lys innerkant). Den glir fra forrige punkt, ikke tones inn på hvert.
- [x] **10.4 Glass mangler flere steder.** Gå gjennom DESIGN §7 skjerm for
  skjerm: verktøylinja i alle ark, ⌘K, menyer, sidemenyen, arkene. Det som
  står som glass i DESIGN skal være glass når glass er på.
- [x] **10.5 Kjønn vises ikke.** Elevkortet viser bryteren bare når kjønn er
  gjettet eller i redigering, så elever uten kjønn (alle som fantes før 024)
  får aldri valget. Vis bryteren også når `kjonn` er tom, med teksten
  «Ikke satt — velg for at klassekartet kan blande». Lim inn: sjekk at
  kolonnen og gjettingen faktisk kjøres også for InSchool-PDF.
- [x] **10.6 Zoom.** ⌘+ og ⌘− gjør alt større og mindre, ⌘0 tilbake til 100 %
  (Tauri: `webview.setZoom`, trinn 80–90–100–110–125–150 %). Valget huskes.
  Står også i Vis-menyen.
- [x] **10.7 Økter › Kalender › Måned ruller.** Månedene står under hverandre
  i én lang liste; rulling går fram og tilbake gjennom skoleåret, og
  månedsnavnet øverst følger med. Skoleåret til høyre markerer måneden som
  er synlig, og klikk der ruller dit.

## 11. Fra runde 13 i lerretet (07.10) ✱ ferdig

Tegnet i lerretet runde 13: `Elever`, `Fagside`, `OktSkar`, `OktPlan`
(i `docs/lerret/`).

- [x] **11.1 Elever-oversikten.** Verktøylinje med søk, «Lim inn liste»,
  «Ny elev». Gruppering som bryter: Klasse | Fag | Alfabetisk. Filter-piller
  for fag og Mentorelever. Rad 46 px: bilde 30 px, **fornavn** + etternavn,
  M-merke for mentorelev, klasse, fag med fagfirkant, innsats siste 10 som
  små ruter, fravær i prosent av fagets timer med en liten stolpe mot
  10 %-grensen (høyeste fag; gul fra 7,5 %, rød over 10 %; verktøytips med
  timer), rød prikk når eleven glipper.
  Ingen avkrysningsbokser og ingen innebygd skjema nederst; redigering skjer
  i elevkortet. Glidende hover-markør (10.3). Klikk åpner elevkortet.
- [x] **11.2 Fagsiden.** Ny fane **Oversikt** i Økter når et fag er valgt:
  Oversikt | Økter | Kalender. Innhold: fagnavn (Light 32), klasser, antall
  elever, rom, tider og Udir-lenke. Kort: Timer (gjort av årstimetall,
  stolpe per periode, «i rute / bak»), Neste økter, Kommende vurderinger.
  «Klassen, økt for økt»: heatmap elever × siste 16 økter, sortert etter
  snitt (uten fraværskolonne). «Elevene nå»: Går godt / Trenger oppfølging
  (siste 6 økter) og Mye fravær. Kompetansemål: hvert mål med en ruterad
  (økter som dekker det, planlagt vs gjort) og Dekket / Påbegynt / Ikke ennå.
  Logg: øktloggene som tidslinje, med fordelingen av skåringene per økt.
- [x] **11.3 Økta har to moduser i samme ark.** Bryter øverst til høyre:
  **Skåring og logg** | **Planlegging**. Fra I dag (og når økta pågår eller
  er ferdig) åpner den i Skåring og logg; fra Økter (fram i tid) i
  Planlegging. Tidligere økter åpnes i Skåring og logg.
- [x] **11.4 Skåring: trafikklyset til venstre** for bilde og navn, så blikket
  ikke må hoppe. Rad: markør · trafikklys · bilde · navn · klasse · notat.
- [x] **11.5 Planlegging.** Dato, tid, rom, periode, vurdering (knytt til);
  lekse og agenda til elevene; Plan (sjekkliste med varighet og sum mot
  øktas lengde, dra for å flytte); **Kompetansemål i økta**: fagets mål med
  avkrysning, periodens mål markert med prikk, valgte mål i full farge.
  Høyre: fra forrige økt, «Følg opp i økta» (røde på rad, borte sist,
  åpne oppfølginger), hvor i perioden økta ligger. Tastestripe:
  ⌘← / ⌘→ forrige og neste økt, ⇥ neste felt.

- [x] **11.6 Årsplanen som PDF** (lerretet `ArsplanPdf1–3`, SPEC §4.9): egen
  utskriftsvisning, A4. Side 1: logo, «Årsplan · skoleåret …», sist
  oppdatert; fagkode i fagfarge og fagnavn Light 38 px; faglærer, rom, tid
  til høyre; timeboks «140 av 140 timer · n økter · hele timetallet i
  læreplanen er dekket» med stolpe per periode; «Om faget i år» og
  nummererte kompetansemål med «(hentet fra udir.no/lk20/<kode>)» som
  lenke. Tabell: Uke · Dag · Dato (høyrejustert) · Tema · Lekse · Vurdering;
  periodeoverskrift med prikk, uker, økter, timer og «Mål …»; vurderinger
  med gullikon i egen marg og tonet rad; ferier i kursiv. Neste sider: smal
  topplinje, «<periode> fortsetter». Bunnlinje: «Årsplan <fag> · skoleåret
  <år>» og «Side n av N». Leses i svart-hvitt.

- [x] **11.7 Fravær mot 10 %-grensen.** Fravær regnes i timer: summen av
  varigheten på øktene eleven er «ikke i økta», mot 10 % av fagets
  årstimetall (140 t → 14 t). Fagsiden: bolken «Fravær mot 10 %-grensen» med
  stolpe mot grensen, timer, og merket «Halvveis» (≥ 50 %, gul), «Nær
  grensen» (≥ 75 %, gul) og «Over grensen» (> 100 %, rød). Elever-lista viser prosent (høyeste fag).
  Elevkortet («Fravær i år») har én rad per fag: fagfirkant, kode, prosent,
  stolpe mot grensen, «9 av 24 økter · 15,8 t» og merket. Fotnote: «Udokumentert fravær over 10 % av timene i faget
  kan gi IV. InSchool er fasit; her regnes «ikke i økta».» Appen skiller
  ikke dokumentert fra udokumentert fravær.

**Tegnes i neste runde** (ikke bygg før det er tegnet):
- Elever: merke flere elever og endre fag, klasse eller mentor på alle
  samtidig, eller slette. Bestillingen står i `docs/bestilling-masseredigering.md`.
- Klassekart: farge per gruppe; lag plasser fra gruppene (gruppene sitter
  samlet); logg over tidligere kart for klassen.
- Vurderinger: kalendervisning med bare vurderingene.

## 12. Innsats over tid (13.10)

- [x] **12.1 Ny bolk «Innsats over tid» på I dag** (lerretet `InnsatsTid`),
  erstatter prikkene. Én rad per fag: fagfirkant, kode og navn til venstre.
  I midten én søyle per skoleuke for hele året (aug–jun, felles kolonner for
  alle fag): 100 % stablet andel grønn / gul / rød / fravær fra bunnen,
  14 × 52 px, 1 px mellomrom mellom delene, 3 px avrundet topp. Uker som
  kommer: tom søyle med tynn kant. Ferie: kort strek. Denne uka: lilla strek
  under. Til høyre: andel grønn siste 4 uker (Light 24 px) og endringen i
  prosentpoeng mot de fire ukene før (rød ved nedgang). Månedsnavn under,
  inneværende uthevet. Forklaring for fargene øverst til høyre (Grønn, Gul, Rød, Fravær). Hover på en
  søyle: mørk tooltip med «FAG · uke n», «3 økter · 72 skåringer» og tallene
  per farge; de andre søylene dempes. Klikk: åpner ukas økter. Ingen
  forklarende tekst under bolken – den skal forklare seg selv.
  *Gjort:* bolken går over hele bredden under de to kolonnene; søylene
  krymper under 14 px når vinduet er smalt. Forklaringen sier «Ikke i økta»
  som lerretet og resten av appen. Andelen grønn regnes uten «ikke i økta»
  (CLAUDE.md regel 5), lerretet tok den med i nevneren.

## 13. Beta 0.3.0 (13.10)

Målet er tilbakemelding på kjernefunksjonene fra kolleger. Pynt venter.

- [x] **13.1 «Gi tilbakemelding» nederst i sidemenyen**, over Innstillinger,
  samme stil som Innstillinger-raden. Klikk: kopierer én linje til
  utklippstavla, `Økta 0.3.0 · macOS 15.1 · Skjerm: Elevkort`, viser en
  kort bekreftelse («Kopiert. Lim inn i første felt.») og åpner skjemaet i
  standardnettleseren (Tauri opener). Skjermnavnet er skjermen man står på,
  aldri en elev, et fag-tema eller annet innhold. Lenka ligger som én
  konstant i `src/tilbakemelding.ts`; er den tom, skjules raden. Appen gjør
  ingen nettverkskall selv – nettleseren åpner lenka.
- [x] **13.2 Testheftet i dmg-en.** `docs/guide/betatest.html` skrives ut
  til PDF i `scripts/lag-dmg.sh` som guiden, og legges i dmg-vinduet ved
  siden av `guide_read_me.pdf`, sammen med
  `docs/guide/oppdiktet-klasseliste-1STA-1STB.pdf` (oppdiktet InSchool-PDF med
  22 elever og CC0-figurer; testet mot `lesInschool`, gir ENG1007, 22 elever,
  22 bilder).
- [x] **13.3 Versjon 0.3.0** i `package.json`, `src-tauri/tauri.conf.json`,
  `guide_read_me.html` og `betatest.html`. Release som pre-release på
  GitHub (`gh release create v0.3.0 … --prerelease --title "Økta 0.3.0 beta"`),
  se `docs/release.md`.
- Skjemaets spørsmål: `docs/beta/skjema.md`.

## 14. Windows (13.10)

Fredrik har ingen Windows-maskin. Alt bygges på GitHub Actions og testes av
betabrukere. Derfor: små, trygge endringer, og ingenting som bare kan
sjekkes ved å se på en Windows-skjerm uten at det står i en test.

- [x] **14.1 Bygg på GitHub Actions.** `.github/workflows/windows.yml` med
  `tauri-apps/tauri-action` på `windows-latest`. Kjøres når en release
  publiseres (`release: published`) og manuelt (`workflow_dispatch`).
  Laster NSIS-installeren (`.exe`) opp til den samme releasen; ingen MSI.
  `bundle.windows.nsis.installMode: "currentUser"`, så det ikke trengs
  admin, og `webviewInstallMode: downloadBootstrapper`. Mac bygges fortsatt
  lokalt med `npm run dmg`. Repoet er offentlig, så Actions er gratis.
- [x] **14.2 Hurtigtaster.** Én hjelper i `src/ui/` som sier om
  modifikatortasten er trykket (`metaKey` på Mac, `ctrlKey` ellers) og
  hvilket tegn som vises (⌘ / Ctrl, ⇧ / Shift, ⌥ / Alt). Alle stedene som
  bruker `metaKey` eller viser ⌘ går gjennom den. Test for begge plattformer.
  Pass på at Ctrl-snarveiene ikke kolliderer med WebView2 (Ctrl+P, Ctrl+F,
  Ctrl+R, Ctrl+W): de skal fanges av appen, ikke nettleseren.
- [x] **14.3 Nøkkelringen.** `keyring` får `windows-native` i tillegg til
  `apple-native` (Windows legitimasjonsbehandling). Teksten «nøkkelringen»
  heter «Windows legitimasjonsbehandling» på Windows.
- [x] **14.4 .okta-filer.** På Windows kommer stien som argument, og et nytt
  dobbeltklikk starter en ny prosess. Bruk `tauri-plugin-single-instance`,
  send stien til vinduet som kjører, og gjenbruk `oppsettfil-apnet`.
- [x] **14.5 Stier og tekster.** Vis den faktiske datamappa (fra Tauri, ikke
  hardkodet `~/Library/…`) i Innstillinger. Advarselen om synkmapper skal på
  Windows nevne OneDrive spesielt: Dokumenter ligger ofte i OneDrive der.
  «Programmer», «Finder», «FileVault» og lignende får Windows-ord der de
  vises.
- [x] **14.6 Guide for Windows.** `docs/guide/guide_read_me_windows.html`
  fra Mac-guiden: last ned `.exe`, SmartScreen («Mer informasjon» →
  «Kjør likevel», fordi appen ikke er signert), BitLocker i stedet for
  FileVault, Ctrl i stedet for ⌘, ny versjon = kjør ny installer. Skrives ut
  til PDF og lastes opp til releasen sammen med `betatest.pdf` og den
  oppdiktede klasselista, så Windows-brukerne har hele startpakken.
- [x] **14.7 Røyktest uten Windows.** Actions-jobben kjører `npm test` og
  `cargo test` på Windows før bygget. README får en Windows-linje under
  Installer. I betaskjemaet legges «Mac eller Windows?» til som første
  spørsmål.

## 15. Øktkortet og kalendertitler (14.10, lerret runde 15)

Svar på `docs/bestilling-oktkort.md`. Lerretene er fasit: `OktPlanNy`,
`OktLive` og `KalenderTitler` i `docs/lerret/`. Prøv dem i nettleseren;
de er interaktive.

- [ ] **15.1 Titler i kalenderen (måned).** Hver økt er en brikke i to
  linjer: fagkode (fagfargen, 600) og klokkeslett (dempet) på første,
  tittelen på andre, inntil to linjer, så «…». Samme svake fagtone som før,
  radius 5. Hele «FAG · 08:30 · tittel» i verktøytipset. Mentorsamtaler som
  før, men på én linje. Dagens dato i aksentfarget merke. Gjelder også uke.
  **Vis og skjul fag:** en rad med fagbrikker øverst til høyre i kalenderen
  (HIS3 · NOR3 · REL3 · Mentorsamtaler), hver i sin fagtone med hake. Klikk
  skjuler faget (brikken blir hvit med tom boks); klikk igjen viser det.
  Valget huskes per skjerm og gjelder både Uke og Måned. Heatmapet til
  høyre følger det som vises.
- [ ] **15.2 Planlegging: aktiviteter.** Hver rad: ⋮⋮ (dra), starttid
  (regnet ut, dempet), tittel, minutter med − / + i steg på 5, og ▸ som
  folder ut beskrivelsen under raden. Lukket rad med beskrivelse viser
  første linje grått etter tittelen. Ingen avkrysning i planleggingen.
  «+ Aktivitet» og «+ Pause» under lista. ↵ lager ny aktivitet, ⌥↑↓ flytter.
- [ ] **15.3 Tidslinjen i planleggingen** står over lista: 48 px, ett felt
  per aktivitet med bredde etter minuttene, tittel og «30 min» inni. Nøytrale
  felt (`#efecf6`, kant `#e3ddf0`), valgt felt hvitt med aksentring. Pause
  skravert. Klokkeslett hvert kvarter under, og en strek ved øktas slutt.
  Går planen opp: «90 av 90 min · går opp». Luft: stiplet felt «Luft ·
  10 min». For mye: tidslinjen strekker seg forbi sluttstreken, og summen
  sier «10 min for mye» i vanlig blekk, uten rødt. **Dra i skillet mellom to bolker** flytter tid mellom dem i steg på 5:
  bolken til venstre blir lengre og den til høyre like mye kortere (minst
  5 min hver), så summen står fast. **Enden av siste bolk** har også et
  håndtak: dra mot venstre for å korte ned den siste og få luft, mot høyre
  for å fylle luften igjen (aldri forbi øktas slutt). Håndtakene er 16 px
  brede og synes når musa er over tidslinjen.
  **Pauser står fast:** et skille inntil en pause flytter tid mellom
  aktivitetene på hver side av pausen; pausen beholder lengden og flytter
  seg bare. Klikk på en pause velger den og åpner lengdevalget; mens den er
  valgt, endrer skillene på hver side pausen selv (pausen blir lengre,
  naboen kortere).
  **Stokk om:** dra en bolk sideveis på tidslinjen, eller ⋮⋮ i lista opp og
  ned, så bytter den plass med det den slippes over. Bolken løftes litt
  (hvit, aksentkant, skygge) mens den dras; de andre glir på plass. Et
  klikk uten å dra velger bare. ⌥↑↓ flytter med tastaturet.
  **Skal føles nøyaktig som dra og slipp i samtaletimeplanen** (DESIGN §8):
  løft samtaletimeplanens dra-logikk (`skjermer/samtaler/Timeplan.tsx`) ut i
  én felles mekanikk i `src/ui/` og bruk den her, både sideveis på
  tidslinjen og opp/ned i lista. Samme kort, samme 30 %-regel, samme 240 ms
  og samme glid på plass. Lerretet viser bare oppførselen, ikke følelsen;
  timeplanen er fasit for følelsen.
  Klikk på et felt velger raden. Summen i overskriften
  erstatter «1,5 t av 1,5 t».
  - **Lengde med ett klikk:** klikk på «30 min» i raden åpner et valg rett
    under: 5 · 10 · 15 · 20 · 30 · 45 · 60 min og «Resten av økta · N min»
    (det som får planen til å gå opp). − / + står fortsatt ved siden av.
  - **For lite tid:** en rolig linje under tidslinjen: «Planen er 10 min for
    lang. Økta slutter 10:00, så det siste rekker ikke.» med én knapp:
    «Trekk 10 min fra ‹lengste aktivitet›». Øktas lengde endres aldri
    herfra. Ingenting stoppes; planen kan lagres som den er.
- [ ] **15.4 Kompetansemål foldet sammen.** Bare valgte mål og periodens
  mål vises, med «Vis alle 17 ▾». Overskriften sier «1 valgt · ● periodens
  mål».
- [ ] **15.5 Faktaraden** (dato, tid, rom, periode, vurdering) på én linje
  med etiketter over, lekse og agenda i to kolonner under. Mindre plass,
  samme innhold.
- [ ] **15.6 Live tidslinje i skåringen** (valgt 14.10 kveld: loddrett tidslinje i
  høyre kolonne, lerretet `OktLiveVertikal`, i stedet for den vannrette
  stripa i `OktLive`). En stripe rett under arkhodet,
  over hele bredden, over elevlista: til venstre «Nå» og aktiviteten, i
  midten stripen (12 px) med felt per aktivitet, ferdige mørkere, den aktive
  med aksentkant og framdrift fylt inn, nå-markør i aksent med klokkeslettet
  under, strek ved slutt; til høyre «5 av 30 min» og «29 min igjen av økta»
  eller «6 min etter planen · 29 min igjen». Statusmerket i hodet sier
  «Pågår · 29 min igjen».
  - **Avkrysning går av seg selv:** når tida for en aktivitet er ute, krysses
    den av automatisk (lysere hake) og neste begynner. Læreren trenger ikke
    røre noe.
  - **Trenger mer tid:** den aktive raden har «+5 min». Da forlenges den, og
    resten flytter seg. Det som havner etter slutt, står tonet med kant og
    «6 min over slutt» eller «rekker ikke» i lista; øverst «6 min forlenget
    · siste går 6 min over». Aldri rødt.
  - **Ferdig før tida:** klikk avkrysningen på den aktive, så begynner neste
    med en gang (mørk hake).
  - **Før start:** hele planen tonet, ingen markør, «Starter om 12 min»
    og «Først: …».
  - **Etter slutt:** ingen markør, «Ferdig 10:00 · 3 av 4 aktiviteter
    krysset av» og «Skriv i øktloggen før du lukker».
  - **Uten plan:** tom stripe med nå-markør og tid igjen; i høyre kolonne en
    stiplet boks «Ingen plan for økta. Legg til aktivitet åpner Planlegging».
  - **Pause** er egen type: skravert, uten avkrysning, krysses av av seg selv
    når tida er gått.
  - Stripen oppdateres én gang i minuttet, **uten overgang**. Skåringen
    påvirkes ikke.
- [ ] **15.7 Planen i høyre kolonne i skåringen:** én rad per aktivitet med
  avkrysning (automatisk når tida er ute, eller ett klikk for ferdig før tida;
  tidspunktet lagres), tid til høyre (ferdig-klokkeslett,
  «25 min igjen» på den aktive, ellers fra–til). Den aktive er uthevet med
  svak aksentflate og en tynn framdriftsstrek.
- [ ] **15.8 Lagring.** Fortsatt lesbar markdown i `okt.plan`:
  `- [ ] Gruppearbeid: kildekritikk · 30 min`, beskrivelsen som innrykkede
  linjer under (fire mellomrom), og pause uten avkrysningsboks:
  `- Pause · 10 min`. Tidspunktet en aktivitet ble krysset av lagres som
  `- [x] Gjennomgang · 30 min · ferdig 09:16`, og en forlengelse som
  `· +5 min`. Eldre planer uten disse
  feltene leses som før. Plan og beskrivelse går aldri ut av appen.

- [ ] **15.9 Nedtrekksmenyen** (lerretet `Nedtrekk`). Én komponent,
  `Velger` i `src/ui/`, som erstatter alle 25 `<select>` i appen og deler
  glass, rader og markør med `Kontekstmeny`.
  - **Feltet:** 32 px, radius 7, hvitt med kant `#e3ddf0` (hover `#c9c2dd`).
    Valgt verdi med eventuell prikk eller fagfirkant, og en vinkelpil som
    snur seg (S-kurven) når menyen er åpen. Åpen: aksentkant 1,5 px og en
    svak aksentring. Tastaturfokus: tydelig ring. Kan ikke endres: halvt
    gjennomsiktig. Variant «stille» uten ramme for verktøylinjer og over
    lister.
  - **Menyen:** glass som de andre menyene (hvit 94 %, blur 22, radius 14,
    skygge), minst like bred som feltet, 6 px under. Kommer inn på 170 ms
    (litt ned og opp i skala fra .97); ingen animasjon med redusert
    bevegelse. Snur og åpner oppover når det ikke er plass under.
  - **Rader:** 30 px, hake i aksent foran det valgte (og 500 vekt), ikon
    (prikk, fagfirkant eller vurderingsikon), tekst og hint til høyre
    (uker, dato, snarvei). Grupper med små versaletiketter, skillelinjer,
    og en handling nederst i aksent («+ Ny periode …»). «Ingen …» står først
    i dempet farge.
  - **Markøren** er én flate som glir mellom radene med S-kurven, som i
    sidemenyen.
  - **Tastatur:** ↓/↵/mellomrom åpner, ↑↓ flytter, ↵ velger, esc lukker,
    bokstav hopper til første treff. Over åtte valg: søkefelt øverst som
    filtrerer mens man skriver.
  - Tilgjengelighet: `role="listbox"`/`option`, `aria-expanded`,
    `aria-activedescendant`. Windows: samme utseende.

- [ ] **15.10 Øktplan: Enkel | Full** (lerretet `OktPlanEnkel`). Valg under
  Innstillinger › Generelt, standard **Enkel**. Samme data i begge; bare
  visningen skifter, så man kan bytte fram og tilbake uten å miste noe.
  - **Enkel, planlegging:** en ren liste med tittel og minutter per linje
    («Film · 15 min» kan skrives rett inn), en tynn stolpe (6 px) uten tekst
    over lista og «90 av 90 min» i overskriften. Ingen dra i tidslinjen,
    ingen beskrivelser synlig, ingen egen pausetype (en linje som heter
    «Pause» er bare en linje). Kompetansemål foldet til én linje. Vurdering
    flyttes ut av faktaraden.
  - **Enkel, skåring:** én linje i stedet for tidslinjen: «Nå · Gruppearbeid:
    kildekritikk · 25 min igjen». Lista til høyre krysses av som før.
  - **Full:** som 15.2–15.7.
  - Beskrivelser skrevet i Full blir liggende i Enkel og vises igjen i Full.

## 16. Fra lerretet, runde 16 (19.10)

Tegningene ligger i `docs/lerret/`. Fila står i parentes.

- [ ] **16.1 Filter i skåret økt** (OktSkarFilter): Alle · Til stede · Borte
  over elevlista, tastene B og A. «Borte» viser en linje med antall og
  «Kopier navnene». Filteret huskes ikke mellom økter.
- [ ] **16.2 Periode med ett klikk i Økter-lista** (OktListeMasse): perioden er
  en brikke som åpner nedtrekksmenyen (samme komponent som 15.x). En økt uten
  periode viser «Velg periode» med stiplet kant.
- [ ] **16.3 Flere økter samtidig** (OktListeMasse): avkrysning per rad,
  ⇧-klikk velger et spenn, ⌘A alle, esc fjerner valget. Med noe valgt kommer
  en mørk linje nederst: Periode (P) · Tid og rom (T) · Lekse (L) ·
  Vurdering (V) · Flytt … · Slett · ✕. Klikker man perioden på en valgt rad,
  gjelder valget alle valgte. Alt kan angres (⌘Z) og bekreftes med en toast.
- [ ] **16.4 Bytt to økter** (OktBytt): dra i tittelen eller i ⋮⋮ og slipp på
  en annen økt. Datoene, tid og rom står; tema, agenda, plan, lekse, kladd,
  kompetansemål, periode og vurdering bytter plass. Draget starter først
  etter 4 px, så et klikk i tittelen fortsatt gir skrivemarkør. Plassen man
  drar fra viser «‹tema› havner her». Skårede økter ligger fast. ⌥↑ / ⌥↓
  bytter med økta over eller under. Angre med ⌘Z. Samme dragfølelse som
  samtaletrekkeren (DESIGN §8).
- [ ] **16.5 I dag-linje i Økter-lista** (OktListeMasse, OktBytt): mørk linje
  med prikk til venstre og «I dag · ons 14.10» til høyre, over dagens økt,
  samme uttrykk som nå-linja i uka på I dag. «I dag»-merket i temaet fjernes.
- [ ] **16.6 Agenda med avsnitt** (OktTekst): agenda blir et flerlinjet felt
  som vokser med teksten. Enter gir ny linje, ⌘↵ er fortsatt Ferdig.
  Avsnittene går ut i kalenderbeskrivelsen (CalDAV) som linjeskift.
- [ ] **16.7 Kladd i økta** (OktTekst): eget felt under agendaen, bare for
  læreren, går aldri ut (ikke kalender, ikke årsplan, ikke eksport). Dra i
  håndtaket under for å endre høyden (60–420 px, huskes per bruker), dobbelt-
  klikk tilpasser til teksten. Vises også i Skåring og logg. Ny kolonne
  `kladd` på økta; byttes med i 16.4.
- [ ] **16.8 Fravær tydeligere** (OktFravaer, variant B er valgt): den fjerde
  prikken blir mørk (#5f5a70) med hvitt kryss og en ring rundt; de tre
  trafikklysene dempes; navn og bilde blekes (bildet i gråtoner). Ingen
  «BORTE»-merkelapp, raden står der den står. «Ikke skåret ennå» har fire
  lyse prikker, så de to kan ikke forveksles.
- [ ] **16.9 Ny vurdering rett fra økta** (OktVurdering): Vurdering-velgeren
  i økta får «+ Ny vurdering i denne økta» (N) nederst. Det åpner et lite
  skjema: navn (fylt ut fra temaet, med form som prefiks), form (Muntlig ·
  Skriftlig · Praktisk · Annet), når (denne økta / over flere økter …),
  type (Underveis · Sluttvurdering). «Lag vurdering» oppretter vurderingen,
  knytter den til økta og viser en toast med Angre og «Åpne i Vurderinger».
  Kriterier og vekt redigeres under Vurderinger som før.

## 17. Ønsker fra bruk (19.10), uten egne tegninger

- [ ] **17.1 Flere fag i filteret** i kalenderen og i øktlista under Alle
  fag: fagbrikkene fra KalenderTitler, flere kan være på samtidig, valget
  huskes per visning.
- [ ] **17.2 Ikoner i nedtrekkslista** der de mangler, i samme stil som
  «Lang liste» (Nedtrekk).
- [x] **17.3 Endre fargen på et fag** i fagoppsettet: fargevelger med
  palettens fagfarger pluss egendefinert. Fargen følger med overalt.
  Tegning: `docs/lerret/Fagfarger.dc.html`. Bruk **nøyaktig disse 36 fargene**,
  i seks familier à seks (vises som rader med familienavn):
  - Jord: `#9a5a2c #b5703a #c9922e #a98b5d #7a4f2e #5e4632`
  - Bær: `#c0607a #a83f5f #d4708c #8e3b6b #b85c9e #e08a9a`
  - Skog: `#3d7a5a #2f9a8a #5b8c3a #7a9a3e #2e6b4f #4fa37a`
  - Hav: `#2e6a8e #3f6a95 #4f7ac0 #2b8fb8 #5aa3c9 #1f4f7a`
  - Skumring: `#7d6bb0 #4a3d7d #9584c8 #6a4fa0 #b07cc6 #58507a`
  - Klar: `#e0563b #f08a24 #e8b400 #1aa37a #1f8ae0 #d43d8c`
  Legg dem i `src/ui/farger.ts` som `FAGFARGER` (familie → liste), ikke spredt i komponenter.
  Farger som et annet fag i samme skoleår bruker, vises dempet (lav opasitet, «brukt av MFL2» i tooltip),
  men kan likevel velges. Nederst «Egen farge» (fargehjul / hex). Valgt farge får ring.
  Samme velger brukes i Innstillinger → Fag (23.4) og ved nytt fag. Fagfarger skal aldri være
  trafikklysfargene (#3f9d49, #d9a92f, #c04a3d) – egen farge som treffer dem, avvises med en kort forklaring.
- [ ] **17.4 Velge flere elever** i Elever, mest for å slette mange på en
  gang. Samme mønster som 16.3 (avkrysning, ⇧-klikk, linje nederst).
  Sletting bekreftes med antall og navn.
- [ ] **17.5 Standard pausetider per fag** i fagoppsettet (f.eks. 10 min etter
  45 min). Legges inn i planen når en ny økt lages; kan endres per økt.
- [ ] **17.6 Tellende minutter per økt** i fagoppsettet: en økt 08:30–11:45 er
  195 min, men skal kunne telle som 180 i timeregnskapet. Valgfritt felt;
  tomt betyr faktisk lengde. Gjelder Timer på fagsiden og årsplanen.
- [x] **17.7 Fagsøket i oppsettet**: søket mot Udir virker ikke for nye
  brukere. Finn feilen. Søk skal være standardvalget i oppsettet og stå
  øverst, med en tydelig tekst om at faginfo og kompetansemål hentes derfra.
  Ingen elevdata sendes med søket.
  Funnet 21.12: søket virket, men rangerte alfabetisk og viste 25 treff.
  «norsk» ga «Norsk 1. årstrinn» og tjuefire til, og ingen av norskfagene i
  videregående. Fagene i videregående kommer nå først, så korteste navn;
  alle ordene må finnes («vg3 norsk»). Søket sto alt øverst med teksten.
- [ ] **17.8 Spørsmål:** vises «borte sist» i «Følg opp i økta» alltid når
  en elev var borte forrige økt? Eieren vil beholde det.

## 18. Nøytral og klar for andre skoler (20.10)

- [ ] **18.1 Mentor heter kontaktlærer.** Alt brukeren ser bytter ord:
  Mentorsamtaler → Kontaktsamtaler, Mentorelev(er) → Kontaktelev(er),
  Mentorgruppa → Kontaktgruppa, «Ikke lenger mentorelev» → «Ikke lenger
  kontaktelev», MENTOR i kalenderen → KONTAKT. Gjelder også standardnavnet
  på CalDAV-kalenderen (f.eks. «kontaktsamtaler»), README, guiden og
  testdataene. Interne navn i kode og database (tabeller, kolonner,
  `kildeType: "mentorgruppe"`) kan stå, så ingen migrering trengs. En
  kalender brukeren allerede har satt opp, beholder navnet sitt.
- [x] **18.2 Ingen skolenavn.** Fjern BPG fra eksempler, tester og
  dokumentasjon (`docs/oppsettfil.md`, `oppsettfil.test.ts`,
  `docs/klassekart.md`). Bruk «Eksempelskolen».
  Gjort 21.12, også i Del med kollegaer. SPEC §8.2 har eksempelet ennå.
- [ ] **18.3 Hjemmeside** (Hjemmeside, lerret runde 17): en statisk side på
  GitHub Pages fra repoet, i `site/`. Nøytral, for lærere. Seksjoner: hero
  med nedlasting, fire tillitspunkter, skåring, planlegging, innsats over
  tid / midtveisvurdering, klassekart og grupper, tre fliser (kalenderstrøm,
  kontaktsamtaler, import), åtte små funksjoner, personvern (mørk), last ned
  (Mac/Windows, henter siste versjon fra GitHub Releases), spørsmål,
  avslutning. Skjermbildene tas fra appen med oppdiktede elever, aldri ekte
  data. Ingen sporing, ingen analyseskript, ingen fonter fra tredjepart (Geist
  legges ved).
- [ ] **18.4 Signering på Mac** (Apple Developer ID og notarisering), så
  advarselen ved første åpning forsvinner. Avventer eieren.

## 19. Ny elev og tilbakemeldinger fra kollegaer (20.10)

- [ ] **19.1 Ny elev** (ElevNy): glasskort under «+ Ny elev» (N). Stort
  navnefelt med initialer i en farget sirkel og fornavn/etternavn vist
  hver for seg. Tab flytter skillet («Anne Marie van der Berg»). Duplikat
  sjekkes mens man skriver: gul linje «X finnes allerede i 3STB · Åpne», og
  Lagre er av. Klasse som brikker (+ Ny klasse), fag som fargede brikker med
  hake (filterets fag er valgt fra start), Kontaktelev som bryter. ↵ lagrer
  og åpner elevkortet, ⇧↵ lagrer og tømmer feltet for neste. «Lagt til nå»
  viser dem som er laget. Ny rad glir inn i lista med et kort blink. Esc
  lukker. Erstatter dagens enkle felt.
- [ ] **19.2 Fast overskrift i Økter-lista.** Kolonneoverskriftene (uke,
  dato, dag, tid, tema, periode, vurdering) ligger alltid øverst når man
  scroller (sticky, med glassbakgrunn). Månedsoverskriften under følger med
  til neste måned tar over.
- [ ] **19.3 Smidigere markering av flere økter.** Klikk på en rad (ikke
  bare avkrysningen) velger den. ⇧-klikk velger alt mellom forrige og denne.
  ⌘-klikk legger til eller tar bort én. Dra over avkrysningene for å male
  et utvalg. Esc tømmer. Gjelder linja fra 16.3.
- [ ] **19.4 Ikke skåret betyr til stede, ikke sett** (avgjort 20.10). Ingen
  ny status og ingen ny tast. Læreren rekker ikke alltid å se alle, og en
  elev uten skåring var til stede, men ble ikke vurdert. Bare 0 (ikke i
  økta) teller som fravær. Ikke skåret teller ikke i innsatssnittet, og
  vises som tom rute i heatmap og elevkort, som i dag.
  - Ferdig: viser en rolig linje «3 elever er ikke skåret · regnes som til
    stede», med lenke tilbake til lista. Ingen dialog som stopper.
  - Neste økt i samme fag: «Følg opp i økta» får «Ikke sett sist: Ada,
    Jonas» (de som var uten skåring forrige gang).
  - Filteret i skåret økt (16.1) får «Ikke sett».
  - Sjekk at fravær, 10 %-grensen og eksport bare regner 0 som fravær.
- [ ] **19.5 Serier med intervall.** «Ny serie» får Hver uke · Annenhver
  uke · Hver tredje uke · Hver n-te uke, og A-/B-uke for skoler som har
  det. Forhåndsvisning av datoene før de lages, ferier hoppes over som før.

## 20. Design og skoleåret (21.10)

Rekkefølge: rydderunden først (20.1–20.4), så Skoleåret (20.6–20.7), så
I dag (20.5). Det som venter på betaen, står i §21.

- [ ] **20.1 Trafikklys med form.** For fargeblinde: grønn fylt, gul
  halvfylt, rød med lite kryss. Samme mønster i skåring, heatmap,
  elevkort og filter.
- [ ] **20.2 Farge betyr data.** Bare trafikklysene har sterk farge. Fag
  vises som liten firkant, periode som prikk, resten er nøytralt. Gå
  gjennom I dag, kalender og fagside.
- [ ] **20.3 Én skårprikk-komponent** brukt overalt: rød, gul, grønn,
  0 = ikke i økta (mørk med kryss), ikke skåret = ikke sett (tom).
- [ ] **20.4 Tastestripa tones ned** etter at man har brukt tastene noen
  ganger, og kommer tilbake når man holder ⌘.
- [ ] **20.6 Skoleåret** (Arsplanlegger): ny fane «Året» i faget, mellom
  Oversikt og Økter. Stedet for det store bildet.
  - Hele skoleåret som én stripe. Enheten er øktene fra timeplanen (ikke
    uker); ferier er skravert og har ingen økter. Måneder og «I dag» vises.
  - Periodene dras inn fra lista, flyttes sidelengs og forlenges i begge
    ender. De hopper til økter, og en boble viser «man 12.10 → man 14.12 ·
    19 økter» mens man drar. Start og slutt kan ikke ligge i en ferie.
  - Ny periode: dra over en tom del av stripa, skriv navn, velg farge, ↵.
    Et enkelt klikk lager en periode på åtte økter.
  - Vurderingene står som gule merker under periodene, med navn og dato
    ved hover.
  - Perioder og økter: ▸ folder ut øktene i perioden med dato, ferie som
    egen linje, og tema som kan skrives rett inn (↵ eller ↓ til neste, ↑
    tilbake). Det er samme tema som i Økter-lista.
  - Periodekortet viser vurderingene som er planlagt i perioden som en
    rolig grå linje under datolinja («Vurdering: navn · dato»), uten gult.
    Gult brukes bare i tidslinja og i den utfoldede lista. I den utfoldede lista står
    vurderingsmerket mellom dato og tema.
  - Kompetansemål: med en periode valgt, klikk for å knytte. Uten valg
    (Esc, klikk utenfor, ✕) viser hvert mål bare «✓ Dekket» med fargeprikker
    for periodene, eller «Ikke dekket».
  - «Gi N økter perioden» setter perioden på alle økter i spennet.
  - Årsplan-PDF-en bygger på dette.
- [ ] **20.7 Bruk fjorårets år som mal** («Hent fra i fjor …» i Året, og
  tilbys når et nytt skoleår opprettes). Viser hver periode med datoene i
  fjor og i år og antall økter (+1/−1 der ferier har flyttet seg). Velg
  hva som blir med: perioder, kompetansemål, tema på øktene (i rekkefølge),
  vurderinger (som utkast på nærmeste økt), plan og agenda. Ingenting om
  elevene blir med. Erstatter årets perioder, kan angres.
- [ ] **20.5 I dag: Enkel og Full** (IDagOppsett, bare bryteren øverst til
  høyre). Enkel (standard): Dagens økter, Følg opp i dag og Gjøremål. Full: i
  tillegg Uka, Vurderingsfrister, Elever som glipper og Innsats over tid.
  Bruk samme rutenett og plassering som i tegningen for Full (ingen hull).
  - Følg opp i dag grupperes i Rød sist, Ikke sett sist og Borte sist, per
    fag du har i dag.
  - Innsats over tid viser grønn, gul, rød og grått (til stede, ikke sett),
    regnet av dem som var til stede.
  - Uka har bryteren Timer (tidslinje med scroll, standard) og Kompakt.
    Kompakt krymper flisen til én rad, og flisene under glir rolig opp.
  - Valget huskes. Tilpass, størrelser og flytting kommer i §21.

## 21. Etter betaen (tegnet, venter på tilbakemeldinger)

Tegningene ligger klare. Ta dem opp når betatesterne har brukt Økta en
stund og etterspør dette.

- [x] **21.1 Skoleåret som tavle** (ArsTavle, bygget 21.10). Bryteren «Tidslinje · Tavle»
  øverst til høyre i Året, valget huskes.
  - Én kolonne per periode fra august til juni, scroll
      sidelengs. Kolonnehodet har farge, datoer, kompetansemål og antall
      økter. Hver økt er et kort med dato, vurderingsmerke og tema som
      skrives rett inn (↵/↓ neste, ↑ forrige). Dra et kort til ny plass, også
      over i en annen periode: datoene står, temaene etter rykker ett hakk,
      og vurderingen følger temaet. «− økt / + økt» flytter grensen mot neste
      periode. Ferier står som egne linjer.
  - Bygget: `data/tavle.ts` (kolonner, `byttInnhold`, `tilKolonne`),
    `skjermer/ArsTavle.tsx`. Endret 21.10 etter ønske: kort på kort *bytter*
    (som Økter-lista), ikke rykk ett hakk. Kort i nabokolonnen får perioden.
    Økter uten periode blir en egen grå kolonne. Skårede økter ligger fast.
    «+ Ny periode» legger en uplassert eller ny periode på de første 8
    øktene uten periode. Flytting og grenser angres med ⌘Z.
- [ ] **21.2 I dag som fliser med Tilpass** (IDagOppsett). Egen-oppsett,
  S/M/L/XL, dra fliser, − skjuler, «+ navn» for skjulte. Inspirert av
  widgets på iPhone og Mac. Øverst til høyre: Enkel · Full · Egen og «Tilpass».
    - Rutenett med fire kolonner og faste radhøyder. Flisene har størrelsene
      S (1×1), M (2×1), L (2×2) og XL (4×2), og hver flis har sine lovlige
      størrelser (Uka: M/L/XL, Frister: S/M osv.).
    - S viser en kortversjon: stort tall og én linje («7 elever å følge opp»,
      «15.10 neste frist», «3 åpne gjøremål»).
    - Plassering pakkes i rekkefølge, og rutenettet skal alltid gå opp: et
      hull fylles ved at flisen til venstre strekkes (S blir M og viser den
      lange versjonen). I Tilpass vises hull som «Ledig plass».
    - Tilpass: flisene står stille (ingen vipping), får en tynn kant, kan dras til ny plass, har S/M/L/XL nede
      til høyre og − øverst til venstre for å skjule. Skjulte fliser står
      nederst som «+ navn». Endringer gir «Egen». «Ferdig» avslutter.
    - Enkel: Dagens økter (L), Følg opp i dag (M), Gjøremål (M). Full: i
      tillegg Uka (XL), Vurderingsfrister (S), Elever som glipper (M),
      Innsats over tid (S).
    - Følg opp i dag grupperes i Rød sist, Ikke sett sist og Borte sist, per
      fag du har i dag.
    - Innsats over tid viser grønn, gul, rød og grått (til stede, ikke sett),
      regnet av dem som var til stede.
    - Uka i XL har bryteren Timer (tidslinje med scroll, standard) og Kompakt.
      Kompakt krymper flisen til én rad (4×1).
    - Når flisene flytter seg (størrelse, rekkefølge, skjul, oppsett, Kompakt),
      glir de rolig til ny plass (FLIP, ca. 350 ms, myk ut-kurve uten overskyting).
      Mens man drar, markeres bare målet; flisene byttes først når man slipper.
      Skal føles som samtaletrekkeren og skåringslista, ikke sprette.
    - Huskes per bruker. Samme valg i Innstillinger → I dag.

## 22. Egne karakterskalaer (21.10)

Tegning: `docs/lerret/Skalaer.dc.html` (Innstillinger → Skalaer). Datamodellen finnes allerede (`skala`, `skalaverdi`, `vurdering.skala_id`, `fag.skaringsskala_id`), så dette er bare UI, ingen migrering: `kode` = verdi, `etikett` = forklaring, `slettet` gir myk sletting. Tast 0 for rang 0 (§5) gjelder fortsatt.

- [x] **22.1 Liste.** Innebygde (Trafikklys, Godkjent, Lav–middels–høy, Karakter 1–6) er låst, med «Kopier og endre». «Dine» under, med antall verdier. «+ Ny skala» nederst.
- [x] **22.2 Maler ved ny skala.** Egen liste · Karakter med + og − (1, 2−, 2, 2+ … 6, ferdig utfylt) · Poeng 0–maks · Kopier en skala. Alt kan endres etterpå.
- [x] **22.3 Redigering.** Navn; bruk: Vurdering / Skåring / Begge (`bruksomrade`). Per verdi: kode, forklaring, farge (ingen/rød/gul/grønn), bestått, teller ikke. Dra ⋮⋮ for rekkefølge (= `rang`, øverst lavest). Enter i siste felt lager ny rad.
- [x] **22.4 Taster.** ≤ 9 verdier: tast 1–9 i rekkefølge. Over 9: ingen taster, læreren skriver koden (f.eks. 4+) og trykker Enter. Vis dette i forhåndsvisningen.
- [x] **22.5 Forhåndsvisning.** «Slik ser det ut når du fører»: chips med samme utseende som ved føring.
- [x] **22.6 Regler når skalaen er brukt.** Navn, forklaring, farge og rekkefølge kan endres. Verdier som er brukt kan ikke slettes (✕ deaktivert, tooltip sier hvorfor). Resultater beholder verdien sin. Sletting av hele skalaen bare når den ikke er brukt.
- [x] **22.7 Velge skalaen.** I «Ny vurdering» og i fagets skåringsskala (filtrert på `bruksomrade`). Egne skalaer følger med i eksport/«Hent fra i fjor».
- [x] **22.8 Farge betyr data (20.2).** Verdier uten farge vises nøytralt grå, ikke i heatmap-fargene.
- Merknad (21.10): `skalaverdi` manglet `slettet`, `opprettet` og `endret`
  (001), så «ingen migrering» holdt ikke. Migrasjon 029 legger dem til,
  etter regel 2 i CLAUDE.md. Ellers ingen endring i datamodellen.

## 23. Innstillinger, ny modell (21.10) — godkjent

Tegning: `docs/lerret/Innstillinger2.dc.html`. Samme innhold som i dag, men i det nye skallet. Endringer:

- [x] **23.1 Oppsett.** Undermeny med ikoner i grupper: Deg · Daglig bruk (Generelt, Skoleår, Fag, Skalaer, Utseende) · Trygghet (Sikkerhetskopi, Personvern) · Utenfor Økta (Kalender, Del med kollegaer) · Om Økta. Markøren glir rolig (360 ms, ingen sprett).
- [x] **23.2 Kort med rader.** Tittel og hjelpetekst til venstre, kontroll til høyre. Brytere for av/på, seg for valg.
- [x] **23.3 Søk i innstillinger** i verktøylinja. Treff hopper til siden og blinker raden kort.
- [x] **23.4 Nye sider.** *Deg* (navn, skole, «Jeg er kontaktlærer» + klasse). *Fag* (fargebytte inline med brukte farger dempet, Legg til fag via Udir, Fagbanken). *Om Økta* (versjon, Gi tilbakemelding, datamappe).
- [x] **23.5 Slått sammen.** Kalenderstrøm + Kalenderserver → *Kalender*. Arkiv → under *Sikkerhetskopi*.
- [x] **23.6 Generelt** får «I dag: Enkel/Full» (20.5). **Skoleår** får ferier og fridager, «Start 2027/28» (20.7) og tidligere år.
- [x] **23.7 Personvern** starter med fire hake-linjer om hva som lagres og sendes, deretter innsyn, slett elev og slett et års elever.
- [x] **23.8 Lys/mørk** ligger nederst i Utseende med merknad om at mørk ikke er ferdig.
- [x] **23.9 Det som ventet** (avtalt 21.10, bygget samme dag):
  - *Deg:* feltet Skole. Står i toppen av årsplanen og i PDF-en.
  - *Personvern:* «Vis elevbilder» (av = plassholderen overalt; bildene
    blir liggende), «Slett alle elevbilder», «Slett en elev helt» (alle år)
    og «Slett elevene fra et tidligere år» (fag, økter og planer står; en
    elev som bare finnes i det året, slettes helt). Sikkerhetskopiene røres
    ikke: de er veien tilbake.
  - *Om Økta:* «Se etter oppdatering» åpner utgivelsessiden på GitHub i
    nettleseren. Appen gjør ingen nettkall selv (regel 1).
  - *Skoleår:* ferier legges til og fjernes rett i lista. Skoleruta er der
    for hendelser og resten.
  - Avvik fra tegningen: «Jeg er mentor» i stedet for «kontaktlærer» (appen
    bruker mentor-ordene; språkvalg senere).

## 24. Utkast for vurderinger (21.10) — godkjent

Vurderinger som hentes fra i fjor, er forslag til læreren har sett på dem.

- [x] **24.1** `vurdering.utkast` (migrering 030, 0 = bekreftet). «Hent fra i
  fjor» lager vurderingene med `utkast = 1`.
- [x] **24.2** Dempet ikon og «utkast» i Året, Økter, Vurderinger og
  fagoversikten. I Økter får en utkastdag ikke gul stripe eller fet tekst.
- [x] **24.3** Utkast står ikke blant vurderingsfristene i I dag. Kalenderen
  og CalDAV sender ikke vurderinger i det hele tatt, så der trengs ikke noe.
- [x] **24.4** «Bekreft» i vurderingspanelet og «Bekreft alle» over lista i
  Vurderinger. Ett klikk, ingen spørsmål. Testet i `mal.test.ts`.

## 25. Plasser og grupper (21.10) — godkjent

Tegning: `docs/lerret/PlasserGrupper.dc.html`. Grupper skal ikke ligge gjemt inne i et klassekart.

- [x] **25.1 Navn.** «Klassekart» → «Plasser og grupper» i menyen (snarvei G P). Bestemt.
- [x] **25.2 To faner i verktøylinja:** Klassekart · Grupper (samme rekkefølge som navnet). Fanen huskes.
- [x] **25.3 Grupper uten kart.** Velg klasse/fag som chip (faget i økta du har nå er valgt). Krever ikke rom eller kart. Bruker samme `fordelGrupper` og historikk som i dag.
- [x] **25.4 Antall eller per gruppe.** Seg «Antall | Per gruppe» med − / +, og oppsummering («á 4 · 24 elever» / «6 grupper · 24 elever»).
- [x] **25.5 «Bare de som er her»** (på som standard): tar bort de som har fravær i dagens økt, og viser dem overstreket over gruppene.
- [x] **25.6** Tilfeldig/Spre/Samle, «Unngå samme som sist», dra elever mellom grupper, Stokk ⌘R med rolig FLIP (420 ms, ingen sprett). Kopier til Teams og Skriv ut lagrer settet.
- [x] **25.7 Lagrede grupper** som knapp i verktøylinja med nedtrekksliste (valgt klasse øverst). Gruppene får hele bredden.
- [x] **25.9 Bilde til elevene (PNG).** Knapp i verktøylinja åpner forhåndsvisning (1920 × 1080). Overskrift kan skrives, Navn: Fullt · **Fornavn + E.** (standard, «Aksel S.») · Fornavn (får etternavnsinitial hvis to heter det samme), «Dato i hjørnet». Hver gruppe har sin farge (fargelinje med «Gruppe n» + svak tone bak navnene).
  - **ALDRI med i bildet:** innsatsprikken, fravær («Borte i dag»), notater, initialsirkler, modus (Spre/Samle) eller antall elever per gruppe. Bildet tegnes fra en egen funksjon som bare får `{ overskrift, grupper: [{ nr, farge, navn[] }] }` — ingen elevobjekter, så innsats kan ikke lekke inn ved et uhell.
  - Test: render bildet for et sett der elevene har innsats, og sjekk at ingen piksel har trafikklysfargene (#3f9d49, #d9a92f, #c04a3d) og at funksjonen ikke tar imot innsatsfeltet.
  - Lagres via lagre-dialog (Tauri), filnavn «MFL2 Veggavis.png». Lagrer også settet i historikken, som Kopier til Teams.
  - Eksempel: `docs/lerret/PlasserGrupper-eksempel.png`.
- [x] **25.10 Kopier til Teams som tabell**, samme mønster som tidsplanen i Samtaler (`somTeamsHtml` + `ClipboardItem` med `text/html` og `text/plain`). Overskrift i fet, så tabell «Gruppe | Elever» med fargekvadrat ■ i gruppens farge foran «Gruppe n», og navnene kommaseparert. Ren tekst: «Gruppe 1: Aksel S., Maja B., …». Navnevalget (Fullt · Fornavn + E. · Fornavn) er det samme som for bildet, og huskes. Et lite felt under knappen viser hva som ble kopiert. Erstatter dagens tekstliste i `karttegning.ts`. Samme regel som 25.9: funksjonen får bare nummer, farge og navn, og en test sjekker at innsats og fravær aldri er med.
- [x] **25.11 Gruppefarger i klassekartet.** Tegning: `docs/lerret/KlassekartFarger.dc.html`. «Farge på pultene» får et tredje valg: Ingen · Innsats · **Grupper**. Med Grupper: pensel med 8 farger + visk ut; klikk en pult eller dra over flere for å fargelegge, klikk igjen tar bort. «Fyll ut for meg»: *To og to par* (bordet foran og bak = gruppe på 4, det vanligste) og *Hvert bord sin gruppe*; så justerer læreren for hånd. Gruppene listes med farge, navn som kan skrives om («Gruppe 1» som standard, nummerert lesende fra tavla) og antall. Fargen hører til **pulten**, ikke eleven: stokker du plassene, blir fargene stående. Kommer med i utskrift og PNG av kartet, aldri innsatsen. «Bruk som gruppesett» lagrer det som et gruppesett (historikken i 25.7/§26).
- [x] **25.12 Datamodell.** `oppsett.klassekart_id` er NOT NULL i dag, men 25.3 lager grupper uten kart. Løsning: knytt oppsett til kilden (fag/klasse) i stedet, eller lag et skjult kart per kilde. Velg det som gir minst migrering. Pultfargene lagres på rommets plasser per kart (ny tabell `kart_plassfarge(kart_id, plass_id, farge, gruppenavn)`).
  - Bygget 21.10: grupper uten kart får et *skjult kart* per kilde
    (`innstillinger.bareGrupper`, `kartForKilde`), uten migrering. Får
    kilden senere et klassekart med rom, blir det skjulte kartet det kartet,
    så historikken er én. Pultfargene: `kart_plassfarge` per plassnummer
    (migrering 032), `hentPlassfarger` / `lagrePlassfarger`.
- [x] **25.8 Klassekart-fanen:** kort per kart med liten plasskisse, rom som chips, «Nytt rom» og «Nytt kart» i verktøylinja.

## 26. Samarbeid på elevkortet (21.10) — godkjent

Tegning: `docs/lerret/ElevSamarbeid.dc.html`. Ny fane «Samarbeid» på elevkortet, per fag.

- [x] **26.1 Diagram.** Eleven i midten, klassekameratene i ring rundt. Avstand = hvor ofte de har vært sammen (ofte · av og til · aldri ytterst, stiplet). Tykkere strek = flere ganger. Hover/klikk løfter eleven fram.
- [x] **26.2 Kilde.** Lagrede gruppesett og sidemann i klassekartene (`oppsett` type gruppe/plass, `sammenFor`). Valg: Begge · Grupper · Sidemann. Sidemann = samme bord.
- [x] **26.3 «Har aldri vært sammen med …»** som chips, og «Sett sammen neste gang»: gruppelageren prøver å få eleven i gruppe med noen av disse ved neste Stokk i faget (myk regel, ikke tvang).
- [x] **26.4 Detaljer** for ett par: hver gang de var sammen (gruppe/sidemann, navnet på settet, dato).
- [x] **26.5 «Oftest sammen»**: topp 6 med stolpe.
- [x] **26.6 Bare for læreren.** Aldri i eksport, utskrift, Teams eller samtaler. Ingen ny lagring: alt regnes ut fra historikken.
- [x] **26.7 Ønsker på elevkortet.** Boks «Trives med · vil gjerne sitte med» øverst i Samarbeid: chips med ★, kilde (Samtale · Eleven · Sett selv) og dato, «gjensidig» når begge har nevnt hverandre, × fjerner. «+ Legg til» med navnesøk. «Nevnt av andre» under. Avkrysning «Ta hensyn når jeg stokker grupper og plasser» (myk regel i fordelGrupper, aldri tvang). I ringdiagrammet er ønskede elever grønnblå med ★. Bør også kunne legges inn fra samtalen (Samtaler → eleven → «Vil gjerne være med …»).
- [x] **26.8 Datamodell.** Ny tabell `elevonske(id, elev_id, onsker_elev_id, kilde, dato, samtale_id NULL, opprettet, slettet)`. Ikke knyttet til fag: gjelder i alle fag der begge er. Myk sletting. Sletting av elev (Personvern) sletter ønskene begge veier.
- [x] **26.9 Klassen — relasjonskart i faget.** Tegning: `docs/lerret/KlasseRelasjoner.dc.html`. Ny fane «Klassen» på fagsiden (Oversikt · Året · Økter · Kalender · Klassen). Nettverk der elever som ofte har vært sammen havner nær hverandre. **Flyter som grafen i Obsidian:** en enkel kraftsimulering (frastøtning mellom alle, fjær langs båndene, svak tyngde mot midten) kjører i requestAnimationFrame. Dra i en elev, så følger naboene med, og **mens du drar tones alle eleven ikke har en relasjon med svakt ned** (samme fokus som ved klikk, 220 ms), så de hen har bånd/ønsker med trer fram; slipp, så tones alt opp igjen og kartet faller til ro (høy demping, ingen sprett, stopper helt når det er i ro). Startplassering regnes på forhånd og huskes per fag, så kartet åpner der du forlot det. Filterbytte flytter ikke elevene. Med «Reduser bevegelse» flyttes bare eleven du drar. Bånd = samarbeid (tykkelse etter antall), piler = ønsker, tykk grønnblå strek = gjensidig. Filtre: tre uavhengige avkrysninger «Vis: Grupper · Sidemann · Ønsker», alle kombinasjoner lov (f.eks. bare ønsker, eller bare grupper uten ønsker). Grupper = lilla heltrukket bånd, Sidemann = blått stiplet bånd, Ønsker = grønnblå piler (tykk strek = gjensidig). Panelet til høyre regner alltid på all historikk, uansett hva som vises. Klikk en elev: båndene hennes løftes fram, resten dempes, kort med sammendrag og «Åpne elevkort».
- [x] **26.9b Krefter i stedet for zoom** (som grafvisningen i Obsidian). Ingen zoomknapper. Knappen «Krefter ⌄» åpner fire glidebrytere som virker med en gang: *Spredning* (frastøtning), *Stivhet* (hvor hardt båndene drar), *Båndlengde* (avstand der et bånd er i ro) og *Trekk mot midten*. «Løs opp klumpen» løsner alt på én gang (mer spredning, slakkere bånd, mindre trekk mot midten), og «Tilbakestill» gir standardverdiene. Simuleringen varmes opp ved hver endring og faller rolig til ro. Innstillingene huskes per fag. Sirkler og navn har alltid samme størrelse.
- [x] **26.9d Navigering uten prosent.** Ingen zoomknapper eller prosentvisning. Kartet er et lerret: klyp på styreflaten eller hold ⌘ og rull for å zoome rundt pekeren (myk, kontinuerlig, 35–400 %); to fingre / rullehjul uten ⌘ flytter; dra i tom bakgrunn flytter (grab-peker). Zoom flytter elevene fra hverandre, sirkler og navn beholder størrelsen. Liten «midtstill»-knapp (⌖) viser hele klassen igjen. «Stort kart» skjuler panelet. Kameraet huskes per fag.
- [x] **26.9c Hover viser elevbildet i noden.** Ingen boks: sirkelen vokser til et rundt elevbilde (44 px, hvit kant) som tones raskt inn (opasitet 160 ms + svak skalering fra 0,6, ease-out) og ut igjen. Navnet glir litt ned så det ikke dekkes. Følger «Vis elevbilder»: av = initialer i fargesirkel. Med «Reduser bevegelse» bare toning. Bilder er aldri med i eksport.
- [x] **26.10 Panelet ved kartet:** Gjensidige ønsker · Ønsker som ikke er oppfylt ennå (ønsket, men aldri sammen) · Har vært sammen med færrest · Ikke nevnt i noen samtale ennå (med forklaring om at det bare betyr at ingenting er skrevet).
- [x] **26.11 Personvern.** Ønsker og relasjonskart er bare for læreren: aldri i eksport, utskrift, Teams, bilde, kalender eller oppsettfil. Test for det.
- [x] **26.13 «Neste gang skal … sitte med».** Boks på elevkortet (Samarbeid), og knapp «Sitt sammen neste gang» i detaljene for et par. Konkret avtale: én eller flere elever, Gjelder: Klassekart · Grupper · Begge, Kilde: Eleven · Samtale · Jeg, med dato. **Hard regel** (ulikt 26.3/26.7, som er myke): neste Stokk i faget låser paret sammen (samme bord / samme gruppe), og avtalen fjernes når kartet eller settet lagres. Vises med 📌 i ringdiagrammet, og i Plasser og grupper som «📌 2 avtaler for neste gang» over Stokk, med mulighet til å hoppe over én gang. Går det ikke (f.eks. eleven er borte), blir avtalen stående og læreren får beskjed. Tabell: `neste_sammen(id, elev_id, med_elev_id, skolear_fag_id, gjelder, kilde, dato, brukt NULL)`.
- [ ] **26.12 Senere:** matrise som alternativ visning.

## 27. Klassekartet på et blikk i økta (22.10) — godkjent

Tegning: `docs/lerret/OktKlassekart.dc.html`. I dag tar «Klassekart →» i økta deg til fanen Plasser og grupper. Det er for mye når du bare vil se kartet.

- [x] **27.1** «Klassekart» i metalinja i økta (ikon + tast **K**) åpner et kort over økta i stedet for å bytte fane. Økta blir liggende under. K, esc eller klikk utenfor lukker. Kortet glir inn på 220 ms, uten sprett.
- [x] **27.2** Kartet vises **fra kateteret** som standard (tavla nederst, «du står her»), med «Fra elevene» som valg. Valget huskes. Kompakt: fornavn + E. per pult.
- [x] **27.3** Elever som er borte i dag (skåret 0) er overstreket og bleke. Øverst: «24 til stede · 2 borte · 10 skåret».
- [x] **27.4** «Farge»: Ingen · Dagens skår (liten trafikklysprikk) · Grupper (pultfargene fra 25.11). Huskes.
- [x] **27.5** Klikk en elev i kartet: lista under ruller til eleven og blinker raden, og kortet blir stående. Kortet er bare for å se, ikke for å endre plasser.
- [x] **27.6** «Åpne i Plasser og grupper ↗» nederst for å redigere kartet.
- [x] **27.7** Har faget ikke noe kart, står det «Ingen klassekart for MFL2 ennå» med en lenke til å lage et.

## 28. Vurderinger og samtaler, muntlig vurdering (22.10) — godkjent

Tegning: `docs/lerret/MuntligVurdering.dc.html`. Faglige samtaler bakes inn i en muntlig vurdering. Kontaktsamtaler blir i Samtaler (vises bare for kontaktlærere).

- [x] **28.0 Én fane: «Vurderinger og samtaler»** (G V). Tegning: `docs/lerret/VurderingerSamtaler.dc.html`. Samtaler forsvinner som egen fane i menyen. Oversikten grupperer etter status: Nå · Kommende · Til føring · Ferdig. Hver rad viser ikon for type, tittel, fag og type, skala (og «rubrikk»), dato og status («Pågår · Filip er inne», «4 av 26 levert», «Snitt 4,2») og framdrift (N av M). Muntlig som pågår er markert. Filtre: Alle · Skriftlig · Muntlig · Innlevering · Kontaktsamtaler, og fagbrikker. «+ Ny» viser Skriftlig prøve · Muntlig vurdering (med tidsplan) · Innlevering, og under en strek Kontaktsamtaler («ikke en vurdering, gir ingen karakter»). Kontaktsamtaler har litt annen bakgrunn, vises bare for kontaktlærere, og notatene deres vises aldri i faget. Klikk åpner arket (muntlig = Planlegg/Gjennomfør/Resultater, kontaktsamtaler = dagens samtaletrekker).
  - *Sammenlignet med tegningen 25.10 (oversikt og «+ Ny»).* Rettet: skoleåret etter tittelen, og «Du ser dem bare når du har mentorelever» nederst. Bevisst: «Mentor-» i stedet for «Kontakt-» (mentorord.ts). Avklart 26.10: når alle mentorelevene går i samme klasse, står klassen der («3STA · Mentorsamtaler», med firkant); ellers «Mentorgruppa». Klassen som egen filterbrikke er ikke bygget.
- [x] **28.1 Tre faner i vurderingen:** Planlegg · Gjennomfør · Resultater.
  - *Sammenlignet 25.10 (MuntligVurdering, alle tre faner).* Rettet: overskriftene i arket (muntlig, føring, mentorsamtaler) i vanlig halvfet skrift i stedet for STORE BOKSTAVER. Avklart 26.10: ingen «‹» i arkhodet; esc lukker arket.
- [x] **28.2 Planlegg:** samtaletrekkerens tidsplan (dager, minutter per elev, pause, lunsj, trukket rekkefølge, del til Teams), pluss kriterier og **oppgavekort**: hvert kort har tittel, en kort linje om caset (valgfri) og en liste «Spørsmål du kan stille» (Enter gir nytt spørsmål, × fjerner). «+ Ny oppgave» og «Kan trekkes flere ganger». Oppgavene kan gjenbrukes neste år via «Hent fra i fjor». Under Gjennomfør vises den trukne oppgavens beskrivelse og spørsmål rett under tittelen, og læreren kan klikke av spørsmålene etter hvert som de er stilt (lagres per elev, kommer ikke med i karakteren).
  - Oppgavekortene stemmer med tegningen.
- [x] **28.2b Generatoren i Planlegg.** Boks «Tidsplan» øverst: Dager (+ dag), Starter, Per elev, Pause, Lunsj og Lunsjlengde med − / +, og oppsummering («14 elever · ferdig 12:58»). «🎲 Trekk rekkefølge» og «Alfabetisk». «Oppgaven trekkes: nå, for alle · under samtalen». Alle tider regnes ut på nytt med en gang, og lunsj legges inn der den faller. I Planlegg kan rekkefølgen dras i tidsplanen til venstre (⋮⋮, rolig FLIP 380 ms, ingen sprett), og tidene følger med. I Gjennomfør er dra skrudd av. Erstatter samtaletrekkerens oppsett for faglige samtaler. Samme kode, ikke en kopi.
  - Planlegg følger denne teksten (generatoren), ikke brikkene «12 min per elev · 3 min pause · Lunsj» i den eldre MuntligVurdering-tegningen. Bevisst.
- [x] **28.3 Gjennomfør:** tidsplanen til venstre, gjeldende elev markert. Til høyre: tidslinje for samtalen, trukket oppgave («Trekk ny»), kriterier som avkrysning, notat, karakter med tast 1–6, «Møtte ikke» og «Neste elev ⌘↵». Karakteren vises i tidsplanen med en gang. «Tidligere i faget» viser bare faglige ting (vurderinger, innsats), aldri kontaktsamtaler.
  - Rettet: tidsplanen viser ikke lenger tomme karakterruter (bare karakteren når den er satt, og «–» for møtte ikke); karakterknappene får én linje hver når skalaen har ord (Godkjent-skalaen fløt ut over knappene); notatfeltet i 14 px.
- [x] **28.3b Rubrikk i stedet for avkrysning.** Over kriteriene: «Avkrysning · Rubrikk» (valget hører til vurderingen). Rubrikken er en tabell med kriterier som rader og nivåer som kolonner (standard Lav · Middels · Høy, kan endres i Planlegg), med en kort beskrivelse i hver celle. Klikk en celle for å velge nivået. Raden markeres, og fokus går videre til neste uvurderte kriterium, så du klikker deg gjennom ovenfra og ned. Klikk igjen fjerner valget. Når alle er vurdert, står «Rubrikken peker mot 5 · bruk», og et klikk setter karakteren. Det er bare et forslag, du bestemmer selv. Rubrikken lages i Planlegg under «Slik vurderer du» (Kriterier · Rubrikk): kriterier som rader, nivåer som kolonner med navn som kan endres, en beskrivelse per celle, «+ Kriterium», «+ Nivå». **Rubrikker kan lagres som maler** («Lagre som mal») og hentes inn i andre vurderinger («Lagrede rubrikker ⌄» gir en kopi, malen endres ikke). Malene ligger i Innstillinger → Skalaer ved siden av skalaene, og følger med i «Hent fra i fjor» og oppsettfila (Del med kollegaer). Valgte nivåer tas med i «Skriv ut tilbakemeldinger».
  - *Sammenlignet 25.10* med tegningens rubrikk lagt inn i prøvebenken (Gjennomfør og Planlegg). Rettet: bunnlinja «0 av 4 vurdert · klikk et nivå, så går den videre til neste» og «Forslag når alle er vurdert»; cellene i Planlegg har plass til tre linjer (lengre kriterier ble kuttet).
- [x] **28.4 Notatet er en Notion-aktig editor, ikke en tekstboks.** Ingen ramme, skriver rett på flaten. Markdown-snarveier ved mellomrom: `#` overskrift, `##` mindre overskrift, `-`/`*` punkt, `1.` nummerert, `[]` sjekkliste (klikk boksen for å krysse av). `/` på tom linje åpner en meny (piltaster + Enter). Enter i tomt punkt avslutter lista, Backspace først i overskrift/punkt gjør det til tekst. ⌘B / ⌘I. Lagres som Markdown. Bruk et lokalt editorbibliotek (f.eks. TipTap eller Lexical), ingen nettverk. Samme editor bør senere brukes i øktlogg, elevnotater og samtalenotater.
  - Samme editor som 29.1; sjekklistene står på én linje igjen (CSS rettet 25.10).
- [x] **28.5 Resultater:** tabell med elev, oppgave, karakter og notat (ren tekst), «Skriv ut tilbakemeldinger» og «Kopier karakterlista».
  - Tabellen: kolonneoverskrifter i små store bokstaver, «…» der karakteren mangler, og «møtte ikke» under karakter med «–» for oppgaven, som i tegningen (rettet 25.10). Teams-kopien er uendret.

## 29. Bli der du er (22.10) — godkjent

**Prinsipp for hele appen:** du skal ikke tas ut av det du holder på med. Du bytter side bare når du trykker i sidemenyen. Alt annet åpnes over der du står, og lukkes med esc: elevkort som ark (ElevArk), klassekartet i økta (§27), innstillinger for et fag, hjelp. Gjelder også lenker: «Åpne elevkort» fra Vurderinger, Følg opp, relasjonskartet og Karakterer legger elevkortet over, og ‹ tar deg tilbake dit du var.

- [x] **29.1 Én notat-editor overalt.** Editoren fra §28.4 (Markdown-snarveier, `/`-meny, sjekklister, ⌘B/⌘I) brukes i øktlogg, elevnotat, samtalenotat, muntlig vurdering og kommentarer. Én komponent, lagres som Markdown.
  - *Sjekket 25.10.* Editoren brukes i øktlogg, kladd, elevnotat, samtalenotat, muntlig og føringens beskrivelser. Rettet: sjekklistene sto med boksen på egen linje overalt (CSS-velgeren ventet `data-type="taskItem"`), og editoren arvet 16 px der ingenting rundt satte størrelsen (øktloggen, Gjennomfør, mentorsamtalen: nå 14 px).
- [x] **29.2 Faginnstillinger på stedet.** Tegning: `docs/lerret/FagInnstillinger.dc.html`. ⚙ i verktøylinja på fagsiden åpner et ark fra høyre med farge (FAGFARGER, brukte dempet), dager, lengde, rom, skåringsskala, standardskala for nye vurderinger, læreplan og «Arkiver faget». Lagres med en gang. Innstillinger → Fag lenker hit i stedet for å ha egne felt.
  - *Sammenlignet 25.10.* Rettet: gruppeoverskriftene i vanlig halvfet skrift, dagene «ma ti on to fr», og «Endringer lagres med en gang. Du blir værende i faget.» nederst. Avklart 26.10: arket viser de 12 fargene fra tegningen (to fra hver familie i paletten; fagets egen farge står først om den er utenfor) og «Flere farger i Innstillinger → Fag». Der er fargeruta på hver rad en knapp som åpner hele paletten med «Egen farge». **Åpent:** i tegningen begynner arket under verktøylinja; i appen dekker det den (Arkstabel, gjelder alle ark fra høyre).
- [x] **29.3 ⌘K: kommandolinje og hjelp.** Tegning: `docs/lerret/Kommandolinje.dc.html`. Grupper: Gjør (Ny vurdering, Ny økt, Ny elev, Lag grupper, Ta sikkerhetskopi), Gå til (sider, fag-faner, vurderinger), Elever, Innstillinger (søker i innstillingene fra §23.3). Skriver du «hvordan …» eller «hjelp», blir det hjelp: korte svar med en knapp som gjør det. «?» viser alle hurtigtaster. ↑↓ og ↵. Hjelpetekstene ligger lokalt i appen, ingen nettverk.
  - *Sammenlignet 25.10.* Rettet: plassholder «Søk, gjør noe, eller spør «hvordan …»», mindre skrift i feltet, ikonene i små ruter, og bunnlinja med tastebrikker (↑↓ velg · ↵ åpne · ? hjelp · esc lukk) og «Prøv …». Avklart 26.10: «Gå til» har bare de faste sidene; det du står i, nås med et klikk. Merkelappen «Kommando» i feltet er ikke bygget.
- [x] **29.4 Karakterer i faget.** Tegning: `docs/lerret/Karakterer.dc.html`. Ny fane på fagsiden: Oversikt · Året · Økter · Kalender · **Karakterer** · Klassen. Tabell med alle elever × vurderinger i faget, innsats siste 10 økter, beregnet vektet snitt, halvårskarakter og kommentar. Vekting per vurdering med − / + i kolonneoverskriften («teller ikke» for godkjent/ikke godkjent). Halvårskarakter: tast 1–6, ↓ neste elev, Backspace fjerner, klikk setter forslaget. Høst · Vår · Hele året. Hover på en karakter viser rubrikk og kommentar. «Kopier karakterlista» (Teams-tabell + ren tekst). Klikk på elev = elevkort over. På elevkortet vises samme rad for eleven.
  - *Sammenlignet 25.10.* Rettet: kolonneoverskriften deles ved kolon, «Muntlig» over «SWOT · 17.9», som i tegningen. Resten stemmer (vekt − ×1 +, «teller ikke», innsats, beregnet, halvår med forslag, kommentar). Tegningen viser fire innsatsprikker under «siste 10 økter»; appen viser ti, som overskriften sier.
- [x] **29.5 Føring av skriftlig prøve og innlevering.** Tegning: `docs/lerret/Foring.dc.html`. Samme oppbygning som muntlig (§28): elevlista til venstre, eleven til høyre. «Én og én»: Levert · Ikke levert · Borte (borte hentes fra fraværet i økta), rubrikk (eller kriterier), karakter 1–6 med forslag fra rubrikken, kort kommentar med faste fraser per vurdering («+ Drøft mer …»), ⌘↵ neste. «Tabell»: rask føring, skriv karakter, Tab til kommentar, Enter neste, lim inn en kolonne fra Excel. «Kopier til Teams» gir karakter og kommentar per elev, så det ikke må skrives to ganger.
  - *Sammenlignet 25.10 (Én og én og Tabell).* Rettet: Levert · Ikke levert · Borte som tre brikker med den valgte mørk; navnet overstreket når eleven er borte; elevlista står også ved Tabell; tabellen med små store bokstaver i overskriftene, karakterruter med kant og «borte» / «ikke levert» med liten forbokstav. Rubrikk og faste fraser har samme oppbygning, men dummybasen har ingen å vise. Appen har i tillegg «Oppsett» og «I økta …» i arkhodet.
- [x] **29.6 Kontaktsamtale-arket i ny stil.** Tegning: `docs/lerret/Kontaktsamtaler.dc.html`. Erstatter samtaletrekkeren fra runde 3. Samme skall som muntlig: Planlegg (samme generator som §28.2b) · Gjennomfør · Oppsummering. Gjennomfør: tidsplanen til venstre (med foresatt / eleven alene / møtte ikke), samtaleguide som krysses av, notat (§29.1), «Fra forrige samtale» (mål), «Til neste gang», «Trives med · vil sitte med» (lagres som elevønske, §26.7) og en liten oversikt (fravær, innsats, frister fra dine fag). Ingen karakter. Notatene vises aldri i fag, eksport eller kalender.
  - *Sammenlignet 25.10 (Gjennomfør, den eneste tilstanden i tegningen).* Rettet: kortene til høyre lysegrå som i tegningen, og overskriftene i vanlig halvfet skrift (felles med 28.1). Ellers likt: tidsplanen med «eleven alene» / «med foresatt», guiden, notatet, Fra forrige samtale, Til neste gang, Trives med og Oversikt. Avklart 26.10: klassen står i arkhodet når hele gruppa går i samme klasse.
- [x] **29.7 Følg opp som egen liste.** Tegning: `docs/lerret/FolgOpp.dc.html`. Fra I dag («Se alle»): Alle · Rød sist · Ikke sett · Borte · Frist · Avtale. Hver rad: elev, fag, grunner, én linje forklaring, innsats-prikker, hvor lenge siden. Notat · Til samtale (legges på neste kontaktsamtale) · Fulgt opp ✓ (glir rolig ut, kommer tilbake om noe nytt skjer).
  - *Sammenlignet 25.10.* Rettet: «I dag › Følg opp» i verktøylinja. **Feil funnet og rettet:** «Til samtale» på en avtale la avtaleteksten inn som nytt mål, som så kom tilbake som «Avtale: «Avtale: «…»»» og ble lengre for hvert klikk. Avtaler legges ikke på samtalen igjen nå (samtaletekst i folgopp.ts, med test). Avklart 26.10: mentoravtaler viser klassen når hele gruppa går i samme.
- [x] **29.8 Tomme sider.** Tegning: `docs/lerret/TommeSider.dc.html`. Hver side som kan være tom får en rolig strektegning, én setning om hva som mangler, én hovedknapp, en sekundær, og et hint. Minst: I dag (ingen økter i dag / helt nytt år), Elever, Vurderinger og samtaler, Plasser og grupper, Fag → Karakterer, Følg opp («Ingen å følge opp her»).
  - *Sammenlignet 25.10.* Strektegningene er de samme. Rettet: «Ny elev» som sekundærknapp på tomme Elever, og hint på «Ingen økter i dag» («+ Serie» i Økter; tegningens «Fyll året» finnes ikke i appen). Bevisst: «Klar for første skoledag?» sier «så kan du planlegge økter» i stedet for «så lager Økta øktene», fordi appen ikke lager øktene av seg selv. «Hent fra i fjor …» står i Året, ikke på den tomme I dag.
- [x] **29.9 Fliser ut.** Fredrik liker ikke flise-uttrykket på I dag (§21.2, IDagOppsett). Behold Enkel/Full (§20.5), men dropp fliser/«Tilpass med S/M/L/XL». Fjern ordet «flis» fra UI og tekst.
  - *Sjekket 25.10.* Ordet «flis» finnes ikke i appen, og I dag har Enkel/Full med delene rett på flaten.

## 30. Øktkortet (23.10) — godkjent

Tegning: `docs/lerret/Oktkort.dc.html`. Samme ark i to moduser, Skåring og logg · Planlegging. Gjenbruker klassekartet fra §27 og notat-editoren fra §29.1, og følger «bli der du er» (§29).

- [x] **30.1 K og V som kort over økta.** I linja under tittelen: «Klassekart K» og «Vurdering V», i begge modusene. K åpner klassekartet (§27). V åpner «Vurdering i denne økta»: *Skriftlig prøve nå* (elevene som er til stede blir lagt inn, du fører etterpå), *Muntlig i økta* (tidsplan innenfor øktas tid) og *Knytt til en vurdering* (fagets vurderinger med frist, og «+ Ny vurdering …»). Bare ett kort åpent om gangen. Esc og klikk utenfor lukker kortet, og du blir i økta.
- [x] **30.2 Fravær med tast 0.** Mørk prikk med ×, navnet tones ned, og eleven teller som «Borte» i Følg opp.
- [x] **30.3 Filter over lista.** «Elever · N av M skåret · b borte» til venstre, og Alle · Til stede · Borte til høyre (B veksler Borte, A gir Alle). «Ikke sett» kommer i tillegg når økta er i gang (19.4). Notatet fra økta står i kursiv rett etter navnet, og klassen helt til høyre.
- [x] **30.4 Planen mens økta pågår.** Under arkhodet en vannrett stripe: «Nå» og aktiviteten, bolkene (ferdig, nå, pause, senere), nålen med klokkeslettet og «9 av 30 min · i rute». Planen står i høyre kolonne med avkrysning, «21 min igjen» på den som pågår, minuttene på de ferdige og starttida på de neste. Øktplan: Enkel beholder én linje i stedet for stripa.
- [x] **30.5 «Oppsummering» i stedet for «Exit-lapp»** i standardplanen og eksemplene.
- [x] **30.6 Øktloggen i notat-editoren** (§29.1) i høyre kolonne, under planen, med hintet «# overskrift · - punkt · [] blir gjøremål på I dag · / meny».
- [x] **30.7 Planlegging.** Venstre: Dato · Tid · Rom · Periode på én rad; **Til elevene** (agenda og lekse i én blokk, «går ut i kalenderen og årsplanen»); **Plan** som tidslinje («bare for deg», «90 av 90 min · går opp»); **Kladd** (bare for deg, håndtak for høyden); **Kompetansemål** (periodens mål). Høyre: Fra forrige økt · Følg opp i økta · Vurdering («Ingen i denne økta. Legg til (V)») · Perioden.
  - Avklart 26.10: lista under tidslinjen blir stående, selv om tegningen ikke har den. Lista og tidslinjen hører sammen, og du kan jobbe i begge.
- [x] **30.8 Tastestripa** viser 1 2 3, 0 borte, N notat, K klassekart, V vurdering, B A borte / alle i skåringen, og ⌘← ⌘→, ↵, K og V i planleggingen.

## 31. Tilbakemeldinger 2.11 — bygget

- [x] **31.1 Sitter foran i klassekartet.** Enkelte elever må sitte langt fram. I panelet til klassekartet: «Sitter foran», elevene som brikker og «+ Legg til». Hører til eleven og gjelder i alle kart. Et krav, som en lås: eleven havner alltid i de to fremste radene (regnet fra tavla); er det flere enn plassene der, tas neste rad med, og appen sier fra. En låst elev blir sittende der den er låst. Bare *at* eleven skal sitte foran lagres, aldri hvorfor (SPEC §6). Migrasjon 040 (`elev.plass_foran`).
- [x] **31.2 «Trives med» på tvers.** På elevkortet skal man kunne velge elever fra andre klasser og fag, og opprette en ny elev rett derfra, fordi elever henger sammen på tvers.
  - Bygget 2.11: felles elevsøk (`Elevsok`) på elevkortet og i mentorsamtalen. Søker i alle elevene med klassen ved navnet; «+ Ny elev «Navn»» lager eleven (navnet deles som i lim-inn, valgfri klasse) og legger den til. Mentorsamtalen viste før bare mentorelevene.
- [x] **31.3 Ukenummer i «Året».**
  - Bygget 2.11: ukenummeret står nederst i stripa ved starten av hver uke (glisnes ut når stripa er trang), og i hintet på hver plass og hver dato i lista under.
- [x] **31.4 Gratulerer etter siste samtale.** Når den siste muntlige samtalen (fagsamtale eller mentorsamtale) er holdt, et kort, rolig «Alle samtalene er holdt»-bilde før oppsummeringen.
  - Bygget 2.11 (forslag, ikke tegnet): «Neste elev» på den siste viser kortet (`Ferdigkort`) i stedet for å hoppe til første elev. Strektegning av tidsplanen med alle prikkene fylt og en hake, «Alle samtalene er holdt» / «Alle mentorsamtaler er holdt», én linje med tallene («31 samtaler holdt · 1 møtte ikke · snitt 4,2», foresatt for mentorsamtaler), og «Se resultatene ↵» / «Se oppsummeringen ↵» og «Tilbake til tidsplanen». Mangler noen, står det «Du er gjennom tidsplanen» og hvor mange som mangler. Glir rolig inn, ingen konfetti.

## 32. Tilbakemeldinger 4.11 (brukertest)

- [x] **32.1 Elever i en klasse uten fag og uten mentor.** «Forhåndsvis» var grå med «Uten fag» valgt, så man fikk ikke lagt inn 2STC uten å være mentor for dem. Rettet; valget heter nå «Uten fag». Parseren leser også «Navn, 2STC» som navn og klasse (før ble «2STC» fornavnet).
- [x] **32.2 Sveip tilbake er for lett.** En kollega ble tatt ut av klassekartet igjen og igjen. Sveipet må nå være dobbelt så langt (340), gjør ingenting mens noe dras, og er av i Plasser og grupper. ‹ › og ⌘[ ⌘] virker overalt.

## 33. Høyreklikk (27.10) — tegnet

Tegning: `docs/lerret/Hoyreklikk.dc.html`. Bygger videre på kontekstmenyen fra §2 (i dag bare på økt). Én kontekstmeny-komponent i hele appen, tegnet i appen (ikke systemmenyen), slik at den kan vise lys-prikker, fargeprøver og hint.

- [x] **33.1 Komponenten.** Åpnes ved pekeren, snus ved kanten, esc / klikk utenfor lukker. ↑↓ ↵, → åpner undermeny. Hurtigtasten til høyre på hver linje. Overskrift med navnet når menyen gjelder én ting. Farlige valg nederst i rødt, uten bekreftelsesboks: «Angre»-melding i 8 sekunder. 140 ms inn, ingen sprett. ctrl-klikk gir det samme. Bygget 30.11: `Kontekstmeny` og `Menyvalg` i `ui/felles.tsx` har tittel, tast, hint, farge og undermeny; Esc lukker bare menyen. Toasten med Angre står i 8 s.
- [x] **33.2 Slå av nettleserens meny** (Inspiser, Last inn på nytt) i release. I tekstfelt og editoren vises vår meny med Klipp ut / Kopier / Lim inn / Lim inn som ren tekst. Bygget 30.11 (`ui/Tekstmeny.tsx`): Lim inn leser utklippstavla med `navigator.clipboard`; macOS kan vise en «Lim inn»-boble første gang. Nettleserens meny er av bare i den ferdige appen, ikke under utvikling.
- [ ] **33.3 Samme handlinger som ⋯ og ⌘K.** Høyreklikk er aldri eneste vei. Én liste med handlinger per ting, som menyen, ⋯-knappen og ⌘K leser fra. **Til Claude Design (21.12):** tegnes der før det bygges; hvilke handlinger hver ting har, og hvordan de vises i ⋯ og ⌘K.
- [x] **33.4 Elev i øktkortet:** Rød 1 · Gul 2 · Grønn 3 · Borte 4 (38.7) · Notat N · Åpne elevkort ↵ (over, §29) · Legg i Følg opp F. Bygget 30.11: ↵ og F virker også rett i lista. «Legg i Følg opp» lager et notat som skal følges opp, med Angre.
- [x] **33.5 Økt i Økter-lista:** Åpne · Planlegg · Bytt med neste økt ⌥↓ · Flytt innholdet til › (neste økt, neste uke, dato) · Dupliser ⌘D · Avlys økta (datoen står, innholdet skyves) · Kopier «Til elevene» · Slett innholdet. Delvis 30.11: Åpne, Planlegg, Bytt med neste økt, Kopier «Til elevene» og Slett (med Angre, uten «Er du sikker?»). Gjenstår: Flytt innholdet til ›, Dupliser (trenger dato) og Avlys (innholdet skyves). Bygget 10.12: «Flytt innholdet til ›» (neste økt, neste uke og de seks neste; står det noe der, bytter de to som på tavla, perioden står og fristen følger), «Dupliser til ›» og ⌘D (innholdet kopieres til en tom økt; planen teller ikke som innhold, fordi nye økter får standardplanen) og «Avlys økta» (innholdet rykker fram til første tomme økt, skårede hoppes over). Alt med Angre. `data/oktflytt.ts`, `omfordel` i `data/tavle.ts`.
- [ ] **33.6 Vurdering:** Før karakterer · Endre frist · Dupliser til et annet fag › · Kopier til Teams · Eksporter tidsplan · Arkiver · Slett. Delvis 10.12: «Før karakterer» (Åpne for muntlig og mentor), «Endre frist ›» med fagets neste økter og «Ingen frist», «Dupliser til et annet fag ›» (oppsett, rubrikk og oppgavekort, uten frist og resultater) og Slett, alt med Angre (`data/vurderingmeny.ts`). Kopier til Teams (karakter og kommentar per elev) bygget 10.12. Gjenstår: Eksporter tidsplan (tidsplanen bygges inne i muntlig-siden og må flyttes til datalaget først, se 33.3), og Arkiver (vurderinger kan ikke arkiveres i dag).
- [x] **33.7 Plass i klassekartet:** Bytt plass med … · Lås plassen (stokk hopper over) · Gjør plassen tom · Farge på gruppa › · Skal sitte med … (§26) · Åpne elevkort. Bygget 10.12 i `KlassekartKart.tsx`: alle seks, og L, ⌫ og ↵ på plassen som har fokus. «Gjør plassen tom» flytter eleven til Ikke til stede. «Farge på gruppa» slår på Grupper-fargene. «Skal sitte med» finnes bare for kart med fag som kilde, som avtalene ellers (Angre fjerner avtalen). En gammel plassering har bare Åpne elevkort.
- [x] **33.8 Fag i sidemenyen:** Ny økt · Ny vurdering · Innstillinger for faget (§29.2) · Farge › · Skjul fra sidemenyen · Arkiver faget. Bygget 30.11, uten «Skjul fra sidemenyen»: det finnes ikke noe skjult fag i dag, og arkivering gjør det samme. Arkiver har Angre. «Ny økt» åpner Økter for faget, «Ny vurdering» Vurderinger, som i ⌘K.
- [ ] **33.9 Markert tekst i notat** (§29.1): Klipp ut / Kopier / Lim inn / Lim inn som ren tekst · Gjør til › (overskrift, punktliste, sjekkliste, sitat) · Gjør til gjøremål på I dag · Nevn en elev @. Delvis 10.12: «Gjør til ›» med formene fra /-menyen (tekst, overskrift, mindre overskrift, punktliste, nummerert, sjekkliste) og «Gjør til gjøremål på I dag» i øktloggen, elevnotatene og samtalenotatet (der avkryssingsbokser blir gjøremål), i den felles tekstmenyen (`Tekstmeny`, `notatEditor` i `ui/Notat.tsx`). Uten hurtigtast: ⌘↵ er Ferdig i økta. Gjenstår: Sitat (editoren har ikke sitat i dag) og Nevn en elev @ (finnes ikke).
- [x] **33.10 Flere valgt** (⇧/⌘-klikk): overskrift «3 elever», bare handlinger som gir mening for alle. Tomt område gir «Ny …» for siden du står på. Bygget 10.12: i Økter gir høyreklikk på en av flere valgte «n økter» med valgene fra linja nederst (Periode, Tid og rom, Lekse, Vurdering, Flytt, Slett). I Elever har radene fått høyreklikk: én elev gir Åpne elevkort og Velg, flere valgte gir Fag ›, Klasse ›, Mentorelever og Slett. Tomt område gir Ny økt og Ny serie (Økter), Ny elev og Lim inn liste (Elever), og de nye vurderingene (Vurderinger og samtaler). `ui/tomrom.ts`.

## 34. Ønsker 15.11 — ikke tegnet

- [x] **34.1 Slette en planlagt vurdering, tydelig.** Før: en liten grå linje nederst i Planlegg og under Oppsett i føringsarket, og ingen handlinger på radene i oversikten.
  - Bygget 15.11: «⋯» ytterst i arkhodet på muntlig vurdering, føring og mentorrunde, med «Slett …» i rødt. I Vurderinger og samtaler kommer «⋯» fram på raden når musa er over, og høyreklikk gir samme meny (Åpne · Slett). Appen spør bare når noe følger med, og sier hva: «Tidsplanen med 26 samtaler og 4 resultater forsvinner.» Tidsplanen slettes sammen med vurderingen. Etterpå «Slettet «…»» nederst med Angre (⌘Z). `data/slettvurdering.ts`, `skjermer/Slettmeny.tsx`.
- [x] **34.2 Gruppesamtaler i muntlig vurdering.** Den gamle samtaletrekkeren hadde dem (SPEC §4.10), men de ble ikke med da muntlig vurdering fikk nytt ark (§28).
  - Bygget 15.11 (ikke tegnet). Avklart: gjelder muntlig vurdering; hele gruppa er inne samtidig, med karakter og notat per elev.
  - *Planlegg:* «Samtalene er enkeltvis · i grupper» med − / + for størrelsen (2–6). Trekk rekkefølge, Alfabetisk og Trekk oppgaver virker på gruppene; går det ikke opp, blir de siste gruppene én større. Minuttene gjelder hele gruppa.
  - *Tidsplanen:* én rad per gruppe med tida og elevene som piller («Tony S.»). ⋮⋮ flytter gruppa til en annen tid. En pille dras over i en annen gruppe (gruppa lyser), eller ned til «Slipp her for en egen plass». En gruppe som blir tom, forsvinner.
  - *Gjennomfør:* oppgaven og spørsmålene er felles; ett kort per elev med karakter, kriterier/rubrikk (foldet sammen), notat og «Møtte ikke». Tastene 1–6 gjelder eleven som er markert, og markeringen går videre. «Neste gruppe ⌘↵».
  - Teams-kopien har gruppa på én linje. Mentorsamtalene er som før.
  - Lagring: flere samtalerader på samme klokkeslett (SPEC §3.6). Størrelsen ligger på vurderingen (`gruppe_storrelse`, migrasjon 041) og følger med i «Hent fra i fjor». `data/tidsplan.ts` (`iGrupper`, `flyttMedlem`), `muntlig/GjennomforGruppe.tsx`.

## 35. Elevkortet, gjennomgang 15.11

Funnet ved å lese koden mot SPEC §4.5/§7.1, ARBEIDSLISTE 9.11 og lerretet ElevArk.

- [x] **35.1 Slå sammen to elever** (SPEC §7.1, «Slå sammen med…» i ⋯-menyen i 9.11). Ikke bygget. Det er sikkerhetsnettet for duplikater ved import. Bygget 15.11: «Slå sammen med…» i ⋯-menyen på elevkortet (`data/slasammen.ts`), én transaksjon, kan angres.
- [x] **35.2 «Åpne i Samtaler →»** på en kommende muntlig vurdering tok deg ut av elevkortet til den gamle samtaletrekkeren. Heter nå «Åpne tidsplanen →» og åpner vurderingen over kortet (§29). Bygget 15.11.
- [x] **35.3 Utkast** fra i fjor er dempet og merket «utkast» på elevkortet, som i resten av appen (§24). Bygget 15.11.
- [x] **35.4 «Sitter foran»** (31.1) hører til eleven, men kan bare ses og settes i klassekartpanelet. Bør stå i Klassekart-boksen på elevkortet. Bygget 15.11: «Skal sitte foran» i ⋯-menyen, og en linje over Klassekart når det er satt.
- [x] **35.5 Mål fra mentorsamtalene** («Til neste gang») vises i mentorarket og Følg opp, men ikke på elevkortet. Avklar om de skal stå under «Åpent for <fornavn>». Bygget 15.11: åpne mål står under «Åpent for …» og krysses av der.
- [x] **35.6 «Ny møtelogg» (M) og «Nytt notat» (N)** gjør nøyaktig det samme. Enten én linje i menyen, eller M som åpner med «skal følges opp» klar. Bygget 15.11: M er «Nytt oppfølgingspunkt» (åpner med «Skal følges opp» krysset av).
- [x] **35.7 Flere elever samtidig:** bare Mentorelever og Slett er bygget. Fag og klasse for mange på en gang mangler (bestillingen i `docs/bestilling-masseredigering.md` er ikke tegnet). Bygget 15.11: «Fag» og «Klasse» i valglinja i Elever (legg i / ta ut av fag, flytt til klasse eller ingen klasse). Den døde lenka «Trekk rekkefølge og tema» til den gamle samtaletrekkeren er fjernet fra vurderingsfeltene.

## 36. Oppsettet som sjekkliste (16.11) — tegnet

Tegninger: `docs/lerret/OppsettSjekkliste.dc.html` og `docs/lerret/Klikkregler.dc.html`. Fra brukertesten 16.11: mindre datakyndige visste ikke hvor de skulle trykke i oppsettet. Forbilde: Vipps.

- [ ] **36.1 Én side med fire steg:** Skoleåret · Fag og klasser · Klasselister · Timeplan. Ett steg åpent om gangen; ferdige steg blir én linje med hake og oppsummering og kan åpnes igjen. Framdriftslinje øverst («Steg 2 av 4»), stegene kan trykkes. «Ta meg til appen, jeg gjør dette senere» alltid øverst til høyre; «Hopp over» på hvert steg.
- [ ] **36.2 Skoleåret:** «Jeg har en oppsettfil fra en kollega» (viser hva som ble hentet: skoleår, ferier, rom, fagliste; aldri elever) eller «Jeg setter opp selv» (første og siste skoledag, ferier med Fjern og «+ Legg til ferie eller fridag»).
- [ ] **36.3 Fag og klasser:** søket og «Fagene dine» er to adskilte flater. Valgt fag står som «✓ Lagt til» i søket. Synlig «Fjern faget» med Angre. Hvert kort: «Du har faget i» Klasser / Grupper, med det vanlige forhåndsvalgt (programfag = grupper, fellesfag = klasser) og forklart. Programfag med én gruppe viser bare «Én gruppe» og «Jeg har faget i flere grupper». Samfunnskunnskap vg1/vg2 må kunne velges.
- [ ] **36.4 Datamodell:** i dag kan et fag bare finnes én gang per skoleår og det finnes ikke grupper. Trengs: flere grupper/klasser per fag i samme år, hver med egne økter, elevliste og dager. `fagtype` fra Udir må med i `grep-fag.json` (skriptet leser den, men den skrives ikke ut). Spec-seksjon før kode. **Spec skrevet 30.11: SPEC §3.2.1** (hver klasse/gruppe er sin egen `skolear_fag`-rad med `gruppe`, `klasse_id` og `felles_plan_id`; ny unik nøkkel; øktkoden får gruppenavnet; oppsettfila har faget én gang).
- [ ] **36.5 Felles årsplan:** når et fag får klasse/gruppe nr. 2, spør én gang «Skal Gruppe 2 følge samme årsplan som Gruppe 1?». Ja = planen legges inn på den andres egne dager; endringer kopieres over bare når læreren ber om det. Kan kobles fra.
- [ ] **36.6 Klasselister:** én flate per klasse og gruppe, alle synlige. «Lim inn liste» viser først en forhåndsvisning («Vi fant 22 elever», kjent elev fra annet fag, overskriftslinje hoppes over), så «Legg inn 22 elever». En klasse i flere fellesfag limes inn én gang. Navn som vanlig tekst, ikke brikker.
- [ ] **36.7 Timeplan:** dagknapper per fag/klasse; klokkeslettet står under hver valgt dag og kan endres per dag. Til høyre «Uka di» (fyller seg mens du velger) og «De første øktene» i årsplan-stil med uke, dag, dato, tid, fag og høstferien. Varsel når to økter havner samtidig.
- [ ] **36.8 Slutt:** «Økta er klar!» med «3 fag · 26 elever · 228 økter lagt ut for hele året» og «Åpne I dag». Etter «senere»: rolig påminnelse øverst på I dag til oppsettet er ferdig, med «Fortsett oppsettet» rett til steget som mangler.
- [ ] **36.9 Klikkregler for hele appen** (Klikkregler-tegningen): én hovedknapp per skjerm; knapper ser ut som knapper, minst 36 px; verb på knappene; ingenting viktig bare bak hover/høyreklikk/hurtigtast; du ser hva som skjedde; alt kan angres i stedet for «Er du sikker?»; tomme flater viser vei; lesbar tekst (14 px, kontrast 4,5:1); ramme i ramme bare når den indre kan trykkes.

## 37. Mentorsamtaler: notatene samlet (30.11) — tegnet

Tegning: `docs/lerret/Mentornotater.dc.html`. Lese alle notatene uten å klikke seg inn på hver elev.

- [x] **37.1 Fanen «Notater»** i mentorsamtalene, ved siden av Planlegg · Gjennomfør · Oppsummering.
- [x] **37.2 Én runde:** alle samtalene i runden under hverandre med hele notatet, dato, lengde, hvem som var med, «Mål til neste gang» og «Mål fra forrige samtale» (nådd / ikke nådd). Tall øverst (holdt, møtte ikke, igjen, mål satt, følges opp), søk som markerer treff, filter (Holdt, Møtte ikke, Ikke holdt ennå, Følges opp), «Lukk alle» / «Åpne alle», og hver samtale kan lukkes for seg.
- [x] **37.3 Ark per elev:** navnet i lista åpner et ark over siden (§29) med alle samtalene med eleven som tidslinje, «Trives med», «Følges opp», forrige/neste elev og «Åpne elevkort». «+ Ekstra samtale» legges til her.
- [x] **37.4 Hele året:** tabell med elev × runde; hver rute viser dato, starten av notatet og én fast mållinje nederst som kuttes med «…» (alle mål ved hover). «+ Ny runde» legger til en kolonne for hele klassen og sender deg til Planlegg.
- [x] **37.5 Notatene vises aldri** i fag, karakterer, eksport, kalender eller oppsettfil.

Bygget 30.11 (`skjermer/mentor/Notater.tsx`, `data/mentornotater.ts`): fanen Notater med Én runde / Hele året, arket per elev med tidslinje, «Trives med» (ønskene), «Følges opp» (mål som ikke er nådd) og «+ Ekstra samtale». Den ekstra samtalen er en egen samtaledag uten fag og runde, så notatet holdes unna eksport som de andre; den kan dukke opp som en trekning under Samtaler › mentor. Personverntesten sjekker at ingen utgang leser `mentornotater`. Notatet kan skrives i arket per elev; i runden er det bare til lesing.

## 38. Uten slop (30.11) — godkjent, bygges 30.11

Tegninger: `docs/lerret/UnslopRetning.dc.html`, `UnslopIdag.dc.html`, `UnslopOktkort.dc.html`, `UnslopMentor.dc.html`, `Navnekort.dc.html`. Samme app og funksjoner, nytt uttrykk. Rolig ramme, farge bare der den betyr noe (trafikklys, fag, elevbilder).

**Avklart 30.11:** IBM Plex Sans. Fagfarge som svakt farget flate på øktene i uka. Paletter beholdes (5.5), med Blekk som ny standard og mulighet for egne. Tast 4 = ikke i økta. Den store «timen som linjal»-ideen er droppet; resten står som tegnet.

**Bygges i dag (38.1–38.7), resten senere:**

- [x] **38.1 Tokens.** Ett sett i `tema.ts`/CSS, som de eksisterende palettene bygger på: flate #ffffff, sidemeny #f3f3f1, hevet #f4f4f2, linje rgba(28,28,26,.08), tekst #1c1c1a / #55534e / #6f6c66, aksent (Blekk) #24468a, valgt #edf1f8, grønn #2f8a43, gul #b98a12, rød #c0392b. Radius 6 på kontroller, 8 på flater. Skygge bare på ark og menyer som ligger over. Bygget 30.11: tokenene i `index.css` (`@theme`, lys og mørk), de samme fargekodene i `ui/tema.ts` (`TOKENS`, `TRAFIKKLYS_HEX`). Trafikklyset som stod som fargekode i fem skjermer, bruker tokenene; de lilla skyggetonene er byttet til aksent og nøytral grå.
- [x] **38.2 Paletter (5.5) på de nye tokens.** «Blekk» blir standard. De seks eksisterende palettene beholdes og oversettes til samme sett roller (flate, sidemeny, aksent, valgt). Ny: «Egen …» i Utseende, der man velger aksent og flatetone selv (fargevelger + forhåndsvisning), lagres lokalt og følger med i oppsettfila. Lys/mørk som før. Bygget 30.11: Blekk først og standard (den som hadde Fiolett, den gamle standarden, får Blekk én gang; Fiolett kan velges igjen). «Egen …» med aksent og sidemeny-tone, forhåndsvisning, og valgt-fargen og mørk modus regnet ut fra de to. Følger med i oppsettfila (`innstillinger.palett_egen`) når den er i bruk, og legges under Egen hos mottakeren uten å bytte palett. **SPEC §8.2** (tabellen «Innhold») må få en linje for den.
- [x] **38.3 Skall:** fjern de uskarpe fargeflekkene, frostet glass og vindusrammen. Sidemeny som flat kolonne med hårstrek, uten hurtigtaster ved menypunktene (de står i ⌘K og «?»). Logo i svart/hvitt. Bygget 30.11: fargeteppet og all uskarphet er borte; sidemenyen er en flat kolonne med hårstrek, verktøylinja en flat linje med strek under, og hovedflaten går ut til kanten. Menyer, ⌘K og ark har tett flate med skygge. Hurtigtastene står som hint når musa er over menypunktet. Valget «Glass» i Utseende er tatt bort, siden det ikke lenger er noe glass å slå av (`ui/glass.ts` slettet).
- [x] **38.4 Skrift:** IBM Plex Sans (lokal fil, ingen nettverk), vekt 400/500, 600 bare for små overskrifter. Ingen mono: tall med `font-variant-numeric: tabular-nums`. Bygget 30.11: IBM Plex Sans 400/500/600 i `public/fonts/` (latin og latin-ext, lisensen i `OFL-IBM-Plex.txt`), Geist er fjernet. `font-mono` er samme skrift med tabellsifre. Sjekket mot Geist med samme data i WebKit: ingen nye brudd eller kutt i mini-uka, Karakterer eller sidemenyen.
- [x] **38.5 Felleskomponentene:** segmentvelger blir understrekede faner med bredden til fet skrift reservert (ingen layout shift); piller for status blir farget ord; chips/filtre som understreket tekst der det går. Endres i komponentene, ikke side for side. Bygget 30.11: `Bryter` er understrekede faner med en usynlig fet kopi som holder bredden (målt i WebKit: 0 px forskyvning). Nye `Statusord` og `Filterlenke` i `ui/felles.tsx`. Statusord brukes for «n min igjen» og når økta er, «mentorelev» og «utkast», og «n av m» i vurderingsarkene. Filterlenke brukes av fagfiltrene og filtrene i Elever og Vurderinger. Filteret i Klassen (med avkrysning) er uendret.
- [x] **38.6 I dag:** økta som pågår i blå boks øverst (tittel, rom og tid, «Fra forrige økt», «Neste i dag», «Skår økta» nede til venstre). Mini-uka som i dag (35 px/time), men øktene har svakt farget flate i fagfargen (`color-mix(in oklab, fag 15%, white)`), fagkode i fagfargen, pågående økt med blå ramme. Listene under i tre kolonner: «Rød, borte eller ikke sett sist», Gjøremål, Frister. Bygget 30.11: boksen øverst viser økta som pågår, ellers den neste i dag (`nesteIDag` i `data/dagen.ts`); «Skår økta» når den pågår, «Åpne økta» før, ↵ som før. Når dagens økter er over, står lista over dagens økter som før. Mini-uka på I dag har 35 px per time; fagfarget flate og fagkode i fagfargen gjelder også uka i Kalender. Listene: «Rød, borte eller ikke sett sist» (én rad per elev, Se alle), Gjøremål og Frister (tittel, og fag og «n av m ført» under). I Full i tillegg Uka, Elever som glipper, Innsats over tid og timeregnskapet nederst, som før. Avvik fra tegningen: Enkel viser boksen og de tre listene, ikke uka (som før).
- [x] **38.7 Tast 4 = ikke i økta.** I skåringen: 1 rød, 2 gul, 3 grønn, **4 ikke i økta**. 0 gjør ingenting lenger. Oppdater tastestripa, «?»-hurtigtaster, ⌘K-hjelpen, høyreklikk-menyen (§33.4), guiden og tester. Data endres ikke, bare tasten. **SPEC §5.1 må oppdateres av Fredrik** (tabellen sier `0`). Bygget 30.11: regelen ligger i `taster(verdier, "skaring")` i `skala.ts`. I skåringen får «ingenting her» tasten etter de andre verdiene (trafikklyset: 4), og 0 gjør ingenting. Vurderinger beholder 0 for «ikke levert». Tastestripa, «?», ⌘K-hjelpen, skalabyggerens forhåndsvisning, guidene (Mac og Windows), README og hjemmesiden sier 4. Prøvd i WebKit: 0 endrer ingenting, 4 gir «1 borte». Høyreklikk-menyen (§33.4) finnes ikke ennå, og må få 4 når den bygges.
- [x] **38.8 Øktkortet:** bare det valgte trafikklyset vises, med form; elevbilde (32 px) på hver rad, initialer når bilde mangler; valgt rad med blå tone, ikke venstrekant. Plan med tid i margen. Bygget 30.11: med musa over raden kommer alle valgene fram til høyre, så skåring med mus virker som før.
- [x] **38.9 Mentornotater:** elevbilde ved navnet, dato i margen, notat i midten, mål til høyre; luft i stedet for streker og kort.
- [x] **38.10 Fjern i resten av appen** når sidene likevel røres: kort i kort, farget venstrekant, pulserende prikker, prikker (·) mellom ord, piler på knapper, versaler med sperring, unødvendige skillelinjer. Gjort 10.12: midtprikkene er komma (tall etter en tittel i parentes, tom celle –), pilene er borte fra knappene, menyoverskriftene er ikke lenger versaler, den ubrukte pulsen er fjernet, og gruppene i klassekartet har tynn kant i stedet for farget venstrekant. Planlinjene lagres fortsatt som «Film · 15 min» (lagringsformat). Kort i kort og skillelinjer er ikke gått gjennom systematisk; ta dem når sidene røres.
- [x] **38.11 Lær navnene** (`Navnekort.dc.html`): kort med bilde foran og navn bak i en ekte bunke (neste kort ligger under og løfter seg, ingenting hentes inn). Mellomrom snur, → kan, ← ikke ennå, ⌘Z angre. Hvem: hele gruppa / bare de jeg ikke kan / nye. Ferdig: «11 av 16 sitter» og «Øv på de 5 igjen». Fra «Lær navnene» i øktkortet, Elever og klassen. Hvem man kan lagres lokalt, deles aldri. Mekanismen som Flipper (`kortsett/Kortsett/Views/Practice/CardPracticeView.swift`). Bygget 30.11 (`skjermer/LaerNavn.tsx`): fra «Lær navnene» i øktkortet, i Elever (elevene som står i lista) og i Klassen. Hvem man kan, ligger i localStorage på maskinen, ikke i basen, og følger aldri med noe sted. Avvik: «Nye denne uka» er «Ikke øvd på ennå», for eleven har ingen dato for når den ble lagt inn. Siden som vises, byttes midt i vendingen; WebKit tegnet baksiden speilvendt gjennom forsiden med bare `backface-visibility`.

- Regel (30.11): ingen midtprikk (·) som skilletegn i tekst. Bruk komma («9 av 16 skåret, 1 ikke i økta», «1STA, HIS3, mentorelev»). Gjelder hele appen; let etter « · » og join(" · ") i src.

## 39. Samtaleoppsettet og dra og slipp overalt (30.11) — tegnet
Tegning: docs/lerret/UnslopSamtaler.dc.html. Avklart 30.11: samtaleoppsettet er kritisk og skal se bra ut, og dra og slipp skal være smooth og likt i hele appen.

- [x] 39.1 Vurderingen er en vanlig side med sti («Vurderinger og samtaler / HIS3»), ikke et ark over lista med tom venstrekolonne.
- [x] 39.2 Toppen: tittel med fagfarge, «Muntlig · Karakter 1–6 · frist ons 16.9» som klikkbare deler, beskrivelsen rett under. «Om vurderingen»-skjemaet nederst og VERSAL-etikettene forsvinner. Faner Planlegg / Gjennomfør / Resultater under.
- [x] 39.3 Tidsplanen er hoveddelen (venstre). Innstillingene står i en smal kolonne til høyre, i den rekkefølgen du fyller dem: Når (dager, samtale, pause), Hvem (Én og én / I grupper, gruppestørrelse, rekkefølge Alfabetisk / Trukket), Oppgaver, Slik vurderer du, og til slutt «Slett vurderingen og tidsplanen».
- [x] 39.4 Ingen «Lag tidsplan»-knapp: planen regnes ut på nytt med en gang noe endres. «Trekk rekkefølge» blir fanen Trukket med «Trekk på nytt». «Trekk oppgaver» står i Oppgaver-delen og vises først når det finnes oppgaver. Ingen terning-emoji.
- [x] 39.5 Når planen ikke går opp: en rød strek i selve tidsplanen der økta slutter, med «10 grupper får ikke plass i økta, som slutter 10:00», «Legg til tor 17.9» (neste økt i faget) og «3 per gruppe». Tidene etter streken er røde. Den løse røde setningen over skjemaet forsvinner.
- [x] 39.6 Navn i tidsplanen er ikke piller: elevbilde 24 px (initialer som reserve) og «Fornavn E.». Navnene står på linje: hver gruppe er et grid med faste kolonner (repeat(4, 140px)), så elev 1, 2 og 3 står rett under hverandre, også i gruppene som er én større. Tom oppgaveliste er én linje og «+ Ny oppgave», ikke en stiplet boks. Steppere (− 12 min +) i stedet for pille i pille.
- [x] 39.7 Dra i tidsplanen: hele raden dras (grep ved hover), tidene står stille og gruppene glir. Et navn dras over i en annen gruppe, som lyser svakt blått. Esc avbryter, ⌥↑/↓ flytter raden med fokus. Bygges på src/ui/dra.ts, ikke HTML5 dataTransfer som samtaler/Timeplan.tsx bruker i dag (det gir nettleserens spøkelsesbilde og ingen glidning).
- [x] 39.8 Dra og slipp er én mekanikk i hele appen (src/ui/dra.ts, DESIGN.md §8): kortet følger pekeren med svak skygge, naboene glir unna når 30 % er dekket, 240 ms cubic-bezier(0.2, 0.8, 0.2, 1), kortet glir på plass ved slipp, 4 px terskel, klikket etter et drag teller ikke, Esc glir tilbake, ⌥↑/↓ som tastaturvei, autoscroll nær kanten. I dag bruker bare Okter.tsx og Oktplan.tsx dra.ts. Gå gjennom de andre som har onPointerDown, og flytt alt som er drag over: samtaler/Timeplan, tidsplan/Tidsplanliste, ArsTavle, Aret, Klassen, KlassekartGrupper, KlassekartRom, KlassekartKart, muntlig/GjennomforGruppe og innstillinger/Skalaer. Mangler dra.ts noe (fri plassering i klassekartet, flere lister), utvid dra.ts i stedet for å lage en egen variant. Nye regler får tester i dra.test.ts.

## 40. Elevkortet i økta (30.11) — tegnet
Tegning: docs/lerret/UnslopElevkort.dc.html. Avklart 30.11: det som irriterer mest er vekta på tekstene og alle gjentakelsene. Panel ved siden av lista skal prøves i stedet for ark oppå ark.

- [x] 40.1 I øktkortet åpnes eleven i et panel til høyre for elevlista (der Plan og Øktlogg står), ikke som et ark over øktkortet. Ingen skygge, bare en strek. Lista er synlig hele tiden, og valgt elev er markert i den. ↑/↓ bytter elev og panelet følger med, Esc lukker og viser Plan og Øktlogg igjen, ↵ åpner. Navigeringen fra kortene beholdes: pilene og «6 av 17» i panelhodet. Utenfor økta (Elever) er det fortsatt det store kortet.
- [x] 40.2 Hodet: elevbilde 48 px (initialer som reserve), navn 20 px/500, «1STA · HIS3 · mentorelev» under. Den grå silhuetten og esc-pillen forsvinner.
- [x] 40.3 Øverst: «I denne økta» med Rød / Gul / Grønn / Ikke i økta (tast 1–4) og et notatfelt (N). Skåren du setter her er den samme som i lista. «sist: rød» til høyre.
- [x] 40.4 Kjønn flyttes til Rediger (⌘E). Det vises ikke på kortet.
- [x] 40.5 Innsats: bare månedene så langt, med de vanlige skåremerkene (10 px), og en linje med antall («8 grønn · 5 gul · 2 rød · 1 ikke i økta»). Ingen forklaring med seks oppføringer og ingen tomme ruter for måneder som ikke har kommet.
- [x] 40.6 Tekstvekt: navnet er det største på kortet. Notater og vurderinger er 14 px/400, dato i t3 til venstre, resultat 500 til høyre. Ingen «Økt»-pille, ingen ikoner i bokser, ingen 20 px notattekst. Seksjonsetiketter 13 px/600 som ellers.
- [x] 40.7 Notater: de tre siste, med hvor de kom fra i liten t3-tekst under, og «Alle N». Vurderinger som en enkel tabell (tittel, dato, resultat). Karakterberegningen («Beregnet · høst · vår») fjernes fra elevkortet i økta.
- [x] 40.8 Klassekart, grupper og fravær samles i én blokk «I klassen», som en liste med etikett til venstre (t2, 140 px) og verdi til høyre, én per linje: Sitter ved, Gruppe, Kan ikke sitte med (én for eleven, ikke én per kart, med «Legg til»), Fravær. Ikke to kolonner side om side. «Kartet er ikke brukt ennå» vises ikke.
- [x] 40.9 Fravær er én verdi («0 av 21 økter, 0 %»). Ved 10 % eller mer blir den rød med «på grensen». Ingen tom stolpe og ingen forklaringstekst.
- [x] 40.10 De to forklaringene nederst slås sammen til én linje: «Arbeidsmateriale for deg. Kjønn og bilde vises bare her, og helse og hjemmeforhold hører ikke hjemme her.»

## 41. Sju sider uten slop, pluss kopimal (1.12) — tegnet
Tegninger i docs/lerret/: UnslopOktPlanlegging, UnslopFolgOpp, UnslopFagoversikt, UnslopGrupper, UnslopFagside, UnslopMentorPlanlegg, UnslopSamtaletrekker, UnslopKopimal. UnslopSamtaler er oppdatert (slett i ⋯-menyen).

- [x] 41.1 Planlegging i øktkortet: samme hode som skåringen («40 min igjen» i blått ved tidsstripa). Rekkefølge: dato, tid, rom og periode; kompetansemål; Til elevene (agenda, lekse); Plan som liste med starttid, navn og minutter (− 10 min +), ny aktivitet med ↵ («Oppsummering 10»), pause på egen linje; Kladd som vanlig hvitt felt. «Fra forrige økt» står her og ikke i skåringen. Vis i Økter og Slett økta i ⋯-menyen.
- [x] 41.2 Følg opp: filtrene er faner med antall. Én rad per elev, ikke kort. Grunnen er én setning med farget første ord («Rød to økter på rad», «Borte man 30.11, ikke meldt», «Avtale fra mentorsamtalen …»). Avkrysning først i raden = fulgt opp, raden går til «Fulgt opp i dag», ⌘Z angrer. Notat og Til samtale bare på valgt rad. Taster: ↑↓, mellomrom, N, S, ↵.
- [x] 41.3 Fagoversikt: ingen kort. Timer, neste økter og kommende vurderinger på én rad med streker. Undertekst i tre grupper («3STB, 32 elever», «Man 12:30 og ons 08:30 i rom 118», lenke til læreplanen). Klassen økt for økt med fanene «Siste 15 / Hele året», skår rett etter navnet. «Faktisk fravær» med grensen i grått; farge først ved halvveis. Fanen «Innstillinger for faget» helt til høyre (erstatter «Rediger fag»).
- [x] 41.4 Grupper: én hovedknapp (Stokk ⌘R); Lagrede grupper og Del (Kopier til Teams, Bilde til elevene, Skriv ut) som menyer. Kilde som nedtrekk. Valg på to linjer. «Ikke til stede: navn» med «Ta med likevel» (legger i minste gruppe) eller dra inn. «Vis siste skår» av som standard; skår aldri på bildet til elevene eller i Teams. Navn på hele inndelingen + Lagre; lagrede inndelinger kan velges i ny vurdering (Hvem › I grupper) og som start for klassekart. Gruppene som kolonner, navn dras mellom dem (dra.ts). *Lagrede grupper kan velges i muntlig vurdering (Hvem › I grupper › Bruk grupper) og som «Start fra gruppene» i klassekartet.*
- [x] 41.5 Fagside: «Innstillinger for faget» som fane helt til høyre, erstatter Rediger fag, «Fag i dette skoleåret» og faginnstillingsarket. Rekkefølge: Faget (navn, kort navn, Udir-kode, farge), Grupper (én eller flere, hver med elever, dager og tid, rom, årsplan «egen / følger Gruppe 1»; SPEC §3.2.1), Timer og økter som tre setninger med felt, Vurdering, Årsplanen, Elever, Arkiver. Felt: grå flate uten kant, kant ved hover, hvitt med blå ring ved fokus. Dette blir felleskomponenten for alle skjemaer. *Flere grupper med datamodellen i SPEC §3.2.1 (migrasjon 043). «Hent endringene fra Gruppe 1» står under Endre på fagsiden, ikke i Økter.*
- [x] 41.6 Mentorsamtaler: samme side og tidsplan-komponent som muntlig vurdering, uten karakter. Når-blokken: hver dag én rad med tider som felt; «Samtalene varer [20 min] med [5 min] pause mellom.» Elever uten tid samles i ett svakt rødt felt i tidsplanen med «8 elever har ikke fått tid ennå» og «Legg til dag». Gjennomfør: mål fra forrige gang (Nådd / Pågår / Ikke nådd), samtaleguide, notat, mål til neste gang; smal kolonne med oversikt og «Trives med». Personvernforklaringen én gang nederst. Slett runden i ⋯-menyen. *Dagene har slutttid; elever uten tid står samlet med «Legg til dag».*
- [x] 41.7 Samtaletrekker: samme tidsplan som muntlig, med oppgave per elev. Dagene som små overskrifter. Notat, Lås og Møtte ikke som ord på valgt rad, ikke ikoner. Vis: Tidsplan / Fordeling / Alfabetisk. Markdown, Skriv ut og Slett i ⋯-menyen. *Muntlig vurdering åpnes på den muntlige siden også fra Økter. Lås per elev finnes bare i den gamle trekkersiden, som står igjen for trekninger uten vurdering.*
- [x] 41.8 Kopiering til Teams: malen ligger i Innstillinger › Kopiering og kan være ulik fra lærer til lærer. Felt: {uke} {dag} {dato} {tid} {rom} {fag} {tema} {agenda} {lekse}. # = overskrift, **…** = fet. Linjer med tomt felt utelates. Standard: «# Uke {uke}», «# {dag} {dato}, kl. {tid}», «**Agenda:** {agenda}», tom linje, «**Lekse til neste gang:** {lekse}». Kopieres som HTML med ren tekst som reserve. Bare Til elevene, aldri plan, kladd eller elevdata.
- [x] 41.9 Slett-handlinger ligger i ⋯-menyen og høyreklikk, aldri som løs grå tekst nederst på siden. *Gjort i øktkortet, Føring, muntlig, mentor, fagsiden og samtaletrekkeren.*

## 42. Mot lansering i juleferien (10.12)

Lærere har tid i juleferien, og da skal Økta kunne selges. Rekkefølge:
høyreklikk (§33) først, så midtprikkene og 38.10, så §0.

- [x] **42.1 Oppsettfila virker ikke.** Fredrik prøvde den med kolleger i
  oktober, og det gikk ikke. Finn feilen med en ekte fil mellom to baser
  før den rettes.
  Gjort 10.12: fila fra dummybasen gikk riktig inn i en tom base, i
  datalaget og i veiviseren. Feilen satt rundt: feil under lesingen
  forsvant (så det så ut som ingenting skjedde), en dobbeltklikket fil som
  ikke kunne leses ga ingen melding når appen var satt opp, og det fantes
  ingen Avbryt, Velg en annen fil eller Tilbake. Alt det er på plass. Ikke
  prøvd i en bygget app med en kollega ennå.
- [ ] **42.2 Hjemmesiden for salg.** Ny runde mot lansering: hva som
  selges, til hvem og hvordan. Bildene er fra oktober (lilla og glass), og
  siden bruker fortsatt Geist. Tegnes før den bygges.
- [ ] **42.3 Bidragskalkyle for et abonnement.** Pris, kostnader og hva
  som blir igjen per lærer, inkludert Claude-abonnementet med flere tokens.

## 43. Egne kolonner i Karakterer, og deling med eleven (10.12) — tegnet
Tegninger: docs/lerret/UnslopKarakterer.dc.html, UnslopElevkort.dc.html (Del med eleven), UnslopKopimal.dc.html.

- 43.1 Karakterer: knappen + etter siste kolonne lager en kolonne du fører inn selv, for vurderinger holdt utenfor Økta eller midttermin. Vindu ved knappen: navn, dato, hva som føres inn (Karakter på en skala / Karakter og kommentar / Tekst / Avkrysning), skala, «Teller i karaktergrunnlaget» med vekt (valg per kolonne), «Vis i kalenderen». Ingen egen midtterminstype: midttermin er en vanlig kolonne.
- 43.2 En slik kolonne er en vurdering i datamodellen, merket «ført inn» i kolonnehodet. Den vises på elevkortet under Vurderinger og i kalender og årsplan som en hendelse bare læreren ser. Den sendes aldri ut til elevene via kalenderen.
- 43.3 Kolonnehoder: navn (kuttes med …), dato og type under. Celler redigeres der de står; ↵ og ↓ går til neste elev. «Beregnet» regner bare med kolonner som teller.
- 43.4 Del innsatsen med eleven (elevkortet, ved Innsats): periode (siste 4 uker / denne perioden / hele året); som tabell (standard: Uke, Dato, Innsats med 🟩🟨🟥⬛ og ord, kopieres som HTML-tabell med ren tekst som reserve), tekst (én linje per uke) eller bilde (PNG); hilsen og avslutning læreren skriver selv; forhåndsvisning og Kopier. Bare elevens egen innsats i faget, aldri notater eller andre elever.
- 43.5 Prinsipp (bekreftet 4.12): læreren kan alltid ta ut sine egne data. Regelen om at innsats ikke kopieres til Teams gjelder bare det som vises for flere elever samtidig (klassekart, grupper, bilde til elevene).
- 43.6 Kopimalen (41.8) får feltene {neste} (dag og dato for neste økt i samme fag) og {nestetema}. Standardmalen sier «**Lekse til {neste}:** {lekse}». Finnes ingen neste økt, utelates linja.

Bygget 10.12: 43.1–43.3 (migrasjon 044: `fort_inn`, `innforing`, `vis_i_kalender`; «teller» er vekta, 0 = teller ikke), 43.4 i elevpanelet i økta, 43.6. Kolonnene står i Karakterer, på elevkortet og i månedskalenderen. Gjenstår: kolonnene i ukevisningen og i Året (Året viser bare vurderinger knyttet til økter), og «Del med eleven» på det store elevkortet.

## 44. Fire skjermer til (10.12) — tegnet
Tegninger i docs/lerret/: UnslopMuntligGjennomfor, UnslopOkter, UnslopAret, UnslopNyVurdering, UnslopKlassekart.

- 44.1 Muntlig, Gjennomfør: tidsplanen til venstre (gjennomførte rader viser karakteren til høyre, «møtte ikke» i rødt, valgt rad svakt blå), eleven til høyre. Hode: bilde 48 px, navn, tid og rom, «Møtte ikke (M)» og «Neste elev (⌘↵)». Hovedkolonne: Oppgave (som tekst, ingen terning), Kriterier med avkrysning og antall, Notat. Smal kolonne: Karakter som 1–6-knapper med tast, «Tidligere i faget».
- 44.2 Muntlig, Resultater: tabell over hele bredden (ingen tidsplan ved siden av): Elev, Dag, Oppgave, Kriterier, Karakter, Notat. Over tabellen: «18 av 24 har fått karakter», snitt og fordeling 1–6 som små søyler. Kopier tabell. Karakterene står også i Karakterer.
- 44.3 Økter som liste: ingen avkrysningskolonne (velg med shift- eller ⌘-klikk), fagfilter som avkrysning med fagfarge, ikke piller. Nå-strek med «I dag, man 30.11». Vurdering som farget ord, ikke gul rad. Periode med liten prikk og fullt navn. Ny økt er hovedknappen, Årsplan og + Serie er tekstknapper. «Fagene i år» som fane til høyre.
- 44.4 Året som tavle: periodene som kolonner uten kort og uten fargestreker; overskrift med periodens farge som liten firkant, datoer og kompetansemål som grå tekst. Økter som rader med grep ved hover; tema skrives rett inn. Ferier som grå rad. «− økt / + økt» som tekstknapper nederst. Tidslinje / Tavle som faner, Ny periode og Skriv ut årsplanen som tekstknapper.
- 44.5 Ny vurdering: dialog i utfyllingsrekkefølge: fag, navn; type (Skriftlig / Muntlig / Praktisk / Ført inn); når; skala; hvem (Én og én / I grupper › bruk lagrede grupper eller lag nye); teller i karaktergrunnlaget; vis i kalenderen (ført inn bare for læreren). Kriterier, oppgaver og tidsplan legges til under Planlegg etterpå.
- 44.6 Klassekart: kartlista og rommene i en smal kolonne til venstre, kartet til høyre. Fra kateteret / Fra elevene og Farge (Ingen / Dagens skår / Grupper) som faner. Pultene er hvite med bilde og navn; grupper vises som svak tone med tynn kant i gruppefargen, ingen fargestreker. «Tavle, du står her» nederst sett fra kateteret. Ikke til stede vises som linje over kartet og gjennomstreket på plassen. Dra for å bytte plass (dra.ts), høyreklikk for å låse. Stokk er hovedknappen, Del er meny. I økta åpnes samme kart i panelet ved siden av elevlista, ikke som ark.

## Ikke nå

Ting som er vurdert og lagt bort med vilje. Står her så de ikke dukker opp
igjen som nye ideer.

- Mørk modus — nedprioritert 10.12, tas skikkelig senere. Bruk tokens, så
  det er lett å legge til.
- Lekse i kalenderen (CalDAV, SPEC §8.1) — avventer; i dag går bare
  agendaen ut
- Klasseopprykk — avventer; eieren er usikker på om det trengs

- Fagpresets fra Udirs Grep-API — `scripts/hent_grep.py` finnes, men hører til etter v1
- Synk mellom maskiner
- Distribusjon utenfor egen maskin

---

## Arbeidsmåte

**Én ting om gangen, og commit hver av dem.** Loggen viser at det blir
lettere å se hva som faktisk er gjort.

**Claude Code skriver ikke i SPEC.md.** Den foreslår, du bestemmer. STATUS.md
og denne fila kan den oppdatere fritt.

**Store funksjoner får spec-seksjon før kode.** Det er der uenighet er billig
å oppdage.

## Tilbakemeldinger 21.12 (etter gjennomgangen 17.–21.12)

Står som notater, ikke bestilt som arbeid ennå.

- **Veiviseren kan ikke gjenopptas** etter at skoleåret er laget: greit slik.
- **Skoleruta fylles ut for hånd:** greit, så lenge en kollega kan sende sin i en oppsettfil (fridagene følger med der i dag).
- **«Avlys økta» når året er fullt:** greit slik.
- **Nå-streken** går gjennom tittelen på økta som pågår. Bør kanskje markeres bedre; ikke avgjort hvordan.
- **Felles handlingsliste for høyreklikk (33.3):** jobb for Claude Design, se notatet der.
- **Hjemmesiden (42.2):** tas senere.
