# Status

Pr. 2026-12-21 (§28–41 og kartleggingens gruppe A og B bygget; siste utgivelse 0.6.1, intern pre-release for Apple Silicon). Beskriver hvor appen faktisk står, ikke hva
den skal bli. Fila eies fritt, i motsetning til SPEC.md.

**985 tester i `npm test` og 22 i `cargo test` (Mac), alle grønne.
`tsc --noEmit` er ren. `npm run build` går gjennom. 43 migrasjoner.** Testene kjører på GitHub ved hver push (`tester.yml`, Mac).

Utseendet står i `DESIGN.md`, som beskriver appen slik den er bygget.
Lerretet (`docs/lerret/`) er fasit for det som er tegnet.

## Gjennomgang etter feil og ujevnheter (17.–21.12)

Appen er gått gjennom skjerm for skjerm i prøvebenken (WebKit mot en fersk
dummybase, og mot en tom base for oppsettet). Arbeidet ligger på grenen
`opprydding-17-12`, én commit per ting. Ikke prøvd i en bygget app.

- **Øktkortet:** kortene under Klassekart (K) og Vurdering (V) gikk ut over
  arket; de festes nå til høyre i raden. «Lær navnene» fra økta dekker hele
  vinduet. Med elevpanelet åpent i et smalt vindu (1024) ble elevlista
  klemt til «A…»; panelet tar nå høyst 62 %, lista viser navnet, og
  skåreknappene i panelet følger ordet og brytes (også for skalaer med
  flere verdier enn trafikklyset).
- **Karakterer:** egne kolonner har ikke svevekort (det la seg over cellene
  du skrev i); en karakter som ikke finnes på skalaen, blir ikke stående i
  cella. Kolonnene står ikke under «Knytt til en vurdering» i økta og blir
  ikke med i «Hent fra i fjor».
- **Økter:** Esc lukker Ny økt og Ny serie uansett fokus; Ny økt foreslår i
  dag når året er lagt ut; periodekolonnen vokser med vinduet. Ny serie
  sier fra når skoleruta ikke har ferier.
- **Oppsettet:** fagsøket setter fagene i videregående først (17.7) og
  tåler flere ord; forslaget til første og siste skoledag er alltid en
  mandag og en fredag; nye fag får farge fra ulike familier; «✓ Lagt til»
  i søket; kjønn i forhåndsvisningen er ikke et varsel.
- **Elevkortet:** «over grensen» over 10 %, «forfalt 11.12», og måneden vi
  er i rulles inn i Innsats gjennom året.
- **Fagoversikt:** «Går godt» tar ikke med den som har vært mer borte enn
  til stede.
- **Samtaler:** «+ Legg til dag» lukker menyen; en ny dag er neste
  skoledag (i dag ga «5 av 16 holdt» med en gang); «Åpne timeplanen» på I
  dag går til en side med tittel.
- **Året som tavle:** «mål 1, 2, 4» i stedet for Udirs koder.
- 18.2: «BPG» er borte fra appen, testene og docs (SPEC §8.2 har det ennå).
- Sett, ikke rettet: se rapporten til Fredrik 21.12 (veiviseren kan ikke
  gjenopptas etter at skoleåret er laget; skoleruta må fylles ut for hånd;
  «Avlys økta» gjør ingenting når året er fullt; nå-streken går gjennom
  tittelen på økta som pågår). En React-advarsel fra notat-editoren
  («Cannot update a component while rendering») dukket opp to ganger i
  benken og lot seg ikke gjenskape; stakken går gjennom WebKits
  fjernstyring, så den er trolig et utslag av benken, ikke appen.

## Egne kolonner og deling med eleven, §43 (10.12)

- Migrasjon 044 legger til `vurdering.fort_inn`, `innforing` og
  `vis_i_kalender` (bare nye felt, test i `migrering044.test.ts`). En
  kolonne ført inn i Karakterer er en vanlig vurdering; «teller» er vekta.
- Kolonnene holdes utenfor fristene på I dag, Vurderinger og samtaler,
  fagoversikten og den automatiske koblingen til økter. Kalenderstrømmen og
  CalDAV leser aldri vurderinger (test i `egenkolonne.test.ts`).
- {neste} og {nestetema} i kopimalen. «Del med eleven» i elevpanelet.
- Ikke prøvd i selve appen; bare tester og typesjekk.

## Prioritert nå (10.12)

Mot lansering i juleferien, når lærere har tid til å se på appen.

1. **Høyreklikk (§33)** — viktigst. Gjenstår 33.3, resten av 33.5, 33.6,
   33.7, 33.9 og 33.10.
2. **Midtprikkene og 38.10.** Rundt 180 « · » står igjen i koden, pluss
   versaler, farget venstrekant og piler på knapper.
3. **Uleselig database (ARBEIDSLISTE §0).** Basen er ikke ødelagt når den
   er laget av en nyere versjon; feilskjermen har bare ingen vei ut. Det
   eneste stedet å bytte database er Innstillinger › Sikkerhetskopi, som
   ikke kan nås derfra (`App.tsx`, `if (feil)`).
4. **Oppsettfila virker ikke** hos kolleger (oktober). Finn feilen.
5. **Hjemmesiden og salg**, med en bidragskalkyle. Bildene er fra oktober
   og siden bruker fortsatt Geist.
6. **Mørk modus** er nedprioritert og tas skikkelig senere.

**Nærvær (avgjort 20.10, bekreftet 10.12):** en elev som ikke er skåret,
var til stede, men læreren har ikke sett noe å vurdere i økta. Bare tast 4
(«ikke i økta», lagret som `0`) er fravær. Koden regner allerede slik
(fravær = skåringsrader med `teller_ikke = 1`). SPEC §3.3 (avsnittet «Økta
er avholdt …») sier fortsatt at elever uten trykk er `0`; forslag til ny
tekst er gitt Fredrik.

**ARBEIDSLISTE §5–§20** har mange åpne bokser for ting som er bygget (se
rundene under). Lista er ikke ryddet.

## Sju sider uten slop, §41 (02.12)

- Bygget etter tegningene i `docs/lerret/Unslop*.dc.html`, sammenlignet
  bilde mot bilde i WebKit mot dummybasen.
- Felles: skjemafeltet `.felt` og `Setningsfelt`, ⋯-menyen (`Mermeny`),
  faner med antall, tidsstripa i øktkortet (`Okttidsstripe`).
- Øktkortets Planlegging, Følg opp, Fagoversikt, Grupper, fagsiden
  («Innstillinger for faget», erstatter Rediger fag, Fag i år og arket med
  faginnstillinger), mentorsamtalene som side, Teams-malen under
  Innstillinger › Kopiering til Teams.
- Migrasjon 042: `samtalemal.status` (Nådd / Pågår / Ikke nådd).
- Flere grupper per fag (SPEC §3.2.1, migrasjon 043 og viewet
  `fagvisning`), mentordager med slutttid og «ikke fått tid», lagrede
  grupper i muntlig og klassekart, og muntlig fra Økter på den muntlige
  siden (02.12).

## Kartleggingen, gruppe A og B (01.12)

- Alle skjermer er gått gjennom med skjermbilde mot dummybasen
  (`docs/kartlegging/`, i git fra 07.12; bare oppdiktede elever). C-sidene er tegnet som §41.
- A, felles: etiketter i vanlig skrift, ikoner uten ruter, fagfiltre som
  tekst, knapper med radius 6, ingen emoji eller esc-pille.
- B, side for side: I dag, Økter, Kalender, Elever, Vurderinger, Føring
  (samme topp som muntlig), muntlig Resultater, Karakterer, Klassekartet,
  Plasser og grupper, det store elevkortet, Samarbeid, Ny elev, Lim inn,
  Året, Klassen, Skalaer og Skoleruta. Én commit per side.

## Elevkortet i økta (30.11, ARBEIDSLISTE §40)

- Eleven åpnes i et panel ved siden av elevlista i økta, ikke som et ark
  (`skjermer/elevkort/Elevpanel.tsx`, reglene i `data/elevpanel.ts` med
  tester). Det store kortet står under Elever og bak «Hele kortet».
- Kjønn står bare i Rediger (⌘E). Esc lukker det som ligger øverst først.
- Prøvd i WebKit mot dummybasen: ↵, ↑/↓, Esc, skåring og notat fra panelet,
  ⌘E til det store kortet og Esc tilbake.

## Samtaleoppsettet og dra og slipp (30.11, ARBEIDSLISTE §39)

- Alt som dras går gjennom `ui/dra.ts` (39.8): `useDra` for rekkefølger,
  `useDraTil` for slipp på et mål, `folgPeker` for fri plassering. Esc glir
  tilbake, ⌥↑/↓ flytter en rad, flaten ruller nær kanten. HTML5-dra er
  borte fra samtaletimeplanen.
- En vurdering er en side med sti, ikke et ark (39.1). Toppen har type,
  skala og frist som klikkbare deler; «Om vurderingen» er borte (39.2).
- Planlegg for muntlig: tidsplanen til venstre, kolonnen Når / Hvem /
  Oppgaver / Slik vurderer du til høyre (39.3). Planen skrives med en gang
  noe endres; rekkefølgen er fanene Alfabetisk / Trukket (39.4). Rød strek
  der økta slutter, med neste økt og én til per gruppe (39.5). Navn med
  elevbilde, ikke piller (39.6).
- Prøvd i systemets WebKit mot en kopi av dummybasen: drag, Esc, ⌥↓ og navn
  mellom grupper i tidsplanen. De andre dra-skjermene er bare typesjekket.
- Mentorsamtalene bruker fortsatt den gamle generatoren (samme logikk).

## Uten slop, 38.1–38.7 (30.11)

- Tokens i `index.css` og `ui/tema.ts`: varm grå, Blekk som aksent,
  radius 6/8, skygge bare på det som ligger over.
- Paletter: Blekk standard, de seks gamle beholdt, «Egen …» (i oppsettfila).
- Skallet uten glass, fargeteppe og vindusramme; logo svart/hvitt; valget
  «Glass» er borte.
- IBM Plex Sans lokalt; Geist fjernet; tabellsifre i stedet for mono.
- Faner (`Bryter`), `Statusord` og `Filterlenke` i `ui/felles.tsx`.
- I dag: økta nå øverst, fagfarge i mini-uka, tre lister under.
- Tast 4 = ikke i økta i skåringen (`taster(…, "skaring")`), 0 gjør
  ingenting der. Vurderinger beholder 0.
- Prøvd i systemets WebKit mot en kopi av dummybasen, med klokka satt til
  13:20 (`?naa=` i prøvebenken). Ikke prøvd i selve appen eller i mørk
  modus.
- 38.8, 38.9 og 38.11 er bygget senere, og SPEC har tast 4, I dag og
  `palett_egen`. Gjenstår: 38.10 og midtprikkene (regelen fra 30.11).

## Sletting, gruppesamtaler og elevkortet (15.11, ARBEIDSLISTE §34–35)

- **Slett vurdering (34.1):** «⋯» i arkhodet på muntlig, føring og
  mentorrunde, og «⋯» / høyreklikk på raden i Vurderinger og samtaler.
  Appen sier hva som følger med, tidsplanen slettes sammen med vurderingen,
  og «Slettet «…»» har Angre. `data/slettvurdering.ts`, `Slettmeny.tsx`.
- **Gruppesamtaler i muntlig (34.2):** «enkeltvis · i grupper» i Planlegg,
  piller i tidsplanen som dras mellom gruppene, og Gjennomfør med ett kort
  per elev (`GjennomforGruppe.tsx`). Rekkefølgen i tidsplanen er *plasser*:
  en elev-id, eller en gruppe (`enhetId` fra samtaletrekkeren).
  Mentorsamtalene leser fortsatt én elev per plass. Migrasjon 041.
- **Elevkortet (35.2, 35.3):** «Åpne tidsplanen →» åpner vurderingen over
  kortet; utkast er dempet og merket.
- Prøvd i systemets WebKit mot en kopi av dummybasen (klikk, taster og dra
  med syntetiske pekere). Ikke prøvd i selve appen med mus.
- §35 ble bygget samme dag. §33 (høyreklikk) er delvis bygget 30.11; se
  «Prioritert nå» øverst. Gruppesamtalen viser ikke «Tidligere i faget» per elev.
- ARBEIDSLISTE har mange åpne bokser i §5–§20 som er bygget; lista er ikke
  ryddet.

## §28–29 sammenlignet med tegningene, bilde mot bilde (25.10)

- Hver tegning er tegnet lokalt og lagt ved siden av appen i samme
  tilstand; forskjellene står under punktene i ARBEIDSLISTE. Rettet blant
  annet: overskriftene i arkene (muntlig, føring, mentorsamtaler) i vanlig
  halvfet skrift, karakterknapper for skalaer med ord, tidsplanen uten
  tomme ruter, Resultater med «…» og «møtte ikke», levert-brikker og
  elevlista ved Tabell i føringen, ⌘K med ikonruter og tastebrikker,
  kolonneoverskriftene i Karakterer delt ved kolon, «I dag › Følg opp»,
  «Ny elev» og hint på tomme sider, rubrikkens bunnlinje.
- Feil funnet: «Til samtale» i Følg opp pakket avtaler inn på nytt for hvert
  klikk («Avtale: «Avtale: «…»»»). Rettet, med test.
- Åpne spørsmål (i ARBEIDSLISTE): klassen på mentorgruppa (28.0, 29.6, 29.7),
  fargepaletten og arkets plass i faginnstillingene (29.2), «Gå til» med det
  du står i (29.3), «‹» i arkhodet (28.1), lista under tidslinjen i økt-
  planleggingen (30).

## Øktkortet (§30, 25.10)

- Under tittelen: «Klassekart K» og «Vurdering V», kort over økta i begge
  modusene (Esc og klikk utenfor lukker). V: Skriftlig prøve nå, Muntlig i
  økta (samtaledag i økta, vurderingen åpnes over) og Knytt til en
  vurdering (med «+ Ny vurdering …»). Kode: `OktVurderingKort.tsx`.
- Skåring: «Elever · N av M skåret · b borte» og Alle · Til stede · Borte
  (· Ikke sett) over lista; notatet i kursiv etter navnet, klassen til
  høyre. Stripa (`Tidsstripe`) under arkhodet med Øktplan: Full; den
  loddrette tidslinjen er borte. Høyre kolonne: Plan (minutter, «n min
  igjen», starttid) og Øktlogg; kladd og forrige økts logg bare når de har
  tekst. «Borte sist» er ute av høyre kolonne (står i Følg opp i økta).
- Planlegging: Dato · Tid · Rom · Periode; «Til elevene» med agenda og
  lekse i én blokk (fortsatt to felt, agendaen fortsatt ren tekst); Plan;
  Kladd; Kompetansemål. Vurdering i høyre kolonne.
- Feil rettet: sjekklistene i notat-editoren sto med boksen på egen linje
  overalt (CSS-en ventet `data-type="taskItem"`, som TipTap ikke setter).

## Samme notat-editor overalt, og Kilde ut av Samarbeid (22.10)

- Den felles editoren (Markdown, / meny, sjekklister) brukes nå også i
  «Nytt notat» på elevkortet, kladden og planbeskrivelsen i økta og
  beskrivelsen på en vurdering. Det gamle tekstfeltet (MarkdownSkriv) er
  borte. Med vilje vanlige felt: agendaen (går til kalenderen), kommentaren
  i føringen (til Teams) og den raske én-linjes merknaden under skåring.
- Samarbeid på elevkortet har ikke lenger «Kilde». Et ønske lagt inn der er
  elevens, en avtale er din; ønsker fra en mentorsamtale står merket «fra
  samtale».

## Planlegg etter tegningen, og halvår i cella (22.10)

- Planlegg (mentorsamtaler og muntlig) følger tegningen: stor overskrift
  «Planlegg …» med Trekk rekkefølge og Lag tidsplan / Alfabetisk, ett rolig
  kort med Dager · Tid per samtale · Start og slutt (store tall; klikk
  åpner − / + i en liten meny), og Hvem deltar og Samtaleguide som egne
  kort. Tidsplanlista viser ✓ bare der samtalen er holdt; ⋮⋮ og × kommer
  fram når musa er over.
- Ikke bygget: «Elever som ønsker foresatt med, får lenger plass
  automatisk» og «+ Egen tid» fra tegningen.
- Karakterer: halvår-cella åpner en meny med 1–6, «Bruk forslaget» og
  «Fjern». Cellene viser «ikke ført» og Levert / Ikke levert som brikker,
  som i tegningen.

## Vurderinger i økter, trekk oppgaver og ticker (22.10, etter testing)

- Muntlig: øktene velges ett sted, «Dager» i tidsplanen. «+ økt …» legger
  samtalene i en økt (leggDagIOkt: øktas start og slutt, vurderingen knyttes
  til økta). En økt tar ikke flere enn det er plass til; resten går til egne
  dager, og elever som går over, står i rødt. Øktfeltet under «Om
  vurderingen» er borte for muntlig.
- Skriftlig og innlevering: brikken «I økta … ⌄» øverst i føringsarket, og
  et «Økt»-felt når vurderingen lages.
- «🎲 Trekk oppgaver» i Planlegg deler ut oppgavene på nytt; rekkefølgen
  står.
- Når en rad dras i tidsplanen, står tidene på plassene, og raden som dras
  viser tida der den havner, rullende (Ticker), som i samtaletimeplanen.
- DESIGN.md beskriver nå alt fra §28–29. Mentorordene står i
  `data/mentorord.ts`.

## Fliser ut (22.10, ARBEIDSLISTE 29.9)

- I dag har ikke lenger fliser: delene står som overskrift og en tynn
  strek rett på flaten, med høyde etter innholdet. Enkel og Full er som
  før. Ordet «flis» er borte fra appen og SPEC.
- Sikkerhetskopi-testen er tatt på nytt med hele skjemaet (034–039):
  `sikkerhetskopi.db.test.ts` (VACUUM INTO, integrity_check,
  foreign_key_check, radene i de nye tabellene).

## Følg opp og tomme sider (22.10, ARBEIDSLISTE 29.7 og 29.8)

- «Se alle ›» på Følg opp-kortet på I dag åpner lista (`skjermer/FolgOpp.tsx`):
  Alle · Rød sist · Ikke sett · Borte · Frist · Avtale. Rød sist og borte
  fra den siste avholdte økta i faget; ikke sett når eleven ikke er skåret
  de to siste øktene eller mer; frist = «ikke levert» etter fristen, eller
  møtte ikke til muntlig uten karakter; avtale = mål fra mentorsamtalen som
  ikke er nådd.
- «Fulgt opp ✓» glir ut (380 ms, uten sprett) og huskes per grunn; en ny
  økt eller ny hendelse tar eleven inn igjen. «Til samtale» legger punktet
  som mål på neste mentorsamtale. Navnet og «Notat» åpner elevkortet over.
- Migrasjon 039: tabellen `fulgt_opp`.
- Tomme sider med strektegning, én setning, hovedknapp, sekundær og hint
  (`ui/Tomside.tsx`): I dag (helt nytt år / ingen økter i dag, med neste
  økt), Elever, Vurderinger og samtaler, Plasser og grupper, Karakterer og
  Følg opp.

## ⌘K: kommandolinje og hjelp (22.10, ARBEIDSLISTE 29.3)

- ⌘K har grupper: Gjør (ny vurdering, ny økt, ny elev, lag grupper, ta
  sikkerhetskopi), Gå til (sidene, hver fagfane, vurderingene), Elever,
  Økter og Innstillinger (raden i innstillingene blinker når du kommer dit,
  og faginnstillingene åpnes som ark).
- «hvordan …», «hjelp» eller et spørsmål gir hjelp: korte svar med en knapp
  som gjør det (`data/kommandoer.ts`, alt lokalt).
- «?» viser alle hurtigtastene, også som tast utenfor et felt.

## Faginnstillinger på stedet (22.10, ARBEIDSLISTE 29.2)

- ⚙ ytterst til høyre i verktøylinja på fagsiden åpner et smalt ark fra
  høyre (`skjermer/FagInnstillinger.tsx`): farge, dager, lengde, rom,
  skåringsskala, standard for nye vurderinger, læreplan, «Alt om faget»
  (fagkortet) og «Arkiver faget». Alt lagres med en gang.
- Innstillinger → Fag åpner det samme arket; fargepaletten der er borte.
  Arkiverte fag står i en egen gruppe og kan hentes tilbake.
- Dagene brukes av Året (ferieplassene); er de ikke satt, regnes de ut
  fra øktene som før. Standardskalaen brukes når en ny vurdering lages.
- Migrasjon 038: `skolear_fag.ukedager`, `vurderingsskala_id`, `arkivert`.
  Et arkivert fag er borte fra `hentFagIAr` (menyen, fagvalgene), men
  elever, økter og vurderinger blir liggende.

## Karakterer i faget (22.10, ARBEIDSLISTE 29.4)

- Ny fane på fagsiden: Oversikt · Året · Økter · Kalender · Karakterer ·
  Klassen (`skjermer/Karakterer.tsx`). Elevene × vurderingene, innsats
  siste 10 økter, beregnet vektet snitt, halvårskarakter og kommentar.
  Høst · Vår · Hele året (skillet er nyttår).
- Vekt per vurdering med − / + i kolonneoverskriften; standard er 1 for
  tallkarakterer og «teller ikke» for godkjent/ikke godkjent. IV teller
  aldri. «4+» regnes som 4,3 og «4−» som 3,7.
- Tast 1–6 setter halvårskarakteren og går videre, ↑↓, Backspace fjerner,
  klikk setter forslaget (avrundet snitt). Hover på en karakter viser
  rubrikkvalg og kommentar. Klikk på eleven åpner elevkortet over.
- «Kopier karakterlista»: halvårskarakter og kommentar, Teams-tabell og
  ren tekst.
- Elevkortet viser samme tall per fag under vurderingene.
- Migrasjon 037: `vurdering.vekt` og tabellen `halvarskarakter`. Vekt og
  fraser følger med i «Hent fra i fjor».

## Mentorsamtaler i ny stil (22.10, ARBEIDSLISTE 29.6)

- Mentorsamtalene er **runder** («Mentorsamtaler høst», «Oppstartssamtaler»)
  og åpnes i et ark: Planlegg · Gjennomfør · Oppsummering
  (`skjermer/mentor/MentorArk.tsx`). «+ Ny → Mentorsamtaler» lager en ny
  runde. Ingen karakter.
- Planlegg bruker samme generator og tidsplanliste som muntlig
  (`skjermer/tidsplan/`), og har samtaleguiden for runden.
- Gjennomfør: guiden krysses av, notat (samme editor; elevnotat med
  samtalens id, så det står i møteloggen), «Fra forrige samtale» og «Til
  neste gang» (mål som krysses av), «Trives med · vil sitte med» (lagres som
  elevønske), «med foresatt / eleven alene», og en liten oversikt (fravær,
  innsats, ikke levert).
- Migrasjon 036: `samtalerunde`, `samtalemal`, `samtale.med_foresatt` og
  `guide_stilt`. Mentordager som fantes, er samlet i én runde per skoleår.
- **Personvern:** notatene fra mentorsamtalene er tatt ut av arkivet og
  «Eksporter elevens data» (de var med før). Møteloggnotater skrevet på
  elevkortet er fortsatt med. `personvern.test.ts` sjekker arkivet,
  elevfila og oppsettfila med hemmelige merker, og at ingen utgang leser
  ønsker, mål, relasjoner eller samtalenotater. Kalenderen har bare fornavn
  og klokkeslett, som før.
- Den gamle samtaletrekkeren brukes fortsatt for faglige trekninger uten
  vurdering. Sidemenyen har den ikke lenger.

## Føring av skriftlig prøve og innlevering (22.10, ARBEIDSLISTE 29.5)

- Alle vurderinger som ikke er muntlige, åpnes i føringsarket
  (`skjermer/foring/ForingArk.tsx`): Én og én · Tabell · Oppsett.
- Én og én: elevlista alfabetisk til venstre (↑↓), Levert · Ikke levert ·
  Borte, kriterier eller rubrikk (samme `Rubrikkvelger` som muntlig), kort
  kommentar med faste fraser per vurdering, karakter med tast, ⌘↵ neste.
  En karakter setter «levert» når ingenting annet er satt.
- Borte hentes fra fraværet («ikke i økta») i øktene vurderingen ligger i.
- Tabell: skriv karakteren, Enter til neste; en kolonne limt inn fra Excel
  fylles nedover. «Kopier til Teams» gir karakter og kommentar per elev.
- Oppsett: vurderingens felter (tidligere vurderingspanelet, nå
  `Vurderingsfelter.tsx`), «Slik vurderer du» og sletting.
- Migrasjon 035: `vurdering.fraser`, `vurderingsresultat.leveranse` (med
  `levert` i takt).

## Muntlig vurdering (22.10, ARBEIDSLISTE 28.1–28.5)

- En muntlig vurdering åpnes i et bredt ark: Planlegg · Gjennomfør ·
  Resultater, med tidsplanen til venstre (`skjermer/muntlig/`).
- Tidsplanen er samtaledager med vurderingens id. Utleggingen er
  samtaletrekkerens `leggUtDagen`; elevene fordeles jevnt på dagene
  (`data/tidsplan.ts`). Dra i ⋮⋮ bruker `ui/dra.ts`. En trekning som er
  laget i samtaletrekkeren før, vises her med sine egne minutter og pause.
- Migrasjon 034: rubrikk, vurderingsform, minutter, pause og trekkvalg på
  vurderingen; rubrikkvalg og stilte spørsmål på resultatet; tabellene
  `oppgavekort` og `rubrikkmal`. Testet på en base med data, og med
  `VACUUM INTO` som sikkerhetskopien bruker.
- Rubrikkmaler i Innstillinger → Skalaer, i oppsettfila (`rubrikker`) og i
  «Hent fra i fjor» (sammen med oppgavekortene).
- Notatet under samtalen er resultatets kommentar (Markdown, §29.1).
- Ikke gjort: økt-kobling for dagene (den gamle trekkeren har den), og
  gruppesamtaler i muntlig.

## Vurderinger og samtaler som én fane (22.10, ARBEIDSLISTE 28.0)

- Sidemenyen har «Vurderinger og samtaler» (G V; G S går samme sted).
  Samtaler er borte som eget punkt, og trekningene står ikke lenger som
  undermeny. Den gamle samtaleoversikten er fjernet.
- Oversikten grupperer vurderinger og trekninger etter status: Nå ·
  Kommende · Til føring · Ferdig (`data/vurderingsoversikt.ts`, testet).
  En muntlig vurdering med tidsplan er én rad. «Pågår · navn er inne»
  følger klokka.
- Filtre for type (Alle · Skriftlig · Muntlig · Innlevering ·
  Mentorsamtaler) og fagbrikker (flervalg), begge huskes.
- «+ Ny ⌄»: Skriftlig prøve, Muntlig vurdering, Innlevering, og under en
  strek Mentorsamtaler (åpner samtaletrekkeren). Innlevering er en ny
  vurderingstype (ingen migrering, typen er fri tekst).
- Mentorsamtaler vises bare når du har mentorelever.
- Klikk åpner vurderingsarket eller samtaletrekkeren, til §28.1 gir
  muntlig sine egne faner.

## Klassekartet på et blikk i økta (22.10, ARBEIDSLISTE §27)

- «Klassekart K» i økta åpner et kort over økta (`OktKlassekart.tsx`,
  `data/oktkart.ts`): plasseringen som gjaldt dagen, fra kateteret som
  standard (huskes per kart), borte overstreket, tallene øverst, Farge:
  Ingen · Dagens skår · Grupper. Klikk en elev finner raden. Esc lukker
  kortet før økta (Arkstabel venter på `[data-esc-forst]`). K virker ikke i
  felt (testet).

## Ønsker, avtaler og Klassen (22.10, ARBEIDSLISTE 26.7–26.13)

- Migrering 033: `elevonske` og `neste_sammen` (`data/onsker.ts`).
- Elevkortet › Samarbeid: «Trives med», «Nevnt av andre», «Ta hensyn når jeg
  stokker» (myk regel), «Neste gang skal … sitte med» (hard regel, brukt ved
  lagring), ★ og 📌 i ringen.
- Plasser og grupper: «📌 N avtaler for neste gang» med «hopp over én gang».
- Fagsiden › Klassen: relasjonskart med kraftsimulering (`data/relasjoner.ts`),
  filtre, krefter, zoom rundt pekeren, hover med elevbildet, panelet.
- Testet at ingen eksportmodul leser ønsker, avtaler eller relasjonskartet.
- 17.3: 36 fagfarger i seks familier (`FAGFARGER` i `ui/farger.ts`), velger
  med brukte farger dempet, «Egen farge» som avviser trafikklysfargene, i
  fagoppsettet, Innstillinger › Fag og ved nytt fag (første ledige farge).

## Etter testing 21.10 kveld

- Klassekart: færre elever enn plasser gir pultene nærmest tavla og ingen
  alene (`velgPlasser`). Rommet fyller vinduet uten rulling; dør og vinduer
  langt unna gir ikke tom luft.
- Perioder får nytt navn i Året (klikk navnet), på tavla (kolonnehodet) og i
  Økter (blyant ved hover, eller dobbeltklikk).
- Makkerpar (`makkere`): ved et firerbord er de to som sitter ved siden av
  hverandre langs bordet makkere, også når bordet er rotert. Gjelder
  «Unngå dem som har sittet sammen», «Sitter ved» og Sidemann i Samarbeid;
  «Hold fra hverandre» og «Bland» gjelder hele bordet. Samarbeid tar nå med
  alle kart (også klasse og mentorgruppe), ikke bare fag.
- Universell angring (⌘Z og knappen ved pilene): databaselaget husker
  radene før hver skriving, så alt som lagres kan angres. Tette skrivinger
  er én handling. Testet i `src/db/angring.test.ts`.
- Klassekartet sier hvem parene er («Fredrik D. og Gustav G.»); klikk lyser
  dem opp i kartet.
- Vurderinger: fag-brikker med flervalg som i Økter, «Måned · Fag», og
  overskrifter uten grå blokk.

## Plasser og grupper (21.10, ARBEIDSLISTE §25)

- 25.12: skjult kart per kilde for grupper uten rom; `kart_plassfarge`
  (migrering 032).
- 25.1–25.2: «Plasser og grupper» (G P), fanene Klassekart · Grupper.
- 25.3–25.7: Grupper-fanen med klasse/fag som chip, Antall | Per gruppe,
  «Bare de som er her» (`hentBorteIDag`), FLIP ved stokking, «Lagrede
  grupper» med valgt klasse øverst og de andre under.
- 25.8: Klassekart-fanen med kort per kart (plasskisse) og rom som chips.
- 25.11: «Farge på pultene: Ingen · Innsats · Grupper», pensel og viskelær,
  «To og to par» / «Hvert bord sin gruppe» (`data/pultfarger.ts`), gruppene
  med navn, «Bruk som gruppesett». Fargene i SVG/PNG/utskrift, aldri innsats.
- 25.9: «Bilde til elevene» (PNG 1920 × 1080) fra Grupper-fanen og fra
  kartets Del-meny med pultfarger. `data/gruppebilde.ts` får bare nummer,
  farge og navn; testet uten trafikklysfarger.
- 25.10: Kopier til Teams som tabell (`gruppeTeams`, text/html + text/plain),
  med feltet «Kopiert som tabell» og navnevalget under knappen. Den gamle
  tekstlista `gruppeListe` er borte.
- §26: «Samarbeid» på elevkortet (bryter Oversikt · Samarbeid), per fag:
  ringdiagram, Begge · Grupper · Sidemann, «Har aldri vært sammen med» og
  «Sett sammen neste gang» (myk regel `sammen` i `fordelGrupper`, tømmes når
  et sett lagres), detaljer per par og «Oftest sammen». `data/samarbeid.ts`
  regner fra historikken; testet at ingen eksportmodul bruker det.
- Retning: fra kateteret står tavla nederst, fra elevene øverst.

## Klassekart fra øktkortet (21.10)

- «Klassekart →» i toppen av øktkortet når faget har et kart. Åpner
  plassene «Fra kateteret» uten å endre kartets lagrede visning.
- Et kart gjelder til et nytt er brukt. Fra en eldre økt vises plasseringen
  som gjaldt den dagen (`gjeldendeOppsett`), låst, med «Slik satt de …» og
  «Vis gjeldende kart». Var kartet ikke brukt ennå, sies det.

## Lagrede gruppesett og gruppelogg (21.10)

- Navn på gruppesettet i verktøylinja; «Bruk» lagrer det med navnet.
  «Tidligere (N)» åpner, og × sletter. Ny tabell `oppsett` (migrering 031);
  gamle oppsett er flyttet over uten navn.
- Elevkortet: «I gruppe med» under Klassekart, oftest først, med antall.
- Navnet glir rolig ned på plassen sin når eleven slippes (280 ms).
- Elevkortet viser vurderingene i grått, ikke gull.

## Grupper: se flyttingen før du slipper (21.10)

- Mens en elev dras, vokser gruppa pekeren er over (plass nederst, kant i
  gruppefargen, tallet oppdatert), og raden glir ut av gruppa den kom fra.

## Øktplanen holder seg innenfor økta (21.10)

- Øktas lengde er et tak. Vokser et punkt forbi luften, tas tiden fra den
  lengste andre aktiviteten (`begrens` i `data/oktplan.ts`, testet), både
  med − / +, lengdevalget, nye punkter og draing i tidslinja.

## Skoleåret som tavle (21.10, ARBEIDSLISTE 21.1)

- Bryteren Tidslinje · Tavle i Året (huskes). Én kolonne per periode, kort
  per økt, tema skrives rett inn. Kort på kort bytter (som Økter-lista),
  mål og vurdering følger (fristen også). Kort i nabokolonnen får perioden,
  med de grå øktene imellom. − økt / + økt
  flytter grensen. Testet i `tavle.test.ts`.

## Kalender og fagvalg (21.10)

- Kalenderstrømmen (lokal iCal-adresse på 127.0.0.1) er fjernet, med den
  lille webserveren i Rust. Kalender betyr nå bare CalDAV (§8.1). Et gammelt
  abonnement i Apple Kalender slutter å oppdatere seg og kan slettes der.
- Et fag i sidemenyen (og ⌘1–9) åpner alltid fagets Oversikt.
- Valglinja i Elever har «Mentorelever» / «Ikke mentorelever» for alle valgte.

## Utkast for vurderinger (21.10, ARBEIDSLISTE §24)

- Vurderinger fra «Hent fra i fjor» er utkast til de er bekreftet: dempet i
  Året, Økter og Vurderinger, ikke blant fristene i I dag. Migrering 030.

## Innstillinger, det som ventet (21.10, ARBEIDSLISTE 23.9)

- Skole under Deg, i toppen av årsplanen.
- Personvern: bryter for elevbilder, slett alle bilder, slett en elev helt,
  slett elevene fra et tidligere år (`slettEleverIAr`, testet).
- Om Økta: «Se etter oppdatering» åpner GitHub i nettleseren, ingen nettkall.
- Ferier legges til og fjernes på Skoleår-siden.
- Klassekart-eksporten (PNG, utklipp, liste) er sjekket: bare fornavn og
  forbokstav, aldri innsatsfarge, kjønn eller bilde. Testen er strammet inn.

## Egne karakterskalaer (21.10, ARBEIDSLISTE §22)

`innstillinger/Skalaer.tsx` og `data/skalaer.ts`. Innebygde skalaer er låst
med «Kopier og endre»; egne under. Maler: egen liste, karakter med + og −,
poeng 0–maks, kopi av en skala. Redigering av navn, bruk (vurdering/skåring/
begge) og verdier (kode, forklaring, farge, bestått, teller ikke), ⋮⋮ for
rekkefølge (= rang), ↵ i siste felt gir ny rad. Taster 1–9 bare med høyst ni
verdier (`taster` i `skala.ts`); over det skrives koden og ↵ i
vurderingsføringen. Forhåndsvisning med chips; verdier uten farge er grå.
Brukte verdier kan ikke slettes, en brukt skala kan ikke slettes (testet).
Fagets skåringsskala velges i fagpanelet. Migrasjon 029: stempler og
`slettet` på `skalaverdi` (manglet). 29 migrasjoner.

## Innstillinger, ny modell (21.10, ARBEIDSLISTE §23)

`Innstillinger.tsx` med `innstillinger/sok.ts` (søkeindeks) og
`innstillinger/byggeklosser.tsx` (Side, Gruppe, Rad, Vippebryter). Undermeny
med ikoner i gruppene Deg · Daglig bruk · Trygghet · Utenfor Økta · Om Økta;
markøren glir 360 ms uten sprett. Søket i verktøylinja hopper til raden og
blinker den. Kalenderstrøm og kalenderserver er slått sammen til Kalender;
Arkiv ligger under Sikkerhetskopi. Nye sider: Deg (navn, «Jeg er mentor» og
klasse, som gjør klassens elever til mentorelever), Fag (farge inline med
brukte farger dempet), Om Økta. Skoleår har «Start 2027/28 … Forbered»
(lager neste år med samme fag, ikke aktivt) og Andre år. Gamle side-id-er
virker fortsatt (`GAMLE`). Ikke bygget: se 23.9.

## Runde 20 (21.10, ARBEIDSLISTE §20)

- **20.3 Én skårprikk** (`ui/Skarprikk.tsx`): rød, gul, grønn, 0 = ikke i
  økta (mørk med kryss), ikke sett (tom ring), uten farge og kommer. Rund
  eller firkant. Brukt i skåringen, filteret og «Borte sist» i økta,
  heatmapet og notatene i elevkortet, Elever-lista, fagoversikten, «Følg
  opp i økta», «Elever som glipper» og tegnforklaringen i «Innsats over
  tid». Heatmapet i elevkortet viste ikke skåret som «ikke i økta»; nå
  «ikke sett» (19.4 hadde glemt det).
- **20.1 Trafikklys med form** (i `Skarprikk`): grønn fylt, gul halvfylt
  (ring og nederste halvdel), rød med lite kryss, 0 med større kryss på
  mørk grunn. Gjelder alle stedene over.
- **20.2 Farge betyr data.** Fagmerket er en nøytral brikke med firkant;
  blokkene i Uka (I dag) og i kalenderen er nøytrale med firkant;
  periodebrikker og periodefiltre er nøytrale med prikk; stolpene i
  Timeregnskap og periodestolpene på fagsiden er grå; fagbryterne er
  nøytrale med firkant. Fagknappene i fagvelgeren likeså. Ikke rørt:
  klassekartet og periodelinja i økta (utenfor 20.2).
- **20.4 Tastestripa tones ned** etter 25 tastetrykk utenfor felt (telles
  per stripe i `innstilling`, `tastestripe:skaring|planlegging|titt`).
  Helt synlig mens ⌘ holdes og når musa er over.
- **20.6 Skoleåret** (`skjermer/Aret.tsx`, `data/aret.ts`): ny fane «Året»
  mellom Oversikt og Økter. Stripa er øktene i faget, med ferier skravert på
  ukedagene faget har; måneder, «I dag» og vurderingsmerker. Perioden står
  fortsatt på økta (SPEC §3.3, ingen skjemaendring): å dra en periode, en
  ende eller over et tomt felt setter `okt.periode_id` på øktene i spennet
  i én transaksjon, og `start`/`slutt` følger. Ingen overlapp: en ende
  skyver grensen mot naboen (som beholder minst én økt), hele perioden
  stopper mot naboene. Boble med spenn og antall mens man drar; angres med
  ⌘Z. Uplasserte perioder dras inn fra lista (8 økter). Periodekortet viser
  spenn, vurderinger og målnumre; ▸ folder ut øktene med tema (↵/↓, ↑).
  Kompetansemål knyttes med en periode valgt; uten valg «✓ Dekket» med
  prikker eller «Ikke dekket». «Gi N økter perioden» fyller hull. Ikke
  bygget: bryteren Tidslinje · Tavle (21.1), «Skriv ut årsplan» her.
- **20.7 Fjorårets år som mal** (`data/mal.ts`, `skjermer/Malark.tsx`):
  «Hent fra i fjor …» i Året når faget fantes året før, og et tilbud øverst
  i Året når faget ikke har perioder i år. Periodene legges på de samme
  ukene regnet fra skoleårets første uke; dialogen viser datoene i fjor og
  i år og antall økter (+/−). Valg: perioder, kompetansemål, tema, plan og
  agenda (bare der årets økt er tom), vurderinger på nærmeste økt.
  Erstatter årets perioder (soft delete) i én transaksjon, og angres med
  ⌘Z. Vurderingene blir vanlige vurderinger: det finnes ingen
  utkast-status (ville krevd en ny kolonne). Tilbudet kommer i Året, ikke
  i selve dialogen for nytt skoleår: der finnes ingen økter ennå.
- **20.5 I dag: Enkel og Full** (`IDag.tsx`, lerretet IDagOppsett).
  Bryteren øverst til høyre, valget huskes (`idag_oppsett`, standard
  Enkel). Rutenett med fire kolonner og faste rader som i tegningen, uten
  hull. Enkel: Dagens økter, Følg opp i dag, Gjøremål. Full: i tillegg Uka
  (Timer · Kompakt, huskes i `idag_uka`; Kompakt er én rad og flisene under
  glir opp), Vurderingsfrister, Elever som glipper og Innsats over tid
  (andel grønn/gul/rød/ikke sett av dem som var til stede, per fag). «Følg
  opp i dag» grupperer Rød sist (to på rad), Ikke sett sist og Borte sist
  per fag du har i dag (`folgOppIDag`). Flisene glir rolig ved bytte
  (`ui/useGlid.ts`, 360 ms, ingen sprett). Timeregnskap og «Innsats uke for
  uke» (den gamle grafen) står under rutenettet i Full, siden tegningen ikke
  har dem. Tilpass og størrelser venter (§21.2).

## Runde 19 (20.10, ARBEIDSLISTE §19)

- **19.1 Ny elev** (`skjermer/NyElev.tsx`, lerretet ElevNy): glasskort under
  «+ Ny elev» (N). Navnet deles mens du skriver; Tab flytter skillet når det
  er tre ord eller flere (`skjermer/elevnavn.ts`). Klasse som brikker (+ Ny
  klasse), fag som fargebrikker med filterets fag forhåndsvalgt, mentorelev
  som bryter (mentor-flagget; krever klasse). Duplikatsjekken fra importen:
  samme navn stenger Lagre, med «Ny likevel» for to elever med samme navn;
  skrivefeil-nærhet gir bare en grå linje. ↵ lagrer og åpner kortet, ⇧↵
  lagrer og tømmer navnet. Klassen huskes til neste gang. Ny rad glir inn.
- **19.2 Fast overskrift i Økter**: kolonnehodet står fast øverst i glass
  (`.okter-hode`), og månedsoverskriften fester seg rett under det til neste
  måned tar over. Rullingen til dagens økt og piltastene regner med begge.
- **Dra og bytt i Økter, gjort tydelig (21.10).** Datoene står, innholdet
  (tema, periode, vurdering, agenda) svever med pekeren. Det du står over,
  tones ned der det står. Plassen du kom fra er et vindu inn i et bånd med
  alle øktene, som ruller i takt med draget (rulletekst, myke kanter), så
  det aldri blinker. Ingenting annet reiser (det spratt for mye). Ved
  slipp lander innholdet der det svevde, og byttet vises med en gang mens
  lagringen går i bakgrunnen. Ingen bytte før midten har forlatt egen rad
  (`finnMal`). Rødt kort over en skåret økt. Kolonnehodet er tett, ikke
  glass: brikkene skinte gjennom som klatter.
- **Tema i Økter endres med dobbeltklikk (21.10)**, eller T på markøren.
  Ellers er temaet vanlig tekst som raden kan dras i uten at noe markeres.
  Enter lagrer og går til neste rads tema (⇧↵ forrige), Esc avbryter.
  Dobbeltklikk ellers på raden og Enter åpner økta som før.
- **Ingen tekstmarkering i appen (21.10)**, som en vanlig Mac-app: bare
  felter du skriver i og notater/logger vist som tekst (`.kan-markeres`)
  kan markeres. Før kunne en markering som startet utenfor Økter-lista
  dra med seg månedsoverskriftene.
- **19.3 Smidigere markering i Økter**: ⌘-klikk på en rad tar én, ⇧-klikk
  et spenn fra forrige klikk (eller fra markøren), og når noe alt er valgt,
  velger et vanlig klikk på raden. Uten noe valgt åpner klikket titten som
  før. Dra over avkrysningene maler et utvalg; første rad avgjør om det
  merkes eller tas bort. Esc tømmer (som før).
- **19.5 Serier med intervall** (`NySerie.tsx`, `lagSerie` med `Rytme`):
  Hver uke, Annenhver, Hver tredje, Hver n-te, A-uke og B-uke. Ukene telles
  i kalenderen, så en ferie flytter ikke rytmen. A-/B-uke veksler jevnt fra
  skoleårets første uke (også over uke 53); «Bytt A og B» lagres per
  skoleår (`a_uke:<skolear>`). Datoene står under skjemaet mens du velger,
  og forhåndsvisningen med avhaking er som før.
- **19.4 Ikke skåret = til stede, ikke sett.** Før talte `hentOktrader` en
  elev uten skåring i en avholdt økt som borte (`sv.id IS NULL`), etter
  SPEC §4.4. Det ga fravær, prosent mot 10 %-grensen, grå rute i Elever og
  fagoversikten og «borte sist». Nå er bare `teller_ikke` borte; ikke skåret
  er et eget flagg (`ikkeSett`) og en tom rute (`t`) som verken er fravær
  eller innsats. Heatmapet i elevkortet og eksportene leste skåringene
  direkte og var riktige fra før. Nytt: rolig linje ved Ferdig («3 elever
  er ikke skåret · regnes som til stede», Vis åpner økta på «Ikke sett»),
  «Ikke sett sist» i Følg opp i økta, og «Ikke sett» i filteret når økta er
  i gang. SPEC §4.4 må oppdateres (forslag gitt eieren).

## Hjemmesiden (20.10, ARBEIDSLISTE 18.3)

Statisk side i `site/` (index.html, personvern.html, forste-gang.html, stil.css, side.js,
bilder/, fonter/). Ingen rammeverk og ingen byggesteg. Geist ligger ved,
og siden henter ingenting fra andre enn seg selv: ingen informasjonskapsler,
ingen analyse, ingen tredjepartsskript. Relative stier, så den kan flyttes
til Cloudflare Pages eller Netlify uten endringer. Publiseres med GitHub
Pages fra `site/` (`.github/workflows/side.yml`).

- «Første gang du åpner Økta» (`forste-gang.html`): Mac (Åpne likevel i
  Personvern og sikkerhet, og `xattr` hvis Mac sier at appen er skadet) og
  Windows (Edge «Behold likevel», SmartScreen «Kjør likevel»). Lenket fra
  begge nedlastingskortene og bunnmenyen.
- Bildene er trukket ut av tegningen (webp og jpg), ingen nye skjermbilder.
- Animasjonene starter når kortene ruller inn (IntersectionObserver), og
  står stille på sluttbildet med «Reduser bevegelse».
- Mobil og nettbrett: én kolonne, teksten før bildene, ingen vannrett
  rulling (sjekket i WebKit på 390 px).
- Lighthouse (etter tekstsprinten): skrivebord 100/100/100/100; mobil
  ytelse 95, resten 100; personvernsiden 98/100/100.
- Elevkortet, klassekartet, samtalene og kalenderstrømmen er HTML med
  egne animasjoner i side.js; fargeflatene glir, knappene har glans. Alt
  står stille med «Reduser bevegelse».

**«Gratis» og «kildekoden er åpen» på siden** (etter tekstsprinten 20.10):
«Hva koster det?» svarer «Økta er foreløpig gratis å bruke for alle lærere.» Ellers står «gratis» ikke på siden.
Lenkene «Kildekode på GitHub» (bunnen) og «Les koden selv» på
personvernsiden står igjen. Repoet har fortsatt ingen lisensfil.

**Systemkravene** er rettet mot det som faktisk bygges:

- Mac: macOS 13 eller nyere (`minimumSystemVersion: "13.0"`), universal-
  dmg for Apple-chip og Intel. Tegningen sa bare «macOS».
- Windows: Windows 10 og 11, 64-bit (NSIS-installer for x64,
  `Okta_0.3.0_x64-setup.exe`). WebView2 lastes ned ved installasjon hvis
  den mangler. Tegningen sa «Windows 10 og 11».
- Hjelpeteksten for Mac sa «høyreklikk og velg Åpne»; det virker ikke
  lenger fra macOS 15. Rettet til Systeminnstillinger › Personvern og
  sikkerhet › «Åpne likevel», som i guiden.

**Tekst som ikke stemte med appen, og er rettet på siden:**

- «Bare to ting går på nett … fagsøket mot Udir. Søket sender bare
  fagkoden.» Fagsøket går ikke på nett; lista følger med appen
  (`src/assets/grep-fag.json`). Nå: «Bare én ting går på nett …».
- Personvernsiden sier i tillegg at kontaktsamtaler kan publiseres med
  elevens fornavn og klokkeslett (SPEC §8.1), at «Gi tilbakemelding»
  åpner et skjema i nettleseren, og at Windows-installasjonen laster ned
  WebView2. Det sto ikke i tegningen.

**Nedlasting:** knappene peker til `releases/latest`. Den er i dag v0.2.0,
fordi 0.3.0 er merket som pre-release. Siden sier «Versjon 0.3.0». Merk
0.3.0 som siste versjon på GitHub, eller endre teksten.

## Runde 16 og 17 (19.–20.10, ARBEIDSLISTE §16 og §17)

Bygget etter lerretene OktFravaer (variant B), OktSkarFilter,
OktListeMasse, OktBytt, OktTekst og OktVurdering, og ønskene i §17.
Prøvd i `tauri dev` med dummydata, også i mørk modus.

- **17.7 Fagsøket:** søket i Udirs fagliste virket, men veiviseren for
  nye brukere hadde det ikke med. Nå står det øverst i veiviseren og er
  åpent under Fag. Lista følger med appen; ingen nettkall.
- **16.8 / 16.1:** fravær tydeligere (mørk prikk med kryss, bleket rad),
  og filteret Alle · Til stede · Borte (A, B) med «Kopier navnene».
- **16.5:** I dag-linja i Økter-lista.
- **16.2 / 16.3:** periodebrikke med ett klikk, flervalg med mørk linje
  nederst (Periode, Tid og rom, Lekse, Vurdering, Flytt, Slett), toast og
  ⌘Z. Felles deler i `ui/Flervalg.tsx`, `ui/Toast.tsx`, `ui/angre.ts`.
- **16.4:** bytt to økter med dra eller ⌥↑↓; skårede ligger fast; ⌘Z.
- **16.6 / 16.7:** agenda med avsnitt (linjeskift i kalenderen) og Kladd
  (migrering 025). En test sjekker at kladden aldri er i kalenderen,
  arkivet eller årsplanen.
- **16.9:** ny vurdering rett fra økta. Typen Underveis · Sluttvurdering
  fra lerretet er ikke bygget (se under).
- **17.1:** fagbrikkene i øktlista under Alle fag, husket per visning.
- **17.2:** ikon og frist i vurderingslistene, ikon på typene, prikk på
  typene i skoleruta.
- **17.3:** fargevelger på fagsiden (og samme komponent i fagtabellen).
- **17.4:** flervalg og sletting i Elever, bekreftet med antall og navn.
- **17.5:** standard pause per fag (migrering 026), lagt inn i planen i
  nye økter som «Del 1 · Pause · Del 2».
- **17.6:** «Teller høyst, min per økt» per fag (migrering 027), et tak
  som gjelder fagsiden, årsplanen, forsiden og fraværsgrunnlaget.

**Åpent:**

- Forslag til SPEC: skal vurderinger ha Underveis · Sluttvurdering? Det
  krever en ny kolonne, og SPEC sier at standpunkt settes i InSchool.
- Angre (⌘Z) gjelder periode, bytte, flytting, tid og rom, lekse,
  vurdering og sletting av økter. Sletting av elever bekreftes, men kan
  ikke angres.

## Runde 15 (14.10, ARBEIDSLISTE §15)

Bygget etter lerretene KalenderTitler, Nedtrekk, OktPlanNy, OktPlanEnkel og
OktLiveVertikal. Den vannrette stripa (OktLive) ble bygget først og
erstattet av den loddrette samme kveld.

- **Kalendertitler (15.1):** økta som brikke i to linjer, dagens dato i
  merke, fagbrikker som skjuler og viser fag i uke, måned og heatmap.
- **Nedtrekksmenyen (15.9):** `ui/Velger.tsx` har erstattet alle 25
  `<select>`. Kontekstmenyene har samme glass, rader og markør.
- **Planformatet (15.8):** pause, beskrivelse, `+5 min` og `ferdig 09:16`
  i `okt.plan`. Eldre planer leses som før.
- **Dra og slipp:** felles mekanikk i `ui/dra.ts`, brukt i
  samtaletimeplanen og øktplanen. Grupper og klassekart bruker den ikke
  ennå.
- **Planleggingen (15.2–15.5):** tidslinje med skiller, ende og stokking,
  lengdevalg, beskrivelser, «for lite tid», faktarad på én linje,
  kompetansemål foldet sammen.
- **Øktplan: Enkel | Full (15.10)**, Enkel som standard.
- **Live i skåringen (15.6–15.7):** med Full en loddrett tidslinje i høyre
  kolonne, med Enkel én linje under arkhodet. Automatisk avkrysning, +5 min
  og ferdig før tida. Prøvd i appen, også i mørk modus.
  - Avkrysningen når tida er ute regnes fra klokka og lagres ikke; bare
    klikk og +5 min skrives til planen. Da skrives det ikke til basen
    hvert minutt mens man skårer.
  - Tidslinjen vises bare den dagen økta er.

**Prøvd:**

- Nedtrekksmenyen, planen og live-stripa er prøvd i systemets WebKit
  (WKWebView) på egne prøvesider, med syntetiske pekere og taster.
  - Tidslinjen: skille, ende og stokking lagrer riktig.
  - Lista: «Film · 15 min», ↵ og ⌥↑.
  - Skåringen: +5 min og avkrysning.
  - Alle fem live-tilstandene er sammenlignet med lerretet.
- **Prøvd i appen (`tauri dev`):**
  - kalenderen i uke og måned, med fagbrikkene;
  - draget i samtaletimeplanen;
  - periodemenyen og esc i økta;
  - skåring og planlegging i Enkel.
  - Rettet underveis: to økter fikk ikke plass i en dagrute, titler ble
    klippet midt i en linje i uka, esc i en meny lukket hele arket, og
    markøren startet på feil rad.
  - Full er prøvd med mus i appen: skillet og stokkingen i tidslinjen,
    live-stripa mens økta pågår, «+5 min» og avkrysning før tida.
    «+ Aktivitet» og «+ Pause» brøt over to linjer i et smalt ark og er
    rettet.

## Runde 10 og 11 (07.10, ARBEIDSLISTE §10 og §11)

Prøvd i `npm run tauri dev`, skjerm for skjerm mot lerretet.

- **Bevegelse:** ark, elevkort, ⌘K og menyer kommer inn uten sprett og
  uten blink (glass tones aldri med opacity). Hover er én glassflate som
  glir. Zoom med ⌘+ ⌘− ⌘0.
- **Glass:** fargeteppet som i lerretet, menyene og alle arkene i glass.
- **Elever:** ny oversikt med gruppering, innsats siste 10 og fravær mot
  10 %. Tabellen med avkrysning og skjemaet er borte.
- **Fagsiden:** Oversikt | Økter | Kalender i Økter.
- **Økta:** to moduser, Skåring og logg | Planlegging. Trafikklyset står
  først i raden.
- **Årsplanen som PDF:** egne A4-sider med sidetall og «fortsetter».
- **Fravær** regnes i timer mot 10 % av fagets årstimetall, i lista, på
  fagsiden og i elevkortet.

## Hva som virker

- **Førstegangsoppsett (§4.0):** veiviser med fem steg, lagrer underveis.
- **I dag (§4.1):** dagens økter, uka som kalender med nå-strek,
  gjøremål med logg, vurderingsfrister, elever som glipper, innsats over
  tid og timeregnskap. Økta åpnes i skåring herfra.
- **Økter (§4.2):** liste med tema rett i raden, perioder som merkelapper
  (P setter periode), utfoldet økt; kalender med Uke | Måned der måned
  ruller gjennom hele året; fagsiden. Serieopprettelse finnes.
- **Elever (§4.3):** oversikten over. Eleven endres i elevkortet. Klasser
  bak ⋯. Lim inn liste og InSchool-PDF med bilder og kjønn gjettet fra
  SSBs navneliste.
- **Økt (§4.4):** skåring med tastene fra skalaen, notat på raden, planen
  live under toppen; planlegging med tidslinje, beskrivelser og
  kompetansemål (Enkel | Full). ⌘← ⌘→ blar.
- **Elev (§4.5):** elevkort med heatmap for hele året, vurderinger,
  fravær per fag, klassekart og tidslinje med notater og møtelogg.
- **Vurderinger (§4.6), notater (§4.7), innstillinger (§4.8):** ferdig,
  med mørk modus, seks paletter, glass av/på og bevegelse.
- **Årsplanen ut (§4.9):** PDF, Word, markdown og CSV fra samme innhold.
- **Samtaletrekkeren (§4.10):** ferdig, med notat fra samtalen og
  publisering av mentorsamtaler.
- **Klassekart (§4.11):** rom, plasser, grupper, fordeling og historikk.
- **CalDAV (§8.1), arkiv og sikkerhetskopi (§8):** ferdig.

## Beta 0.3.0 og Windows (13.10, ARBEIDSLISTE §12–14)

- **Innsats over tid** (12.1) har erstattet prikkene på I dag.
- **Gi tilbakemelding** (13.1) står over Innstillinger, men er skjult til
  lenka i `src/tilbakemelding.ts` er fylt inn. Kopierer versjon, system og
  skjermnavn (aldri innhold) og åpner skjemaet i nettleseren.
- **Dmg-en** (13.2) får testheftet `betatest.pdf` og den oppdiktede
  klasselista ved siden av guiden. Releaseoppskriften står i
  `docs/release.md`. Releasen er ikke laget.
- **Windows** (§14) bygges bare på GitHub Actions
  (`.github/workflows/windows.yml`): `npm test` og `cargo test` på
  Windows, så NSIS-installer per bruker. Ingen har kjørt appen på en
  Windows-maskin ennå; det som er sjekket, er det testene dekker:
  hurtigtaster (⌘/Ctrl, og at WebView2 ikke tar Ctrl+P/F/R/W),
  Windows legitimasjonsbehandling for kalenderpassordet, `.okta` som
  argument og fra en ny prosess, Windows-ord i Innstillinger, og at
  databasen og kopiene ligger i samme mappe.
- **Mac er uendret** for brukeren: ⌘ vises, ⌘K, ⌘, og G-snarveiene
  virker. Én liten forskjell: Ctrl+tast på Mac utløser ikke lenger
  ⌘-snarveiene (Ctrl+E i et tekstfelt flytter markøren, som i andre
  Mac-apper).

## Test-dmg til kolleger (0.2.0)

- **Oppsettfila (§8.2, 5.13):** virket ikke da Fredrik prøvde den med
  kolleger i oktober. Feilen er ikke funnet.
  Innstillinger › Del oppsett lager og leser inn; veiviseren har «Bruk en
  oppsettfil fra en kollega» med fagene som forslag; dobbeltklikk på
  `.okta` åpner Økta (egen filtype `no.elevtracking.oppsett`).
- **`npm run dmg`** bygger for Apple-brikke og Intel, signert lokalt (uten
  Apple-konto), minst macOS 13, og legger `guide_read_me.pdf` i dmg-en ved
  siden av appen. Resultatet havner i `dist-dmg/`. Kollegene må trykke
  «Åpne likevel» første gang; guiden viser hvordan.
- Ikke prøvd ennå: en tom brukerkonto, fra installasjon til første økt.
- Testene låser tidssonen til Europe/Oslo (`vite.config.ts`), så de gir
  samme svar på GitHub Actions, som går på UTC.
- Rust-binæren har kildestier med brukernavnet i seg (vanlig for Rust),
  ingen data. Kan vaskes med `--remap-path-prefix` om ønskelig.

## Hva som ikke er bygget

- **Masseredigering i Elever:** merke flere og endre fag, klasse eller
  mentor samtidig. Skal tegnes i lerretet først.
- **Klasseopprykk (§4.3):** avventer; eieren er usikker på om det trengs.
- **Skalabygger (§5.3)** og **findelt karakterskala (§5.2):** hører til
  §10 i spec-en.
- **Klassekart med gruppefarger og logg, vurderinger som kalender:**
  tegnes i neste runde.

## Gjennomgang 13.10 (funksjonelle feil)

Rettet, med tester: ferdige vurderinger fylte fristlista på I dag;
vurderingsfristen fulgte ikke med når en økt ble flyttet; kalenderstrømmen
ble bare bygget ved oppstart; sikkerhetskopi og arkiv ble bare tatt ved
oppstart, og I dag skiftet ikke dag over midnatt (useIdag); «Elever som
glipper» på forsiden brukte en annen regel enn Elever-lista; antall elever
i fristlista talte slettede elever; økt-koder kunne bli like etter en
sletting; duplisering tok ikke med kompetansemål; klassekart for fjernede
fag ble stående. Samme kveld: vektingen i samtaletrekningen, blinking ved
dra-og-slipp i timeplanen, og at samtaletid og pause ikke ble husket.

## SPEC.md og DESIGN.md

Følger appen; arbeidet er iterativt (CLAUDE.md). SPEC.md ble oppdatert
13.10: Elever (§4.3), økta med to moduser (§4.4), fagsiden (§4.2), PDF-en
(§4.9), fravær mot 10 % (ny §4.12), arkivmappa (§4.8 og §8) og en ny bolk
om sikkerhet i §8.

## Kjent

- **Issues fra Torbjørn (GitHub):** #1–#9 og #11–#13, #15, #16 er rettet
  13.10. Det som merkes for brukeren:
  - Arkivmappa må velges på nytt én gang (Innstillinger › Arkiv); den
    huskes nå i `arkivmappe.txt`, ikke i databasen (#1).
  - Kalenderstrømmen har ny adresse med en hemmelig nøkkel
    (`/<nøkkel>/arsplan.ics`), og et eksisterende abonnement må legges inn
    på nytt (#11).
  - CalDAV godtar bare `https://` (#9).
  - `sql:allow-execute` står fortsatt åpen; andre skrivinger med flere
    steg kan flyttes til `transaksjon` etter hvert (#2).
- **Åpent:** #10 signering (venter, koster penger; workflowen er låst og
  delt i test og bygg). #14 er gjort: elevkortet og Samtaler er delt i
  `elevkort/` og `samtaler/`, med `useLagretInnstilling` for innstillinger
  som hører til et fag.
- **Under utvikling** (`tauri dev`) kan vinduet bli blankt etter at koden
  er endret mens appen kjører. Lukk og start vinduet på nytt. Den ferdige
  appen er ikke berørt.
- **Skjermkomponentene har ingen tester.** Datalaget er godt dekket.
- **`caldav.ts` sin nettverksdel er utestet**; feltgrensen er testet.

## Tester

Testbasen er ekte SQLite i minnet med de ekte migrasjonene. Dekningen er
tung i datalaget og tynn i skjermlaget.
