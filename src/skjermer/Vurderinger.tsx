import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  bekreftUtkast,
  hentVurderinger,
  hentVurderingsskalaer,
  opprettVurdering,
  hentOktvalg,
  knyttOkt,
  type Oktvalg,
  type Vurdering,
  type Vurderingstype,
} from "../data/vurderinger";
import {
  byggOversikt,
  filtrer,
  GRUPPENAVN,
  harMentorelever,
  hentSamtalelinjer,
  MENTORORD,
  type Oversiktsrad,
  type Oversiktstype,
  type Samtalelinje,
  type Statusgruppe,
} from "../data/vurderingsoversikt";
import { hentSkolear } from "../data/skolear";
import { hentSamtaledager, type Samtaledag } from "../data/samtale";
import {
  hentRunder,
  opprettRunde,
  rundenavn,
  type Samtalerunde,
  hentMentorklasse,
} from "../data/samtalerunde";
import { iDag } from "./tidsplan/Generator";
import { oktetikett } from "./Vurderingsfelter";
import type { FagIAr } from "../data/fag";
import type { Skala } from "../skala";
import {
  Bryter,
  Fagfirkant,
  Felt,
  Kappet,
  Knapp,
  Kontekstmeny,
  Menylinje,
  Menyskille,
  Menyvalg,
  Filterlenke,
} from "../ui/felles";
import {
  slettRundeMedSporsmal,
  slettTrekningMedSporsmal,
  slettVurderingMedSporsmal,
} from "./Slettmeny";
import { Tomside } from "../ui/Tomside";
import { useArk } from "../ui/Arkstabel";
import { lyttVurderinger, varsleVurderinger } from "../data/endringer";
import { Velger } from "../ui/Velger";
import { useLagretInnstilling } from "../ui/useLagretInnstilling";
import { useTomromsmeny } from "../ui/tomrom";
import { IVerktoylinja } from "../ui/Verktoylinje";
import {
  dupliserVurdering,
  flyttFrist,
  karakterraderFor,
  fristvalg,
  type Fristvalg,
} from "../data/vurderingmeny";
import { leggTilAngring } from "../ui/angre";
import { visToast } from "../ui/Toast";
import { slettVurderingHelt } from "../data/slettvurdering";
import { Utkastmerke, Vurderingsikon } from "../ui/Vurderingsikon";

/**
 * Vurderinger og samtaler (SPEC §4.6, ARBEIDSLISTE 28.0, lerretet
 * VurderingerSamtaler): én fane for alt som har en tidsplan eller skal
 * føres. Gruppert etter status — Nå · Kommende · Til føring · Ferdig —
 * filtrert på type og fag. Mentorsamtaler står her for å samle
 * tidsplanene, men er ikke vurderinger, og vises bare for den som har
 * mentorelever.
 *
 * Egen skjerm, ikke en bolk inne i fagportalen: de samme vurderingene vises
 * både under faget og under eleven, så de bor ett sted og lånes ut derfra.
 */
export function Vurderinger({
  skolearId,
  fag,
  onApneTrekning,
}: {
  skolearId: string;
  fag: FagIAr[];
  /** fag-id eller «mentor»: samtaletrekkeren for det som ikke har eget ark */
  onApneTrekning: (id: string) => void;
}) {
  const [vurderinger, setVurderinger] = useState<Vurdering[]>([]);
  const [lastet, setLastet] = useState(false);
  const [linjer, setLinjer] = useState<Samtalelinje[]>([]);
  const [dager, setDager] = useState<Samtaledag[]>([]);
  const [runder, setRunder] = useState<Samtalerunde[]>([]);
  const [harMentor, setHarMentor] = useState(false);
  // Klassen til mentorgruppa, når alle går i samme (28.0).
  const [mentorklasse, setMentorklasse] = useState<string | null>(null);
  useEffect(() => {
    void hentMentorklasse(skolearId).then(setMentorklasse);
  }, [skolearId]);
  // Skoleåret etter tittelen, som i tegningen (28.0).
  const [arNavn, setArNavn] = useState<string | null>(null);
  useEffect(() => {
    void hentSkolear().then((a) =>
      setArNavn(a.find((x) => x.id === skolearId)?.navn ?? null),
    );
  }, [skolearId]);
  const [skalaer, setSkalaer] = useState<Skala[]>([]);
  const [valgt, setValgt] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useLagretInnstilling<
    Oversiktstype | "alle"
  >(
    "vurderinger_type",
    "alle",
    (v) =>
      v === "skriftlig" ||
      v === "muntlig" ||
      v === "innlevering" ||
      v === "mentor"
        ? v
        : "alle",
    String,
  );
  // Fagbrikkene: flervalg, ingen valgt = alle fag. Huskes.
  const [fagValg, setFagValg] = useLagretInnstilling<string[]>(
    "vurderinger_fag",
    [],
    (v) => (v ? v.split(",").filter(Boolean) : []),
    (v) => v.join(","),
  );
  const [ny, setNy] = useState<Vurderingstype | null>(null);
  const tomrom = useTomromsmeny();
  const ark = useArk();

  async function last() {
    const [v, d, l, r] = await Promise.all([
      hentVurderinger(skolearId),
      hentSamtaledager(skolearId),
      hentSamtalelinjer(skolearId),
      hentRunder(skolearId),
    ]);
    // Kolonner ført inn i Karakterer er ikke noe å føre eller holde (43.2).
    setVurderinger(v.filter((x) => !x.fortInn));
    setDager(d);
    setLinjer(l);
    setRunder(r);
    setLastet(true);
  }

  useEffect(() => {
    void last();
    void hentVurderingsskalaer().then(setSkalaer);
    void harMentorelever(skolearId).then(setHarMentor);
  }, [skolearId]);
  // Vurderingen åpnes som et ark over lista; endres den der, skal lista
  // vise det med en gang.
  useEffect(() => lyttVurderinger(() => void last()), [skolearId]);
  // «Pågår · … er inne» skal følge klokka.
  const [naa, setNaa] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNaa(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const rader = useMemo(
    () =>
      byggOversikt({
        vurderinger,
        dager,
        linjer,
        harMentor,
        runder,
        naa,
      }),
    [vurderinger, dager, linjer, harMentor, runder, naa],
  );
  const fagSett = useMemo(
    () => new Set(fagValg.filter((id) => fag.some((f) => f.id === id))),
    [fagValg, fag],
  );
  const synlige = filtrer(rader, typeFilter, fagSett);

  function apne(r: Oversiktsrad) {
    setValgt(r.id);
    if ("vurdering" in r.apner) ark.apneVurdering(r.apner.vurdering);
    else if ("runde" in r.apner) ark.apneRunde(r.apner.runde);
    else onApneTrekning(r.apner.trekning);
  }

  // Sletting rett fra raden (34.1): vurderingen med tidsplanen, runden,
  // eller en trekning fra samtaletrekkeren.
  async function slettRad(r: Oversiktsrad) {
    if ("vurdering" in r.apner)
      await slettVurderingMedSporsmal({
        id: r.apner.vurdering,
        tittel: r.tittel,
      });
    else if ("runde" in r.apner)
      await slettRundeMedSporsmal({ id: r.apner.runde, navn: r.tittel });
    else {
      const hvem = r.apner.trekning;
      await slettTrekningMedSporsmal(
        r.tittel,
        dager.filter(
          (d) =>
            !d.vurderingId &&
            !d.samtalerundeId &&
            (hvem === "mentor"
              ? d.skolearFagId === null
              : d.skolearFagId === hvem),
        ),
      );
    }
    await last();
  }

  const typer: [Oversiktstype | "alle", string][] = [
    ["alle", "Alle"],
    ["skriftlig", "Skriftlig"],
    ["muntlig", "Muntlig"],
    ["innlevering", "Innlevering"],
    ...(harMentor
      ? [["mentor", MENTORORD.samtaler] as [Oversiktstype, string]]
      : []),
  ];
  const utkast = synlige.filter((r) => r.utkast);

  return (
    <div
      onContextMenu={tomrom.onContextMenu}
      className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-auto"
    >
      {tomrom.pos && (
        <Kontekstmeny x={tomrom.pos.x} y={tomrom.pos.y} onLukk={tomrom.lukk}>
          {fag.length > 0 && (
            <>
              <Menyvalg onKlikk={() => setNy("skriftlig")}>
                Ny skriftlig prøve
              </Menyvalg>
              <Menyvalg onKlikk={() => setNy("muntlig")}>
                Ny muntlig vurdering
              </Menyvalg>
              <Menyvalg onKlikk={() => setNy("innlevering")}>
                Ny innlevering
              </Menyvalg>
            </>
          )}
          {harMentor && (
            <Menyvalg
              onKlikk={() =>
                void opprettRunde(
                  skolearId,
                  rundenavn(iDag(), MENTORORD.samtaler),
                ).then((id) => ark.apneRunde(id))
              }
            >
              Ny runde med {MENTORORD.samtaler.toLowerCase()}
            </Menyvalg>
          )}
        </Kontekstmeny>
      )}
      <IVerktoylinja>
        {arNavn && (
          <span className="text-[calc(14px*var(--tekst-skala))] tabular-nums text-blekk-svak">
            {arNavn}
          </span>
        )}
        <span className="ml-auto" />
        <NyMeny
          harMentor={harMentor}
          kanVurdere={fag.length > 0}
          onVelg={(t) =>
            t === "mentor"
              ? void opprettRunde(
                  skolearId,
                  rundenavn(iDag(), MENTORORD.samtaler),
                ).then((id) => ark.apneRunde(id))
              : setNy(t)
          }
        />
      </IVerktoylinja>

      {lastet && rader.length === 0 && !ny ? (
        <Tomside
          tegning="vurderinger"
          tittel={
            fag.length === 0
              ? "Legg inn fagene dine først"
              : "Ingen vurderinger ennå"
          }
          tekst={
            fag.length === 0
              ? "Vurderingene hører til et fag. Når fagene er lagt inn, kan du lage prøver, muntlige vurderinger og innleveringer her."
              : "Lag en skriftlig prøve, en muntlig vurdering med tidsplan, eller en innlevering med frist."
          }
          hoved={
            fag.length > 0
              ? { tekst: "+ Ny vurdering", onKlikk: () => setNy("skriftlig") }
              : undefined
          }
          sekundar={
            harMentor
              ? {
                  tekst: MENTORORD.samtaler,
                  onKlikk: () =>
                    void opprettRunde(
                      skolearId,
                      rundenavn(iDag(), MENTORORD.samtaler),
                    ).then((id) => ark.apneRunde(id)),
                }
              : undefined
          }
          hint="Tips: du kan også lage en vurdering rett fra en økt."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {typer.map(([id, navn]) => (
              <Filterbrikke
                key={id}
                pa={typeFilter === id}
                onKlikk={() => setTypeFilter(id)}
              >
                {navn}
                <small className="text-[11.5px] tabular-nums opacity-60">
                  {id === "alle"
                    ? filtrer(rader, "alle", fagSett).length
                    : filtrer(rader, id, fagSett).length}
                </small>
              </Filterbrikke>
            ))}
            {fag.length > 1 && <span className="w-3" />}
            {fag.length > 1 &&
              fag.map((f) => (
                <Filterbrikke
                  key={f.id}
                  pa={fagSett.has(f.id)}
                  onKlikk={() =>
                    setFagValg(
                      fagSett.has(f.id)
                        ? [...fagSett].filter((x) => x !== f.id)
                        : [...fagSett, f.id],
                    )
                  }
                >
                  <Fagfirkant farge={f.farge} />
                  {f.kode}
                </Filterbrikke>
              ))}
          </div>

          {ny && (
            <div className="mt-4">
              <NyVurdering
                fag={fag}
                skalaer={skalaer}
                startType={ny}
                startFagId={fagSett.size === 1 ? [...fagSett][0] : fag[0]?.id}
                onLagret={async (id) => {
                  setNy(null);
                  await last();
                  setValgt(id);
                  ark.apneVurdering(id);
                }}
                onAvbryt={() => setNy(null)}
              />
            </div>
          )}

          {utkast.length > 0 && (
            <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-flate-svak px-3.5 py-2 text-liten text-blekk-dempet">
              <Utkastmerke />
              <span className="flex-1">
                {utkast.length} hentet fra i fjor. De står ikke blant fristene
                før du bekrefter dem.
              </span>
              <Knapp
                onClick={async () => {
                  await bekreftUtkast(utkast.map((r) => r.id));
                  await last();
                }}
              >
                Bekreft alle
              </Knapp>
            </div>
          )}

          {(Object.keys(GRUPPENAVN) as Statusgruppe[]).map((g) => {
            const gruppe = synlige.filter((r) => r.gruppe === g);
            if (gruppe.length === 0) return null;
            return (
              <section key={g}>
                <h2 className="mx-1 mb-2 mt-[22px] flex items-center gap-2 text-[calc(12px*var(--tekst-skala))] font-semibold text-blekk-dempet">
                  {GRUPPENAVN[g]}
                  <small className="font-normal text-blekk-svak">
                    {gruppe.length}
                  </small>
                </h2>
                {gruppe.map((r) => (
                  <Rad
                    key={`${r.type}-${r.id}`}
                    rad={r}
                    valgt={valgt === r.id}
                    onVelg={() => apne(r)}
                    onSlett={() => void slettRad(r)}
                    mentorklasse={mentorklasse}
                    fag={fag}
                  />
                ))}
              </section>
            );
          })}
          {synlige.length === 0 && (
            <p className="mt-8 text-center text-brod text-blekk-dempet">
              Ingenting med dette filteret.
            </p>
          )}

          {harMentor && (
            <p className="mx-1 my-[18px] max-w-[640px] text-liten leading-relaxed text-blekk-svak">
              {MENTORORD.samtaler} ligger her for å samle alle tidsplanene, men
              er ikke vurderinger: de gir ingen karakter, og notatene vises
              aldri i faget. Du ser dem bare når du har {MENTORORD.elever}.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** Filtrene over lista: understreket tekst (38.5). */
function Filterbrikke({
  pa,
  onKlikk,
  children,
}: {
  pa: boolean;
  onKlikk: () => void;
  children: React.ReactNode;
}) {
  return (
    <Filterlenke pa={pa} onKlikk={onKlikk}>
      {children}
    </Filterlenke>
  );
}

/** «+ Ny ⌄»: de tre vurderingsformene, og under en strek mentorsamtaler. */
function NyMeny({
  harMentor,
  kanVurdere,
  onVelg,
}: {
  harMentor: boolean;
  kanVurdere: boolean;
  onVelg: (t: Vurderingstype | "mentor") => void;
}) {
  // Menyen legges i body: verktøylinja kapper alt som stikker ut av den.
  const [apen, setApen] = useState<{ right: number; top: number } | null>(null);
  const boks = useRef<HTMLDivElement>(null);
  const menyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!apen) return;
    const ut = (e: MouseEvent) => {
      const m = e.target as Node;
      if (!boks.current?.contains(m) && !menyRef.current?.contains(m))
        setApen(null);
    };
    const tast = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setApen(null);
    };
    window.addEventListener("mousedown", ut);
    window.addEventListener("keydown", tast, true);
    return () => {
      window.removeEventListener("mousedown", ut);
      window.removeEventListener("keydown", tast, true);
    };
  }, [apen]);

  const valg: [Exclude<Oversiktstype, "mentor">, string, string][] = [
    ["skriftlig", "Skriftlig prøve", "I en økt. Føres etterpå."],
    [
      "muntlig",
      "Muntlig vurdering",
      "Med tidsplan, oppgaver som trekkes og rubrikk.",
    ],
    ["innlevering", "Innlevering", "Med frist. Kryss av hvem som har levert."],
  ];
  const velg = (t: Vurderingstype | "mentor") => {
    setApen(null);
    onVelg(t);
  };
  return (
    <div ref={boks} className="relative">
      <button
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setApen((a) =>
            a
              ? null
              : { right: window.innerWidth - r.right, top: r.bottom + 8 },
          );
        }}
        aria-expanded={!!apen}
        className="flex h-8 items-center gap-1.5 rounded-vanlig bg-aksent px-3.5 text-brod font-medium text-ark hover:bg-aksent-mork"
      >
        + Ny<span className="text-[11px] opacity-70">⌄</span>
      </button>
      {apen &&
        createPortal(
          <div
            ref={menyRef}
            className="glass-meny ny-meny-inn fixed z-[60] w-[330px] rounded-[16px] p-1.5"
            style={{ right: apen.right, top: apen.top }}
          >
            {kanVurdere &&
              valg.map(([t, navn, hint]) => (
                <button
                  key={t}
                  onClick={() => velg(t)}
                  className="flex w-full items-start gap-3 rounded-[11px] p-2.5 text-left hover:bg-flate"
                >
                  <Typeikon type={t} />
                  <span>
                    <b className="block text-[13.5px] font-medium">{navn}</b>
                    <small className="mt-0.5 block text-liten leading-snug text-blekk-svak">
                      {hint}
                    </small>
                  </span>
                </button>
              ))}
            {harMentor && (
              <>
                {kanVurdere && <div className="mx-2 my-1 h-px bg-linje-svak" />}
                <button
                  onClick={() => velg("mentor")}
                  className="flex w-full items-start gap-3 rounded-[11px] p-2.5 text-left hover:bg-flate"
                >
                  <Typeikon type="mentor" />
                  <span>
                    <b className="block text-[13.5px] font-medium">
                      {MENTORORD.samtaler}
                    </b>
                    <small className="mt-0.5 block text-liten leading-snug text-blekk-svak">
                      {MENTORORD.hjelp}
                    </small>
                  </span>
                </button>
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Ikonet for formen, 30 × 30 som i lerretet. Egne tegninger. */
function Typeikon({ type }: { type: Oversiktstype }) {
  return (
    <span
      aria-hidden
      // Uten rute rundt (kartleggingen, gruppe A).
      className={`grid h-[30px] w-[30px] shrink-0 place-items-center ${
        type === "mentor" ? "text-aksent" : "text-blekk-svak"
      }`}
    >
      <svg
        viewBox="0 0 16 16"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {type === "skriftlig" && (
          <>
            <path d="M4 2.5h6l2.5 2.5v8.5h-8.5z" />
            <path d="M6 7h4.5M6 9.5h4.5" />
          </>
        )}
        {type === "muntlig" && (
          <path d="M3 4.5a2 2 0 012-2h6a2 2 0 012 2v4a2 2 0 01-2 2H8l-3 2.5v-2.5a2 2 0 01-2-2z" />
        )}
        {type === "innlevering" && (
          <>
            <path d="M8 2.5v7M5 6.5l3 3 3-3" />
            <path d="M3 11v2h10v-2" />
          </>
        )}
        {type === "mentor" && (
          <>
            <circle cx="6" cy="6" r="2.2" />
            <circle cx="11" cy="6.5" r="1.8" />
            <path d="M2.5 13c.6-2.2 2-3.2 3.5-3.2s2.9 1 3.5 3.2M10 10c1.5 0 2.8.8 3.4 2.6" />
          </>
        )}
      </svg>
    </span>
  );
}

const TYPENAVN: Record<Oversiktstype, string> = {
  skriftlig: "Skriftlig",
  muntlig: "Muntlig",
  innlevering: "Innlevering",
  mentor: MENTORORD.samtaler,
};

function Rad({
  rad: r,
  valgt,
  onVelg,
  onSlett,
  mentorklasse,
  fag,
}: {
  rad: Oversiktsrad;
  valgt: boolean;
  onVelg: () => void;
  onSlett: () => void;
  mentorklasse: string | null;
  /** fagene i år, til «Dupliser til et annet fag» (33.6) */
  fag: FagIAr[];
}) {
  const mentor = r.type === "mentor";
  const pst = r.av > 0 ? Math.min(100, Math.round((r.ant / r.av) * 100)) : 0;
  // «⋯» ved raden og høyreklikk gir samme meny.
  const [meny, setMeny] = useState<{ x: number; y: number } | null>(null);
  // Høyreklikk på en vurdering (33.6): ny frist blant fagets neste økter,
  // og en kopi i et annet fag. Mentorrunder og trekninger har bare Åpne og
  // Slett.
  const vurderingId = "vurdering" in r.apner ? r.apner.vurdering : null;
  const [frister, setFrister] = useState<Fristvalg[]>([]);
  useEffect(() => {
    if (!meny || !vurderingId || !r.skolearFagId) return;
    let gjeldende = true;
    void fristvalg(r.skolearFagId).then((f) => gjeldende && setFrister(f));
    return () => {
      gjeldende = false;
    };
  }, [meny, vurderingId, r.skolearFagId]);
  const andreFag = fag.filter((f) => f.id !== r.skolearFagId);

  async function endreFrist(dato: string | null) {
    if (!vurderingId) return;
    const tilbake = await flyttFrist(vurderingId, dato);
    const tekst = dato
      ? `Ny frist for «${r.tittel}»: ${kortdag(dato)}`
      : `«${r.tittel}» har ikke frist lenger`;
    const angring = { tekst, angre: tilbake };
    leggTilAngring(angring);
    visToast(tekst, { angring });
  }

  async function dupliserTil(f: FagIAr) {
    if (!vurderingId) return;
    const ny = await dupliserVurdering(vurderingId, f.id);
    const tekst = `«${r.tittel}» er kopiert til ${f.kode}, uten frist`;
    const angring = {
      tekst,
      angre: async () => {
        await slettVurderingHelt(ny);
        varsleVurderinger();
      },
    };
    leggTilAngring(angring);
    visToast(tekst, { angring });
  }

  async function kopierTeams() {
    if (!vurderingId) return;
    const { kopierKarakterliste } = await import("./muntlig/eksport");
    await kopierKarakterliste(
      r.tittel,
      await karakterraderFor(vurderingId),
      true,
    );
    visToast(`Karakterlista for «${r.tittel}» er kopiert`);
  }

  const slettetekst =
    "vurdering" in r.apner
      ? "Slett vurderingen…"
      : "runde" in r.apner
        ? "Slett runden…"
        : "Slett planen…";
  return (
    <div
      className="group relative border-b border-linje-svak"
      onContextMenu={(e) => {
        e.preventDefault();
        setMeny({ x: e.clientX, y: e.clientY });
      }}
    >
      <button
        onClick={onVelg}
        // En rad i lista, ikke et kort (kartleggingen, B). Valgt og
        // pågående har blå tone.
        className={`grid w-full grid-cols-[30px_minmax(0,1fr)_170px_150px_24px] items-center gap-3.5 rounded-vanlig px-3.5 py-3 text-left transition-colors duration-200 ${
          r.pagar || valgt ? "bg-valgt" : "hover:bg-flate-svak"
        } ${r.utkast ? "opacity-60" : ""}`}
      >
        <Typeikon type={r.type} />
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <Kappet
              verdi={r.tittel}
              klasse="min-w-0 text-[calc(14px*var(--tekst-skala))] font-medium"
            />
            {r.utkast && <Utkastmerke />}
          </div>
          <div className="mt-[3px] flex items-center gap-[7px] text-liten text-blekk-svak">
            {r.fagKode && <Fagfirkant farge={r.farge} />}
            {mentor && mentorklasse && (
              <span className="h-2 w-2 shrink-0 rounded-[2px] bg-aksent" />
            )}
            <span className="truncate">
              {(mentor
                ? mentorklasse
                  ? [mentorklasse, MENTORORD.samtaler]
                  : [MENTORORD.gruppe, "ingen karakter"]
                : [r.fagKode, TYPENAVN[r.type], r.skalaNavn]
              )
                .filter(Boolean)
                .join(", ")}
            </span>
          </div>
        </div>
        <div className="min-w-0">
          <div className="truncate text-[calc(13px*var(--tekst-skala))] tabular-nums">
            {r.dato}
          </div>
          <div className="mt-[3px] flex items-center gap-[7px] text-liten text-blekk-svak">
            {r.pagar && (
              <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-lys-gronn" />
            )}
            <span className="truncate">{r.info}</span>
          </div>
        </div>
        <div>
          <div className="h-[5px] overflow-hidden rounded-[3px] bg-flate">
            <span
              className={`block h-full rounded-[3px] ${mentor ? "bg-aksent" : "bg-aksent/70"}`}
              style={{ width: `${pst}%` }}
            />
          </div>
        </div>
        <span
          className={`text-[16px] text-blekk-svakest group-hover:invisible group-focus-within:invisible ${meny ? "invisible" : ""}`}
        >
          ›
        </span>
      </button>
      <button
        aria-label={`Mer for ${r.tittel}`}
        aria-expanded={!!meny}
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          setMeny(meny ? null : { x: b.right - 280, y: b.bottom + 6 });
        }}
        className={`absolute right-2 top-1/2 grid h-[30px] w-[30px] -translate-y-1/2 place-items-center rounded-full text-blekk-dempet hover:bg-flate focus-visible:opacity-100 group-hover:opacity-100 ${
          meny ? "bg-flate opacity-100" : "opacity-0"
        }`}
      >
        ⋯
      </button>
      {meny && (
        <Kontekstmeny
          x={meny.x}
          y={meny.y}
          tittel={r.tittel}
          onLukk={() => setMeny(null)}
        >
          <Menyvalg tast="↵" onKlikk={onVelg}>
            <Menylinje>
              {r.type === "skriftlig" || r.type === "innlevering"
                ? "Før karakterer"
                : "Åpne"}
            </Menylinje>
          </Menyvalg>
          {vurderingId && r.skolearFagId && (
            <>
              <Menyvalg
                undermeny={
                  <>
                    {frister.map((f) => (
                      <Menyvalg
                        key={`${f.dato} ${f.klokkeslett}`}
                        hint={f.tema ?? undefined}
                        onKlikk={() => void endreFrist(f.dato)}
                      >
                        {kortdag(f.dato)}
                        {f.klokkeslett ? ` kl. ${f.klokkeslett}` : ""}
                      </Menyvalg>
                    ))}
                    {frister.length > 0 && <Menyskille />}
                    <Menyvalg onKlikk={() => void endreFrist(null)}>
                      Ingen frist
                    </Menyvalg>
                  </>
                }
              >
                <Menylinje>Endre frist</Menylinje>
              </Menyvalg>
              {andreFag.length > 0 && (
                <Menyvalg
                  undermeny={andreFag.map((f) => (
                    <Menyvalg key={f.id} onKlikk={() => void dupliserTil(f)}>
                      <span className="inline-flex items-center gap-2">
                        <Fagfirkant farge={f.farge} />
                        {f.kode}
                      </span>
                    </Menyvalg>
                  ))}
                >
                  <Menylinje>Dupliser til et annet fag</Menylinje>
                </Menyvalg>
              )}
              <Menyskille />
              <Menyvalg onKlikk={() => void kopierTeams()}>
                <Menylinje under="Karakter og kommentar per elev">
                  Kopier til Teams
                </Menylinje>
              </Menyvalg>
            </>
          )}
          <Menyskille />
          <Menyvalg farlig onKlikk={onSlett}>
            <Menylinje>{slettetekst}</Menylinje>
          </Menyvalg>
        </Kontekstmeny>
      )}
    </div>
  );
}

/**
 * Ny vurdering (44.5, lerretet UnslopNyVurdering): en dialog i den
 * rekkefølgen den fylles ut. Fag og navn; type, med «Ført inn» for det som
 * er holdt utenfor Økta (43.1); når; skala; hvem (muntlig: én og én eller
 * i grupper); teller i karaktergrunnlaget; og for ført inn «Vis i
 * kalenderen». Kriterier, oppgaver og tidsplan kommer under Planlegg.
 */
function NyVurdering({
  fag,
  skalaer,
  startType,
  startFagId,
  onLagret,
  onAvbryt,
}: {
  fag: FagIAr[];
  skalaer: Skala[];
  startType: Vurderingstype;
  startFagId?: string;
  onLagret: (id: string) => void;
  onAvbryt: () => void;
}) {
  const [fagId, setFagId] = useState(startFagId ?? fag[0]?.id ?? "");
  const [tittel, setTittel] = useState("");
  const [type, setType] = useState<Vurderingstype | "fort">(startType);
  const [frist, setFrist] = useState("");
  const [skalaId, setSkalaId] = useState("");
  const [grupper, setGrupper] = useState(false);
  const [teller, setTeller] = useState(true);
  const [kalender, setKalender] = useState(false);
  // Økta prøven holdes i (skriftlig, innlevering, praktisk). Muntlig velger
  // øktene i tidsplanen, og ført inn har bare en dato.
  const [oktId, setOktId] = useState("");
  const [okter, setOkter] = useState<Oktvalg[]>([]);
  useEffect(() => {
    setOktId("");
    if (fagId) void hentOktvalg(fagId).then(setOkter);
  }, [fagId]);
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onAvbryt();
    };
    window.addEventListener("keydown", tast, true);
    return () => window.removeEventListener("keydown", tast, true);
  }, [onAvbryt]);

  // Fagets standard for nye vurderinger (29.2), ellers den første.
  const fagSkala = fag.find((f) => f.id === fagId)?.vurderingsskalaId;
  const valgtSkala = skalaId || fagSkala || skalaer[0]?.id || "";
  const valgtFag = fag.find((f) => f.id === fagId);

  async function lagre() {
    if (!fagId || tittel.trim() === "" || !valgtSkala) return;
    if (type === "fort") {
      const { lagKolonne } = await import("../data/egenkolonne");
      await lagKolonne({
        skolearFagId: fagId,
        tittel: tittel.trim(),
        dato: frist || null,
        innforing: "karakter",
        skalaId: valgtSkala,
        vekt: teller ? 1 : 0,
        visIKalender: kalender,
      });
      visToast(
        `«${tittel.trim()}» står i Karakterer for ${valgtFag?.kode ?? "faget"}`,
      );
      onAvbryt();
      return;
    }
    const okt = okter.find((o) => o.id === oktId);
    const id = await opprettVurdering(
      fagId,
      valgtSkala,
      tittel.trim(),
      type,
      frist || okt?.dato || null,
    );
    if (okt && type !== "muntlig") await knyttOkt(id, okt.id);
    if (!teller) {
      const { settVekt } = await import("../data/karakterer");
      await settVekt(id, 0);
    }
    if (type === "muntlig" && grupper) {
      const { settMuntlig } = await import("../data/muntlig");
      await settMuntlig(id, { gruppe: 3 });
    }
    onLagret(id);
  }

  const TYPER: { id: Vurderingstype | "fort"; navn: string; hint: string }[] = [
    { id: "skriftlig", navn: "Skriftlig", hint: "prøve" },
    { id: "innlevering", navn: "Innlevering", hint: "levert innen en frist" },
    { id: "muntlig", navn: "Muntlig", hint: "med tidsplan" },
    { id: "praktisk", navn: "Praktisk", hint: "framføring, produkt" },
    { id: "fort", navn: "Ført inn", hint: "holdt utenfor Økta" },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-blekk/20 p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onAvbryt()}
    >
      <div
        role="dialog"
        aria-label="Ny vurdering"
        data-esc-forst
        onKeyDown={(e) => {
          if (e.key === "Enter" && !(e.target as HTMLElement).closest("button"))
            void lagre();
        }}
        className="flex max-h-full w-[520px] max-w-full flex-col gap-4 overflow-auto rounded-[12px] bg-ark p-6 text-brod shadow-[0_24px_60px_rgba(28,28,26,.25)]"
      >
        <div className="flex items-center">
          <h2 className="text-[calc(18px*var(--tekst-skala))] font-medium">
            Ny vurdering
          </h2>
          <span className="flex-1" />
          <button
            onClick={onAvbryt}
            aria-label="Lukk"
            className="grid h-7 w-7 place-items-center rounded-full text-blekk-dempet hover:bg-flate"
          >
            ×
          </button>
        </div>

        <label className="block">
          <Etikett>Fag</Etikett>
          <Velger
            verdi={fagId}
            settVerdi={setFagId}
            valg={fag.map((f) => ({
              verdi: f.id,
              tekst: f.kode,
              farge: f.farge,
              firkant: true,
            }))}
          />
        </label>
        <Felt
          etikett="Navn"
          verdi={tittel}
          settVerdi={setTittel}
          plassholder="Fagartikkel: markedsanalyse"
          autoFocus
        />

        <div>
          <Etikett>Type</Etikett>
          <div className="grid grid-cols-2 gap-1.5">
            {TYPER.map((t) => (
              <button
                key={t.id}
                onClick={() => setType(t.id)}
                className={`flex items-center gap-2 rounded-[8px] px-2.5 py-2 text-left ${
                  type === t.id
                    ? "bg-valgt shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
                    : "bg-flate-svak hover:bg-flate"
                }`}
              >
                {t.id !== "fort" && <Vurderingsikon type={t.id} />}
                <span className="min-w-0">
                  <span className="block font-medium">{t.navn}</span>
                  <span className="block text-etikett text-blekk-svak">
                    {t.hint}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {type !== "muntlig" && type !== "fort" && (
            <label className="block">
              <Etikett>Økt</Etikett>
              <Velger
                verdi={oktId}
                settVerdi={setOktId}
                bredde="w-56"
                valg={[
                  { verdi: "", tekst: "Ingen økt", dempet: true },
                  ...okter
                    .filter((o) => o.dato >= iDag())
                    .map((o) => ({ verdi: o.id, tekst: oktetikett(o) })),
                ]}
              />
            </label>
          )}
          <Felt
            etikett={type === "fort" ? "Dato" : "Frist"}
            verdi={frist}
            settVerdi={setFrist}
            type="date"
            bredde="w-40"
          />
        </div>

        <label className="block">
          <Etikett>Skala</Etikett>
          <Velger
            verdi={valgtSkala}
            settVerdi={setSkalaId}
            valg={skalaer.map((s) => ({ verdi: s.id, tekst: s.navn }))}
          />
        </label>

        {type === "muntlig" && (
          <div>
            <Etikett>Hvem</Etikett>
            <Bryter
              verdi={grupper ? "grupper" : "en"}
              settVerdi={(v) => setGrupper(v === "grupper")}
              valg={[
                {
                  id: "en",
                  navn: "Én og én",
                },
                { id: "grupper", navn: "I grupper" },
              ]}
            />
            {grupper && (
              <p className="mt-1.5 text-etikett text-blekk-svak">
                Bruk lagrede grupper eller lag nye i tidsplanen etterpå, under
                Planlegg.
              </p>
            )}
          </div>
        )}

        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={teller}
            onChange={(e) => setTeller(e.target.checked)}
            className="mt-1 accent-[var(--color-aksent)]"
          />
          <span>
            <span className="block">Teller i karaktergrunnlaget</span>
            <span className="block text-etikett text-blekk-svak">
              Tas med når «Beregnet» regnes ut i Karakterer.
            </span>
          </span>
        </label>
        {type === "fort" && (
          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              checked={kalender}
              onChange={(e) => setKalender(e.target.checked)}
              className="mt-1 accent-[var(--color-aksent)]"
            />
            <span>
              <span className="block">Vis i kalenderen</span>
              <span className="block text-etikett text-blekk-svak">
                Som en hendelse bare du ser. Den sendes ikke til elevene.
              </span>
            </span>
          </label>
        )}

        <p className="text-etikett text-blekk-svak">
          Kriterier, oppgaver og tidsplan legger du til etterpå, under Planlegg.
        </p>
        <div className="flex justify-end gap-2">
          <Knapp variant="stille" onClick={onAvbryt}>
            Avbryt
          </Knapp>
          <Knapp
            variant="primar"
            onClick={() => void lagre()}
            disabled={!fagId || tittel.trim() === ""}
          >
            Lag vurdering ↵
          </Knapp>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Etikett({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-1 block text-etikettfelt text-blekk-dempet">
      {children}
    </span>
  );
}

/** «tor 15.10» */
function kortdag(dato: string): string {
  const d = new Date(`${dato}T00:00:00`);
  const dag = d
    .toLocaleDateString("nb-NO", { weekday: "short" })
    .replace(/\.$/, "");
  return `${dag} ${d.getDate()}.${d.getMonth() + 1}`;
}
