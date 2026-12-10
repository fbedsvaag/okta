import { Tomside } from "../ui/Tomside";
import { useEffect, useMemo, useRef, useState } from "react";
import { Elevfoto } from "../ui/Elevfoto";
import { confirm as bekreft } from "@tauri-apps/plugin-dialog";
import { lyttElever } from "../data/endringer";
import {
  finnEllerOpprettKlasse,
  frakobleFag,
  giKlasseNyttNavn,
  koblePaFag,
  settKlasse,
  hentElever,
  hentKlasser,
  settMentorFor,
  slettElever,
  slettKlasse,
  type ElevRad,
  type Klasse,
} from "../data/elever";
import type { FagIAr } from "../data/fag";
import { hentInnstilling, settInnstilling } from "../data/skolear";
import { NyElev } from "./NyElev";
import {
  Bryter,
  Fagfirkant,
  Felt,
  Knapp,
  Kontekstmeny,
  Menylinje,
  Menyskille,
  Menyvalg,
  Tomtilstand,
  Filterlenke,
  Statusord,
} from "../ui/felles";
import { hentForfalte } from "../data/elevnotat";
import { useArk } from "../ui/Arkstabel";
import { IVerktoylinja } from "../ui/Verktoylinje";
import { LaerNavn } from "./LaerNavn";
import { Hovermarkor } from "../ui/Hovermarkor";
import {
  Avkrysning,
  Flervalgslinje,
  Linjeknapp,
  nyttValg,
} from "../ui/Flervalg";
import { visToast } from "../ui/Toast";
import { useTomromsmeny } from "../ui/tomrom";
import { Skarprikk } from "../ui/Skarprikk";
import { hovedtast } from "../ui/taster";
import {
  fravaer,
  GRENSE,
  glipper,
  hentFravaersgrunnlag,
  hentOktrader,
  hoyesteFravaer,
  prosent,
  sisteRuter,
  timer,
  type Fagfravaer,
  type Oktrad,
  type Rute,
} from "../data/oktrader";
import { useLagretInnstilling } from "../ui/useLagretInnstilling";
import { lesJson } from "../data/json";
import {
  innsatsSnitt,
  nesteSortering,
  sammenlign,
  type Retning,
  type Sortering,
} from "./elevsortering";

type Gruppering = "klasse" | "fag" | "alfabetisk";
const GRUPPERING = "elev_gruppering";

/**
 * Elever — alle elever i året, SPEC §4.3, som lerretet «Elever» (11.1).
 *
 * En rolig liste å lese, ikke et regneark: bilde, navn, klasse, fag,
 * innsatsen de siste ti øktene og fraværet mot 10 %-grensen. Gruppert på
 * klasse, fag eller alfabetisk. Klikk åpner elevkortet, og det er der eleven
 * endres — klasse, fag, mentor, kjønn, sletting.
 */
export function Elever({
  skolearId,
  fag,
  startElev = null,
  onLimInn,
}: {
  skolearId: string;
  /** Elev som skal stå åpen med en gang, f.eks. klikket fra forsiden. */
  startElev?: string | null;
  fag: FagIAr[];
  onLimInn: () => void;
}) {
  const ark = useArk();
  const [elever, setElever] = useState<ElevRad[]>([]);
  const [klasser, setKlasser] = useState<Klasse[]>([]);
  const [rader, setRader] = useState<Oktrad[]>([]);
  const [grunnlag, setGrunnlag] = useState<Map<string, number | null>>(
    new Map(),
  );
  const [fane, setFane] = useState<"elever" | "klasser">("elever");
  const [sok, setSok] = useState("");
  const [gruppering, setGruppering] = useState<Gruppering>("klasse");
  // Ett fag om gangen, «uten» = elever uten fag (§4.3).
  const [filterFag, setFilterFag] = useState<string>("");
  const [baraMentor, setBaraMentor] = useState(false);
  // Elever med et åpent, forfalt oppfølgingspunkt (§4.7). Merket sier bare
  // at noe venter — aldri hva. Lista vises i klasserommet og i møter.
  const [forfalte, setForfalte] = useState<Set<string>>(new Set());
  const [meny, setMeny] = useState<{ x: number; y: number } | null>(null);
  const [nyApen, setNyApen] = useState(false);
  // Lær navnene (38.11): de elevene som står i lista nå.
  const [laerNavn, setLaerNavn] = useState(false);
  // Sist lagde elev: raden glir inn med et kort blink (19.1).
  const [nyeste, setNyeste] = useState<string | null>(null);
  useEffect(() => {
    if (!nyeste) return;
    const t = setTimeout(() => setNyeste(null), 1000);
    return () => clearTimeout(t);
  }, [nyeste]);
  // Sortering: klikk på et kolonnehode; samme kolonne igjen snur retningen.
  const [sortering, settSortering] = useLagretInnstilling<{
    kolonne: Sortering;
    retning: Retning;
  }>(
    "elever_sortering",
    { kolonne: "navn", retning: "opp" },
    (v) =>
      lesJson(v, { kolonne: "navn" as Sortering, retning: "opp" as Retning }),
    JSON.stringify,
  );
  const liste = useRef<HTMLDivElement>(null);
  // Flere elever samtidig (17.4), samme mønster som i Økter (16.3).
  const [valgte, setValgte] = useState<Set<string>>(new Set());
  const sistValgt = useRef<string | null>(null);

  // Kommer man hit med en elev i sikte, legger kortet seg over lista.
  useEffect(() => {
    if (startElev) ark.apneElev(startElev);
  }, [startElev]);

  async function last() {
    const [e, k, f, r, g] = await Promise.all([
      hentElever(skolearId),
      hentKlasser(skolearId),
      hentForfalte(skolearId),
      hentOktrader(skolearId),
      hentFravaersgrunnlag(skolearId),
    ]);
    setElever(e);
    setKlasser(k);
    setForfalte(f);
    setRader(r);
    setGrunnlag(g);
  }

  useEffect(() => {
    void last();
    void hentInnstilling(GRUPPERING).then((v) => {
      if (v === "klasse" || v === "fag" || v === "alfabetisk") setGruppering(v);
    });
  }, [skolearId]);

  // Endres en elev fra kortet over lista, skal lista vise det.
  useEffect(() => lyttElever(() => void last()), [skolearId]);

  function grupper(g: Gruppering) {
    setGruppering(g);
    void settInnstilling(GRUPPERING, g);
  }

  const fagEtterId = useMemo(() => new Map(fag.map((f) => [f.id, f])), [fag]);

  // Innsats, fravær og glipp per elev, regnet én gang per lasting.
  const tall = useMemo(() => {
    const iFaget =
      filterFag && filterFag !== "uten" ? new Set([filterFag]) : null;
    return new Map(
      elever.map((e) => {
        const ruter = sisteRuter(rader, e.id, iFaget);
        const alle = fravaer(rader, e.id, grunnlag);
        const fr = iFaget
          ? (alle.find((x) => x.skolearFagId === filterFag) ?? null)
          : hoyesteFravaer(alle);
        return [e.id, { ruter, fravaer: fr, glipper: glipper(ruter) }];
      }),
    );
  }, [elever, rader, grunnlag, filterFag]);

  const synlige = useMemo(() => {
    const s = sok.trim().toLocaleLowerCase("nb-NO");
    return elever
      .filter((e) => {
        if (
          filterFag === "uten"
            ? e.fagIder.length > 0
            : filterFag && !e.fagIder.includes(filterFag)
        )
          return false;
        if (baraMentor && !e.mentor) return false;
        if (
          s &&
          !`${e.fornavn} ${e.etternavn}`.toLocaleLowerCase("nb-NO").includes(s)
        )
          return false;
        return true;
      })
      .sort((a, b) => {
        // Kolonnen det er sortert på, så navnet som tiebreaker.
        const nokkel = (e: ElevRad): string | number | null => {
          switch (sortering.kolonne) {
            case "klasse":
              return e.klasseNavn;
            case "fag":
              return (
                e.fagIder
                  .map((id) => fagEtterId.get(id)?.kode ?? "")
                  .sort((x, y) => x.localeCompare(y, "nb-NO"))[0] ?? null
              );
            case "innsats":
              return innsatsSnitt(tall.get(e.id)?.ruter ?? []);
            case "fravaer":
              return tall.get(e.id)?.fravaer?.andel ?? null;
            default:
              return null;
          }
        };
        const navn = (e: ElevRad) => `${e.fornavn} ${e.etternavn}`;
        return sortering.kolonne === "navn"
          ? sammenlign(navn(a), navn(b), sortering.retning)
          : sammenlign(nokkel(a), nokkel(b), sortering.retning) ||
              navn(a).localeCompare(navn(b), "nb-NO");
      });
  }, [elever, sok, filterFag, baraMentor, sortering, tall, fagEtterId]);

  // Gruppene i rekkefølge. Med fag står en elev under hvert fag hen har.
  const grupperte = useMemo(() => {
    if (gruppering === "alfabetisk")
      return [{ navn: null as string | null, elever: synlige }];
    const kart = new Map<string, ElevRad[]>();
    const legg = (n: string, e: ElevRad) => {
      const l = kart.get(n);
      if (l) l.push(e);
      else kart.set(n, [e]);
    };
    for (const e of synlige) {
      if (gruppering === "klasse") legg(e.klasseNavn ?? "", e);
      else if (e.fagIder.length === 0) legg("", e);
      else
        for (const id of e.fagIder)
          if (!filterFag || filterFag === id)
            legg(fagEtterId.get(id)?.kode ?? "", e);
    }
    return [...kart.entries()]
      .sort(([a], [b]) =>
        a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "nb-NO"),
      )
      .map(([navn, elever]) => ({
        navn: navn || (gruppering === "klasse" ? "Uten klasse" : "Uten fag"),
        elever,
      }));
  }, [synlige, gruppering, fagEtterId, filterFag]);

  // Rekkefølgen slik lista står, til ⇧-klikk (17.4).
  const rekkefolge = useMemo(
    () => grupperte.flatMap((g) => g.elever.map((e) => e.id)),
    [grupperte],
  );

  // N åpner «Ny elev», utenom tekstfelter og når et ark ligger over.
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey)
        return;
      const mal = e.target as HTMLElement;
      if (mal.closest?.("input, textarea, select, [contenteditable]")) return;
      if (fane !== "elever" || document.querySelector("[data-inngang='teppe']"))
        return;
      e.preventDefault();
      setNyApen(true);
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  }, [fane]);

  // ⌘A velger alle som vises, utenom tekstfelter.
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (!hovedtast(e) || e.key.toLowerCase() !== "a") return;
      const mal = e.target as HTMLElement;
      if (mal.closest?.("input, textarea, [contenteditable]")) return;
      if (fane !== "elever") return;
      e.preventDefault();
      setValgte(new Set(synlige.map((x) => x.id)));
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  }, [synlige, fane]);

  /**
   * Sletter de valgte elevene etter en bekreftelse med antall og navn
   * (17.4). Alt de har (skåringer, notater, vurderinger, samtaler) går med.
   */
  async function slettValgte() {
    const hvem = elever.filter((e) => valgte.has(e.id));
    if (hvem.length === 0) return;
    const navn = hvem.map((e) => `${e.fornavn} ${e.etternavn}`);
    const liste =
      navn.length <= 12
        ? navn.join("\n")
        : `${navn.slice(0, 10).join("\n")}\n… og ${navn.length - 10} til`;
    const ok = await bekreft(
      `Slette ${hvem.length === 1 ? "eleven" : `${hvem.length} elever`}?\n\n${liste}\n\n` +
        "Skåringer, notater, vurderingsresultater og samtaler forsvinner med.",
    );
    if (!ok) return;
    await slettElever(hvem.map((e) => e.id));
    setValgte(new Set());
    await last();
    visToast(
      hvem.length === 1
        ? `${navn[0]} er slettet`
        : `${hvem.length} elever slettet`,
    );
  }

  /** Alle valgte er mentorelever: da fjerner knappen merket, ellers setter den. */
  const valgteErMentor =
    valgte.size > 0 &&
    elever.filter((e) => valgte.has(e.id)).every((e) => e.mentor);

  async function mentorForValgte() {
    const hvem = elever.filter((e) => valgte.has(e.id));
    const pa = !valgteErMentor;
    const n = await settMentorFor(
      hvem.map((e) => e.id),
      skolearId,
      pa,
    );
    await last();
    const uten = hvem.length - n;
    visToast(
      (pa
        ? `${n} ${n === 1 ? "elev er mentorelev" : "elever er mentorelever"}`
        : `${n} ${n === 1 ? "elev er ikke lenger mentorelev" : "elever er ikke lenger mentorelever"}`) +
        (pa && uten > 0 ? ` · ${uten} uten klasse ble hoppet over` : ""),
    );
  }

  // Fag og klasse for alle de valgte (35.7): en meny over knappen i linja.
  const [valgmeny, setValgmeny] = useState<{
    hva: "fag" | "klasse";
    x: number;
    y: number;
  } | null>(null);
  const fagknapp = useRef<HTMLSpanElement>(null);
  const klasseknapp = useRef<HTMLSpanElement>(null);
  function apneValgmeny(hva: "fag" | "klasse", rader: number) {
    const r = (
      hva === "fag" ? fagknapp : klasseknapp
    ).current?.getBoundingClientRect();
    if (!r) return;
    // Linja står nederst i vinduet: menyen åpner oppover.
    setValgmeny({ hva, x: r.left, y: r.top - rader * 34 - 24 });
  }
  const valgteElever = elever.filter((e) => valgte.has(e.id));
  const flere = (n: number) => `${n} ${n === 1 ? "elev" : "elever"}`;

  async function fagForValgte(f: FagIAr, inn: boolean) {
    const hvem = valgteElever.filter((e) => e.fagIder.includes(f.id) !== inn);
    if (hvem.length === 0) return;
    if (
      !inn &&
      !(await bekreft(
        `Ta ${flere(hvem.length)} ut av ${f.kode}?

Skåringene og vurderingene deres i faget blir liggende, og kommer tilbake om eleven legges inn igjen.`,
      ))
    )
      return;
    for (const e of hvem)
      await (inn ? koblePaFag(e.id, f.id) : frakobleFag(e.id, f.id));
    await last();
    visToast(
      inn
        ? `${flere(hvem.length)} lagt i ${f.kode}`
        : `${flere(hvem.length)} tatt ut av ${f.kode}`,
    );
  }

  async function klasseForValgte(k: Klasse | null) {
    const hvem = valgteElever.filter((e) => e.klasseId !== (k?.id ?? null));
    if (hvem.length === 0) return;
    for (const e of hvem) await settKlasse(e.id, skolearId, k?.id ?? null);
    await last();
    visToast(
      k
        ? `${flere(hvem.length)} flyttet til ${k.navn}`
        : `${flere(hvem.length)} står uten klasse`,
    );
  }


  // Valgene for fag og klasse, i menyen over linja og i høyreklikk (33.10).
  const fagvalg = (
    <>
      {fag.map((f) => {
        const har = valgteElever.filter((e) =>
          e.fagIder.includes(f.id),
        ).length;
        return (
          <Menyvalg key={f.id} onKlikk={() => void fagForValgte(f, true)}>
            <Menylinje
              under={
                har === valgteElever.length
                  ? "Alle står der fra før"
                  : har > 0
                    ? `${har} står der fra før`
                    : undefined
              }
            >
              <span className="inline-flex items-center gap-2">
                <Fagfirkant farge={f.farge} />
                Legg i {f.kode}
              </span>
            </Menylinje>
          </Menyvalg>
        );
      })}
      {fag.some((f) =>
        valgteElever.some((e) => e.fagIder.includes(f.id)),
      ) && <Menyskille />}
      {fag
        .filter((f) => valgteElever.some((e) => e.fagIder.includes(f.id)))
        .map((f) => (
          <Menyvalg
            key={f.id}
            farlig
            onKlikk={() => void fagForValgte(f, false)}
          >
            <Menylinje>Ta ut av {f.kode}</Menylinje>
          </Menyvalg>
        ))}
    </>
  );
  const klassevalg = (
    <>
      {klasser.map((k) => (
        <Menyvalg key={k.id} onKlikk={() => void klasseForValgte(k)}>
          <Menylinje>Flytt til {k.navn}</Menylinje>
        </Menyvalg>
      ))}
      {klasser.length > 0 && <Menyskille />}
      <Menyvalg onKlikk={() => void klasseForValgte(null)}>
        <Menylinje under="Mentormerket følger klassen og faller bort">
          Ingen klasse
        </Menylinje>
      </Menyvalg>
    </>
  );
  const tomrom = useTomromsmeny();
  // Høyreklikk på en rad: én elev, eller alle de valgte (33.10).
  const [radmeny, setRadmeny] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);

  const trengerOppfolging = synlige.filter(
    (e) => tall.get(e.id)?.glipper || forfalte.has(e.id),
  ).length;
  const utenFag = elever.filter((e) => e.fagIder.length === 0).length;

  // Kortet blar gjennom lista slik den står — gruppert og filtrert.
  function apneElev(id: string) {
    const rekke = [
      ...new Set(grupperte.flatMap((g) => g.elever.map((e) => e.id))),
    ];
    ark.apneElev(id, {
      liste: rekke,
      startFag: filterFag && filterFag !== "uten" ? filterFag : undefined,
    });
  }

  if (fane === "klasser") {
    return (
      <Klasser
        skolearId={skolearId}
        klasser={klasser}
        onEndret={last}
        onTilbake={() => setFane("elever")}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col overflow-clip">
      <IVerktoylinja>
        <label className="ml-1 flex h-[30px] w-56 shrink-0 items-center gap-2 rounded-full bg-[color-mix(in_srgb,var(--color-blekk)_5%,transparent)] px-3 text-liten text-blekk-dempet focus-within:bg-ark/80">
          <IkonSok />
          <input
            value={sok}
            onChange={(e) => setSok(e.target.value)}
            placeholder="Søk etter navn"
            className="uten-fokusring min-w-0 flex-1 bg-transparent text-blekk outline-none placeholder:text-blekk-svak"
          />
        </label>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          <button
            aria-label="Mer"
            title="Klasser"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setMeny(meny ? null : { x: r.right - 220, y: r.bottom + 6 });
            }}
            className="grid h-8 w-8 place-items-center rounded-full text-blekk-dempet hover:bg-[var(--glass-valgt)]"
          >
            ⋯
          </button>
          {synlige.length > 0 && (
            <button
              onClick={() => setLaerNavn(true)}
              className="flex h-8 items-center rounded-full px-3 text-liten text-blekk-dempet hover:text-blekk"
            >
              Lær navnene
            </button>
          )}
          <button
            onClick={onLimInn}
            className="flex h-8 items-center rounded-full px-3 text-liten text-blekk-dempet hover:text-blekk"
          >
            Lim inn liste
          </button>
          <span className="relative">
            <button
              data-ny-elev
              onClick={() => setNyApen((a) => !a)}
              className="flex h-8 items-center rounded-vanlig bg-aksent px-3.5 text-liten font-medium text-ark hover:bg-aksent-mork"
            >
              + Ny elev
              <span className="ml-1 text-[11px] opacity-60">N</span>
            </button>
            {nyApen && (
              <NyElev
                skolearId={skolearId}
                klasser={klasser}
                fag={fag}
                arvFag={filterFag && filterFag !== "uten" ? filterFag : null}
                onLukk={() => setNyApen(false)}
                onApne={(id) => {
                  setNyApen(false);
                  ark.apneElev(id);
                }}
                onLaget={async (id, apne) => {
                  setNyeste(id);
                  await last();
                  if (apne) {
                    setNyApen(false);
                    ark.apneElev(id);
                  }
                }}
              />
            )}
          </span>
        </span>
      </IVerktoylinja>

      {laerNavn && (
        <LaerNavn
          elever={synlige.map((e) => ({
            elevId: e.id,
            fornavn: e.fornavn,
            etternavn: e.etternavn,
            klasse: e.klasseNavn,
          }))}
          tittel={
            fag.find((f) => f.id === filterFag)?.kode ??
            (sok.trim() ? `«${sok.trim()}»` : "Alle elever")
          }
          onLukk={() => setLaerNavn(false)}
        />
      )}
      {meny && (
        <Kontekstmeny x={meny.x} y={meny.y} onLukk={() => setMeny(null)}>
          <Menyvalg onKlikk={() => setFane("klasser")}>
            <Menylinje under="Gi nytt navn, opprett eller slett">
              Klasser ({klasser.length})
            </Menylinje>
          </Menyvalg>
        </Kontekstmeny>
      )}

      {elever.length === 0 ? (
        <Tomside
          tegning="elever"
          tittel="Ingen elever ennå"
          tekst="Lim inn en klasseliste fra Visma, Excel eller Teams. Navnene kjennes igjen av seg selv."
          hoved={{ tekst: "Importer klasseliste", onKlikk: onLimInn }}
          sekundar={{ tekst: "Ny elev", onKlikk: () => setNyApen(true) }}
          hint="Navnene ligger bare på denne maskinen. Kjønn og bilde er valgfritt og blir aldri eksportert."
        />
      ) : (
        <>
          {/* Gruppering og filtre blir stående mens lista ruller. */}
          <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 px-2 pt-1">
            <Bryter
              storrelse="liten"
              verdi={gruppering}
              settVerdi={(v) => grupper(v as Gruppering)}
              valg={[
                { id: "klasse", navn: "Klasse" },
                { id: "fag", navn: "Fag" },
                { id: "alfabetisk", navn: "Alfabetisk" },
              ]}
            />
            <span className="mx-1 h-5 w-px bg-linje-medium" />
            <Pille pa={filterFag === ""} mork onKlikk={() => setFilterFag("")}>
              Alle fag
            </Pille>
            {fag.map((f) => (
              <Pille
                key={f.id}
                pa={filterFag === f.id}
                onKlikk={() => setFilterFag(filterFag === f.id ? "" : f.id)}
              >
                <Fagfirkant farge={f.farge} />
                {f.kode}
              </Pille>
            ))}
            {utenFag > 0 && (
              <Pille
                pa={filterFag === "uten"}
                onKlikk={() => setFilterFag(filterFag === "uten" ? "" : "uten")}
              >
                Uten fag <span className="text-blekk-svak">{utenFag}</span>
              </Pille>
            )}
            <Pille
              omriss
              pa={baraMentor}
              onKlikk={() => setBaraMentor((m) => !m)}
            >
              Mentorelever
            </Pille>
            <span className="grow" />
            <span className="text-[calc(12.5px*var(--tekst-skala))] tabular-nums text-blekk-dempet">
              {synlige.length} {synlige.length === 1 ? "elev" : "elever"}
              {trengerOppfolging > 0 && (
                <>
                  {", "}
                  <span className="text-feil">
                    {trengerOppfolging} trenger oppfølging
                  </span>
                </>
              )}
            </span>
          </div>

          <div
            className={`${RUTENETT} mt-4 shrink-0 border-b border-linje-medium px-2.5 pb-2 text-[calc(11.5px*var(--tekst-skala))] text-blekk-dempet`}
          >
            <Avkrysning
              pa={synlige.length > 0 && synlige.every((e) => valgte.has(e.id))}
              delvis={valgte.size > 0 && synlige.some((e) => !valgte.has(e.id))}
              etikett="Velg alle"
              onKlikk={() =>
                setValgte(
                  synlige.every((e) => valgte.has(e.id))
                    ? new Set()
                    : new Set(synlige.map((e) => e.id)),
                )
              }
            />
            <span />
            {(
              [
                ["navn", "Navn", undefined],
                ["klasse", "Klasse", undefined],
                ["fag", "Fag", undefined],
                ["innsats", "Innsats, siste 10", undefined],
                [
                  "fravaer",
                  "Fravær",
                  "Prosent av timene i faget. Grensen er 10 %.",
                ],
              ] as const
            ).map(([k, tekst, tips]) => {
              const pa = sortering.kolonne === k;
              return (
                <button
                  key={k}
                  title={tips ?? `Sorter etter ${tekst.toLowerCase()}`}
                  aria-sort={
                    pa
                      ? sortering.retning === "opp"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  onClick={() => settSortering(nesteSortering(sortering, k))}
                  className={`flex min-w-0 items-center gap-1 text-left hover:text-blekk ${
                    pa ? "font-medium text-blekk" : ""
                  }`}
                >
                  <span className="truncate">{tekst}</span>
                  <span
                    aria-hidden
                    className={`text-[9px] ${pa ? "" : "invisible"}`}
                  >
                    {sortering.retning === "opp" ? "▲" : "▼"}
                  </span>
                </button>
              );
            })}
            <span />
          </div>

          <div
            onContextMenu={tomrom.onContextMenu}
            className="min-h-0 flex-1 overflow-auto pb-6"
          >
            {tomrom.pos && (
              <Kontekstmeny
                x={tomrom.pos.x}
                y={tomrom.pos.y}
                onLukk={tomrom.lukk}
              >
                <Menyvalg tast="N" onKlikk={() => setNyApen(true)}>
                  Ny elev
                </Menyvalg>
                <Menyvalg onKlikk={onLimInn}>Lim inn liste</Menyvalg>
              </Kontekstmeny>
            )}
            <div ref={liste} className="relative">
              {/* Hover glir fra rad til rad (10.3). */}
              <Hovermarkor
                beholder={liste}
                klasse="hovermarkor-rad rounded-[10px]"
              />
              {synlige.length === 0 && (
                <p className="px-2.5 py-6 text-brod text-blekk-svak">
                  Ingen elever passer med filteret.
                </p>
              )}
              {/* ⌘A velger alle som vises. */}
              {grupperte.map((g) => (
                <div key={g.navn ?? "alle"}>
                  {g.navn !== null && (
                    <div className="flex h-[38px] items-baseline gap-2 px-2.5 pt-3 text-[calc(13px*var(--tekst-skala))]">
                      <b className="font-semibold">{g.navn}</b>
                      <span className="text-blekk-svak">
                        {g.elever.length}{" "}
                        {g.elever.length === 1 ? "elev" : "elever"}
                      </span>
                    </div>
                  )}
                  {g.elever.map((e) => (
                    <Elevlinje
                      key={e.id}
                      ny={nyeste === e.id}
                      valgt={valgte.has(e.id)}
                      onVelg={(spenn) => {
                        setValgte((f) =>
                          nyttValg(
                            f,
                            rekkefolge,
                            e.id,
                            sistValgt.current,
                            spenn,
                          ),
                        );
                        sistValgt.current = e.id;
                      }}
                      elev={e}
                      fag={fagEtterId}
                      ruter={tall.get(e.id)?.ruter ?? []}
                      fravaer={tall.get(e.id)?.fravaer ?? null}
                      glipper={tall.get(e.id)?.glipper ?? false}
                      forfalt={forfalte.has(e.id)}
                      onApne={() => apneElev(e.id)}
                      onMeny={(x, y) => setRadmeny({ id: e.id, x, y })}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <Flervalgslinje
        antall={valgte.size}
        hva={["elev", "elever"]}
        onTom={() => setValgte(new Set())}
      >
        <span ref={fagknapp}>
          <Linjeknapp
            apen={valgmeny?.hva === "fag"}
            onKlikk={() =>
              apneValgmeny(
                "fag",
                fag.length +
                  fag.filter((f) =>
                    valgteElever.some((e) => e.fagIder.includes(f.id)),
                  ).length,
              )
            }
          >
            Fag
          </Linjeknapp>
        </span>
        <span ref={klasseknapp}>
          <Linjeknapp
            apen={valgmeny?.hva === "klasse"}
            onKlikk={() => apneValgmeny("klasse", klasser.length + 1)}
          >
            Klasse
          </Linjeknapp>
        </span>
        <Linjeknapp onKlikk={() => void mentorForValgte()}>
          {valgteErMentor ? "Ikke mentorelever" : "Mentorelever"}
        </Linjeknapp>
        <Linjeknapp fare onKlikk={() => void slettValgte()}>
          Slett
        </Linjeknapp>
      </Flervalgslinje>
      {radmeny &&
        (() => {
          const e = elever.find((x) => x.id === radmeny.id);
          if (!e) return null;
          const lukk = () => setRadmeny(null);
          if (valgte.has(e.id) && valgte.size > 1)
            return (
              <Kontekstmeny
                x={radmeny.x}
                y={radmeny.y}
                tittel={flere(valgte.size)}
                onLukk={lukk}
              >
                <Menyvalg undermeny={fagvalg}>Fag</Menyvalg>
                <Menyvalg undermeny={klassevalg}>Klasse</Menyvalg>
                <Menyvalg onKlikk={() => void mentorForValgte()}>
                  {valgteErMentor ? "Ikke mentorelever" : "Mentorelever"}
                </Menyvalg>
                <Menyskille />
                <Menyvalg farlig onKlikk={() => void slettValgte()}>
                  Slett {flere(valgte.size)} …
                </Menyvalg>
              </Kontekstmeny>
            );
          return (
            <Kontekstmeny
              x={radmeny.x}
              y={radmeny.y}
              tittel={`${e.fornavn} ${e.etternavn}`}
              onLukk={lukk}
            >
              <Menyvalg tast="↵" onKlikk={() => apneElev(e.id)}>
                Åpne elevkort
              </Menyvalg>
              <Menyvalg
                hint="⇧-klikk velger et spenn"
                onKlikk={() => {
                  setValgte((f) => {
                    const ny = new Set(f);
                    if (ny.has(e.id)) ny.delete(e.id);
                    else ny.add(e.id);
                    return ny;
                  });
                  sistValgt.current = e.id;
                }}
              >
                {valgte.has(e.id) ? "Fjern fra valget" : "Velg"}
              </Menyvalg>
            </Kontekstmeny>
          );
        })()}
      {valgmeny?.hva === "fag" && (
        <Kontekstmeny
          x={valgmeny.x}
          y={Math.max(8, valgmeny.y)}
          onLukk={() => setValgmeny(null)}
        >
          {fagvalg}
        </Kontekstmeny>
      )}
      {valgmeny?.hva === "klasse" && (
        <Kontekstmeny
          x={valgmeny.x}
          y={Math.max(8, valgmeny.y)}
          onLukk={() => setValgmeny(null)}
        >
          {klassevalg}
        </Kontekstmeny>
      )}
    </div>
  );
}

/** Kolonnene i lista, felles for hode og rader (lerretet «Elever»). */
const RUTENETT =
  "grid grid-cols-[16px_30px_minmax(0,1.6fr)_54px_minmax(0,1.3fr)_150px_64px_72px] items-center gap-x-4";

/** Filtrene over lista: understreket tekst (38.5). */
function Pille({
  pa,
  onKlikk,
  children,
}: {
  pa: boolean;
  /** brukes ikke lenger: alle valgte ser like ut */
  mork?: boolean;
  omriss?: boolean;
  onKlikk: () => void;
  children: React.ReactNode;
}) {
  return (
    <Filterlenke pa={pa} onKlikk={onKlikk}>
      {children}
    </Filterlenke>
  );
}

const RUTENAVN: Record<Rute, string> = {
  g: "grønn",
  y: "gul",
  r: "rød",
  o: "ikke i økta",
  n: "skåret",
  t: "ikke skåret",
};

function Elevlinje({
  ny,
  valgt,
  onVelg,
  elev,
  fag,
  ruter,
  fravaer,
  glipper,
  forfalt,
  onApne,
  onMeny,
}: {
  /** nettopp lagt til: glir inn med et blink */
  ny: boolean;
  valgt: boolean;
  /** spenn: ⇧ holdt inne */
  onVelg: (spenn: boolean) => void;
  elev: ElevRad;
  fag: Map<string, FagIAr>;
  ruter: Rute[];
  fravaer: Fagfravaer | null;
  glipper: boolean;
  forfalt: boolean;
  onApne: () => void;
  /** høyreklikk (33.10) */
  onMeny: (x: number, y: number) => void;
}) {
  const navn = `${elev.fornavn} ${elev.etternavn}`;
  return (
    <div
      role="button"
      tabIndex={0}
      data-hover
      onClick={onApne}
      onKeyDown={(e) => e.key === "Enter" && onApne()}
      onContextMenu={(e) => {
        e.preventDefault();
        onMeny(e.clientX, e.clientY);
      }}
      className={`${RUTENETT} relative z-[1] h-[46px] cursor-default border-b border-linje-svak px-2.5 text-[calc(14px*var(--tekst-skala))] ${
        valgt ? "bg-valgt" : ""
      } ${ny ? "elev-inn" : ""}`}
    >
      <Avkrysning
        pa={valgt}
        etikett={`Velg ${navn}`}
        onKlikk={(e) => onVelg(e.shiftKey)}
      />
      <Elevfoto elevId={elev.id} storrelse={30} navn={navn} />
      <span className="flex min-w-0 items-center gap-2" title={navn}>
        <span className="truncate">
          <span className="font-medium">{elev.fornavn}</span>{" "}
          <span className="text-blekk-dempet">{elev.etternavn}</span>
        </span>
        {elev.mentor && (
          <Statusord tone="aksent" klasse="shrink-0 text-liten">
            mentorelev
          </Statusord>
        )}
      </span>
      <span className="text-[calc(13px*var(--tekst-skala))] tabular-nums text-blekk-dempet">
        {elev.klasseNavn ?? ""}
      </span>
      <span className="flex min-w-0 gap-2.5 overflow-hidden text-[calc(12.5px*var(--tekst-skala))] text-blekk-dempet">
        {elev.fagIder.map((id) => {
          const f = fag.get(id);
          return f ? (
            <span
              key={id}
              className="inline-flex shrink-0 items-center gap-[5px]"
            >
              <Fagfirkant farge={f.farge} />
              {f.kode}
            </span>
          ) : null;
        })}
      </span>
      <span className="flex gap-[2px]">
        {ruter.length === 0 ? (
          <span className="text-blekk-svakest">–</span>
        ) : (
          ruter.map((r, i) => (
            <Skarprikk
              key={i}
              slag={r}
              form="firkant"
              storrelse={11}
              tittel={RUTENAVN[r]}
            />
          ))
        )}
      </span>
      <Fravaersstolpe fravaer={fravaer} />
      <span className="flex justify-end">
        {glipper ? (
          // Et ord, ikke en prikk uten forklaring (kartleggingen, B).
          <Statusord tone="feil" klasse="text-liten">
            glipper
          </Statusord>
        ) : forfalt ? (
          <Statusord tone="varsel" klasse="text-liten">
            følg opp
          </Statusord>
        ) : null}
      </span>
    </div>
  );
}

/**
 * Fraværet i prosent av fagets timer (11.1, 11.7): én verdi, ingen stolpe
 * (kartleggingen, gruppe B). Rød fra 10 %, som i elevpanelet (§40).
 */
function Fravaersstolpe({ fravaer }: { fravaer: Fagfravaer | null }) {
  if (!fravaer || fravaer.andel === null || fravaer.borteMin === 0)
    return <span className="text-blekk-svakest">–</span>;
  const p = fravaer.andel;
  const tillatt = (fravaer.grunnlagMin ?? 0) * GRENSE;
  return (
    <span
      title={`${timer(fravaer.borteMin)} av ${timer(tillatt)} tillatt (10 % av ${timer(fravaer.grunnlagMin ?? 0)}). InSchool er fasit.`}
      className={`text-[calc(13px*var(--tekst-skala))] tabular-nums ${
        p >= GRENSE ? "font-medium text-feil" : "text-blekk-dempet"
      }`}
    >
      {prosent(p)}
    </span>
  );
}

function IkonSok() {
  return (
    <svg
      aria-hidden
      width="13"
      height="13"
      viewBox="0 0 16 16"
      className="shrink-0"
    >
      <circle
        cx="7"
        cy="7"
        r="4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function Klasser({
  skolearId,
  klasser,
  onEndret,
  onTilbake,
}: {
  skolearId: string;
  klasser: Klasse[];
  onEndret: () => void;
  onTilbake: () => void;
}) {
  const [nyttNavn, setNyttNavn] = useState("");

  return (
    <div className="max-w-lg">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-tittel font-medium">Klasser</h2>
        <Knapp variant="stille" onClick={onTilbake}>
          Tilbake til elevene
        </Knapp>
      </div>

      {klasser.length === 0 ? (
        <Tomtilstand tekst="Ingen klasser ennå. De opprettes når du limer inn en liste." />
      ) : (
        <table className="w-full text-brod">
          <tbody>
            {klasser.map((k) => (
              <tr key={k.id} className="border-b border-linje-svak">
                <td className="py-1.5">
                  <input
                    defaultValue={k.navn}
                    onBlur={async (e) => {
                      const navn = e.target.value.trim();
                      if (navn && navn !== k.navn) {
                        await giKlasseNyttNavn(k.id, navn);
                        onEndret();
                      }
                    }}
                    className="rounded-vanlig border border-transparent px-1 py-0.5 hover:border-linje focus:border-aksent focus:outline-none"
                  />
                </td>
                <td className="w-24 py-1.5 text-right tabular-nums text-blekk-dempet">
                  {k.antall} elever
                </td>
                <td className="w-20 py-1.5 text-right">
                  <button
                    onClick={async () => {
                      const svar = await bekreft(
                        k.antall > 0
                          ? `${k.navn} har ${k.antall} elever. De blir stående uten klasse, og ingen elever slettes. Slette klassen?`
                          : `Slette ${k.navn}?`,
                      );
                      if (!svar) return;
                      await slettKlasse(k.id);
                      onEndret();
                    }}
                    className="text-liten text-blekk-svak hover:text-feil"
                  >
                    Slett
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="mt-4 flex items-end gap-2">
        <Felt
          etikett="Ny klasse"
          verdi={nyttNavn}
          settVerdi={setNyttNavn}
          plassholder="1STC"
          bredde="w-40"
          onEnter={async () => {
            if (!nyttNavn.trim()) return;
            await finnEllerOpprettKlasse(skolearId, nyttNavn.trim());
            setNyttNavn("");
            onEndret();
          }}
        />
        <Knapp
          onClick={async () => {
            if (!nyttNavn.trim()) return;
            await finnEllerOpprettKlasse(skolearId, nyttNavn.trim());
            setNyttNavn("");
            onEndret();
          }}
        >
          Opprett
        </Knapp>
      </div>
    </div>
  );
}
