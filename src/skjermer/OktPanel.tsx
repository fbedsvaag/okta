import { useCallback, useEffect, useRef, useState } from "react";
import { Elevfoto } from "../ui/Elevfoto";
import { LaerNavn } from "./LaerNavn";
import { Elevpanel } from "./elevkort/Elevpanel";
import {
  Bryter,
  Fagfirkant,
  Kontekstmeny,
  Menyskille,
  Menyvalg,
  Statusord,
} from "../ui/felles";
import { opprettElevnotat, slettElevnotat } from "../data/elevnotat";
import { leggTilAngring } from "../ui/angre";
import { narTekst, standardModus, type Oktmodus } from "../data/oktplan";
import { kortDag } from "../data/fagside";
import { OktPlanlegging } from "./OktPlanlegging";
import { Tastestripe, Tasthint } from "../ui/Tastestripe";
import { Markdown, Markdownfelt } from "../ui/Notattekst";
import { useArk } from "../ui/Arkstabel";
import { visFraKateteret } from "./KlassekartKart";
import { OktKlassekart } from "./OktKlassekart";
import { iFelt, kartTast, vurderingTast } from "../data/oktkart";
import { hentPerioder, type Periode } from "../data/perioder";
import {
  endreOkt,
  hentForrigeOkt,
  fjernSkaring,
  hentOktElever,
  hentSkaringsskala,
  settSkaring,
  settSkaringsnotat,
  type Okt,
  type OktElev,
} from "../data/okter";
import { taster, type Skalaverdi } from "../skala";
import { fagfarge, skalafarge } from "../ui/farger";
import { hovedtast, harModifikator, tast as visTast } from "../ui/taster";
import { Kladdfelt } from "./Okttekst";
import { Liveplan, Nalinje, Tidsstripe, useMinutt, visesLive } from "./Oktlive";
import { usePlanvisning } from "./Oktplan";
import { visToast } from "../ui/Toast";
import { Skarprikk, slagFraVerdi } from "../ui/Skarprikk";
import { OktVurderingKort } from "./OktVurderingKort";

/**
 * Økta som ark, SPEC §4.4 og DESIGN.md §10 (lerretet «OktArk»).
 *
 * Et ark over skjermen du kom fra, ikke full skjerm. Topp med fag, tittel og
 * «Pågår · n min igjen»; elevlista med skåringen til venstre; fra forrige
 * økt, planen og øktloggen til høyre; tastene i en stripe nederst. Esc
 * lukker og alt er lagret, ⌘↵ = Ferdig. Øktas øvrige felter står bak
 * «Detaljer».
 *
 * Her skårer du. Tastene utledes av skalaen (§5), ikke hardkodet.
 */
export function OktPanel({
  okt,
  skolearId,
  fagOkter,
  startModus,
  onLukk,
  onEndret,
  onApneElev,
  onVisIOkter,
  onForrige,
  onNeste,
}: {
  okt: Okt;
  skolearId: string;
  /** øktene i faget, i rekkefølge — til perioden og blaingen */
  fagOkter: Okt[];
  /** fra I dag: skåring. Ellers etter tidspunktet (11.3). */
  startModus?: Oktmodus;
  onLukk: () => void;
  onEndret: () => void;
  onApneElev: (elevId: string, valg?: { rediger?: boolean }) => void;
  onVisIOkter: () => void;
  /** ⌘← / ⌘→: forrige og neste økt i faget */
  onForrige?: () => void;
  onNeste?: () => void;
}) {
  // Eleven som nettopp fikk en verdi: prikken hans «popper» (DESIGN.md §8).
  const [sistSatt, setSistSatt] = useState<string | null>(null);
  // To moduser i samme ark (11.3): skåring og logg, eller planlegging.
  const [modus, setModus] = useState<Oktmodus>(
    () => startModus ?? standardModus(okt, new Date()),
  );
  const [periode, setPeriode] = useState<Periode | null>(null);
  useEffect(() => {
    if (!okt.periodeId) return setPeriode(null);
    void hentPerioder(okt.skolearFagId).then((p) =>
      setPeriode(p.find((x) => x.id === okt.periodeId) ?? null),
    );
  }, [okt.periodeId, okt.skolearFagId]);
  // Klokka, én gang i minuttet (15.6): «Pågår · n min igjen», stripa og
  // avkrysningen i planen.
  const na = useMinutt();
  const pagar = minIgjen(okt, na);
  const visning = usePlanvisning();

  // ⌘↵ = Ferdig, også fra et felt i arket. ⌘← / ⌘→ blar til forrige og
  // neste økt i faget, men ikke i et felt — der flytter de markøren.
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (e.key === "Enter" && hovedtast(e)) {
        e.preventDefault();
        ferdigRef.current();
        return;
      }
      if (!hovedtast(e) || e.shiftKey || e.altKey) return;
      if ((e.target as HTMLElement).closest?.("input, textarea, select"))
        return;
      if (e.key === "ArrowLeft" && onForrige) {
        e.preventDefault();
        onForrige();
      }
      if (e.key === "ArrowRight" && onNeste) {
        e.preventDefault();
        onNeste();
      }
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  }, [onLukk, onForrige, onNeste]);
  const ark = useArk();
  const ferdigRef = useRef(() => {});
  const [elever, setElever] = useState<OktElev[]>([]);
  const [verdier, setVerdier] = useState<Skalaverdi[]>([]);
  const [markert, setMarkert] = useState(0);
  const [notatFor, setNotatFor] = useState<string | null>(null);
  // Elevkortet i økta (40.1): et panel ved siden av lista, for den markerte.
  const [panel, setPanel] = useState(false);
  // Lær navnene (38.11), over økta.
  const [laerNavn, setLaerNavn] = useState(false);
  // Høyreklikk på en elev (33.4).
  const [meny, setMeny] = useState<{ x: number; y: number; i: number } | null>(
    null,
  );

  /** F: eleven legges i Følg opp, som et notat som skal følges opp. */
  async function folgOpp(i: number) {
    const e = elever[i];
    if (!e) return;
    const id = await opprettElevnotat(e.elevId, skolearId, {
      dato: okt.dato,
      tekst: `Følg opp etter ${okt.fagKode} ${kortDag(okt.dato)}${
        e.notat ? `: ${e.notat}` : ""
      }`,
      skolearFagId: okt.skolearFagId,
      skalFolgesOpp: true,
    });
    const angring = {
      tekst: `${e.fornavn} er lagt i Følg opp`,
      angre: () => slettElevnotat(id),
    };
    leggTilAngring(angring);
    visToast(angring.tekst, { angring });
  }
  const liste = useRef<HTMLDivElement>(null);
  // Kartkortet (27) og raden som blinker når en elev klikkes i det.
  const [kartApen, setKartApen] = useState(false);
  // «Vurdering i denne økta» (30.1). Bare ett av kortene er åpent om gangen.
  const [vurdApen, setVurdApen] = useState(false);
  const [blinkElev, setBlinkElev] = useState<string | null>(null);
  const lukkKart = useCallback(() => setKartApen(false), []);
  const lukkVurd = useCallback(() => setVurdApen(false), []);
  // K og V veksler kortene, men ikke mens du skriver (27.1, 30.1). Esc tar
  // kortene selv.
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      // «G V» og «G K» er sidemenyen (App), ikke kortene.
      if (e.defaultPrevented) return;
      const t = {
        key: e.key,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        skriver: iFelt(e.target),
      };
      if (kartTast(t, kartApen) === "veksle") {
        e.preventDefault();
        setVurdApen(false);
        setKartApen((v) => !v);
      } else if (vurderingTast(t)) {
        e.preventDefault();
        setKartApen(false);
        setVurdApen((v) => !v);
      }
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  }, [kartApen]);
  const markertRad = useRef<HTMLDivElement>(null);

  /**
   * Ruller den markerte raden inn i synsfeltet.
   *
   * `block: "nearest"` gjør at det bare skjer når raden faktisk er utenfor —
   * står den midt på skjermen, rører ingenting seg. Det er forskjellen på en
   * rolig liste og en som hopper ved hvert tastetrykk.
   *
   * Myk rulling med mindre systemet ber om mindre bevegelse. Skåringen kan gå
   * fort, og en animasjon som ikke rekker å bli ferdig før neste tastetrykk
   * skal avbrytes, ikke stables opp.
   */
  useEffect(() => {
    const rad = markertRad.current;
    if (!rad) return;
    const rolig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rad.scrollIntoView({
      block: "nearest",
      behavior: rolig ? "auto" : "smooth",
    });
  }, [markert]);

  useEffect(() => {
    let avbrutt = false;
    (async () => {
      const [e, v] = await Promise.all([
        hentOktElever(okt.id, okt.skolearFagId),
        hentSkaringsskala(okt.skolearFagId),
      ]);
      if (avbrutt) return;
      setElever(e);
      setVerdier(v);
      setMarkert(0);
      liste.current?.focus();
    })();
    return () => {
      avbrutt = true;
    };
  }, [okt.id, okt.skolearFagId]);

  const tastekart = taster(verdier, "skaring");
  /**
   * Plottet har fast rekkefølge (DESIGN.md §9): verdiene stigende, og
   * «ingenting her» (rang 0) til slutt — rød · gul · grønn · ikke i økta.
   * Formen bærer ikke betydningen lenger, så plassen må gjøre det.
   */
  const plott = [...verdier].sort(
    (a, b) =>
      (a.rang === 0 ? 1 : 0) - (b.rang === 0 ? 1 : 0) || a.rang - b.rang,
  );
  /** tast -> skalaverdi, slik at 0–3 slår opp riktig verdi for denne skalaen */
  const fraTast = new Map(
    verdier.map((v) => [tastekart.get(v.id) ?? "", v] as const),
  );

  /** Økta er avholdt så snart minst én elev er skåret (§3.3). */
  const avholdt = elever.some((e) => e.skalaverdiId !== null);
  const nullverdi = verdier.find((v) => v.rang === 0) ?? null;
  const antallSkaret = elever.filter((e) => e.skalaverdiId !== null).length;

  // Alle · Til stede · Borte · Ikke sett over lista (16.1, 19.4). Huskes
  // ikke mellom økter. «Borte» er verdien som ikke teller («ikke i økta»,
  // teller_ikke). «Ikke sett» er til stede, men ikke skåret.
  const [filter, setFilter] = useState<Filter>("alle");
  useEffect(() => {
    setFilter(startfilter ?? "alle");
    startfilter = null;
  }, [okt.id]);
  const borteverdi = verdier.find((v) => v.teller_ikke === 1) ?? null;
  const erBorte = (e: OktElev) =>
    borteverdi !== null && e.skalaverdiId === borteverdi.id;
  const antallBorte = elever.filter(erBorte).length;
  const antallIkkeSett = elever.length - antallSkaret;

  /**
   * Ferdig (19.4): er noen ikke skåret i en avholdt økt, sier en rolig
   * linje fra at de regnes som til stede, med vei tilbake til dem. Ingen
   * dialog som stopper.
   */
  function ferdig() {
    if (antallSkaret > 0 && antallIkkeSett > 0)
      visToast(
        `${antallIkkeSett} ${antallIkkeSett === 1 ? "elev er" : "elever er"} ikke skåret · regnes som til stede`,
        {
          handling: {
            tekst: "Vis",
            onKlikk: () => {
              startfilter = "ikkesett";
              ark.apneOkt(okt.id, "skaring");
            },
          },
        },
      );
    onLukk();
  }
  ferdigRef.current = ferdig;
  /** Indeksene i `elever` som vises med filteret. */
  const synlige = elever
    .map((_, i) => i)
    .filter((i) =>
      filter === "alle"
        ? true
        : filter === "borte"
          ? erBorte(elever[i])
          : filter === "ikkesett"
            ? elever[i].skalaverdiId === null
            : !erBorte(elever[i]),
    );
  const nesteSynlige = (fra: number, retning: 1 | -1) => {
    const pos = synlige.indexOf(fra);
    if (pos < 0) return synlige[0] ?? fra;
    return synlige[Math.max(0, Math.min(synlige.length - 1, pos + retning))];
  };
  // Står markøren på en elev som er filtrert bort, flyttes den til første
  // som vises.
  useEffect(() => {
    if (synlige.length && !synlige.includes(markert)) setMarkert(synlige[0]);
  }, [filter, synlige.join(",")]);

  async function skaar(indeks: number, verdi: Skalaverdi) {
    const elev = elever[indeks];
    if (!elev) return;

    setElever((f) =>
      f.map((e, i) => (i === indeks ? { ...e, skalaverdiId: verdi.id } : e)),
    );
    setSistSatt(elev.elevId);
    // Med elevpanelet åpent blir markøren stående på eleven man ser på
    // (40.3); ellers går den videre som før.
    if (!panel) setMarkert(nesteSynlige(indeks, 1));

    await settSkaring(elev.elevId, okt.id, verdi.id);
    onEndret();
  }

  async function fjern(indeks: number) {
    const elev = elever[indeks];
    if (!elev) return;

    // Ingen bekreftelse her, med vilje. ⌫ ligger midt i skåringsflyten, og
    // et spørsmål per tastetrykk ville ødelagt hele poenget. Handlingen er
    // ett tastetrykk å gjenta, og raden viser med en gang hva som skjedde.
    setElever((f) =>
      f.map((e, i) => (i === indeks ? { ...e, skalaverdiId: null } : e)),
    );
    await fjernSkaring(elev.elevId, okt.id);
    onEndret();
  }

  function tastetrykk(e: React.KeyboardEvent) {
    if (notatFor !== null) return;
    // ⌘-snarveiene (⌘K søk, ⌘[ tilbake) hører til appen, ikke lista.
    if (harModifikator(e)) return;

    if (e.key === "Escape") {
      // Er elevpanelet åpent, lukkes det først (40.1).
      if (panel) setPanel(false);
      else onLukk();
      return;
    }
    if (e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey)) {
      e.preventDefault();
      setMarkert((i) => nesteSynlige(i, 1));
      return;
    }
    if (e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) {
      e.preventDefault();
      setMarkert((i) => nesteSynlige(i, -1));
      return;
    }
    if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      void fjern(markert);
      return;
    }
    // B: bare de som var borte (B igjen: alle). A: alle (16.1).
    if (e.key.toLowerCase() === "b") {
      e.preventDefault();
      setFilter((f) => (f === "borte" ? "alle" : "borte"));
      return;
    }
    if (e.key.toLowerCase() === "a") {
      e.preventDefault();
      setFilter("alle");
      return;
    }
    if (e.key.toLowerCase() === "n") {
      e.preventDefault();
      // Med elevpanelet åpent skrives notatet der (40.3).
      const felt = panel ? document.getElementById("elevpanel-notat") : null;
      if (felt) felt.focus();
      else setNotatFor(elever[markert]?.elevId ?? null);
      return;
    }
    if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      void folgOpp(markert);
      return;
    }
    if (e.key === "Enter" && elever[markert]) {
      e.preventDefault();
      setPanel(true);
      return;
    }

    const verdi = fraTast.get(e.key);
    if (verdi) {
      e.preventDefault();
      void skaar(markert, verdi);
    }
  }

  return (
    <section
      aria-label={`Økt: ${okt.tema || okt.fagNavn}`}
      className="flex h-full min-h-0 flex-col"
    >
      <header className="shrink-0 border-b border-linje-medium px-[26px] pb-[18px] pt-[26px]">
        <div className="flex min-w-0 items-center gap-3">
          <Fagfirkant farge={okt.farge} storrelse={12} />
          <span
            className="shrink-0 text-[calc(15px*var(--tekst-skala))] font-semibold"
            style={{ color: okt.farge ? fagfarge(okt.farge) : undefined }}
          >
            {okt.fagKode}
          </span>
          <h1 className="min-w-0 truncate text-[calc(28px*var(--tekst-skala))] font-light leading-tight tracking-overskrift">
            {okt.tema || okt.fagNavn}
          </h1>
          <span className="flex-1" />
          {pagar !== null ? (
            // Uten pulserende prikk: skåringen animeres aldri (§13).
            <Statusord tone="aksent" sterk>
              {pagar} min igjen
            </Statusord>
          ) : (
            <Statusord tone="dempet">{narTekst(okt, na)}</Statusord>
          )}
          <span className="shrink-0 rounded-full bg-flate px-2 py-0.5 text-etikett text-blekk-dempet">
            esc
          </span>
          <button
            onClick={ferdig}
            className="flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-aksent px-3 text-[calc(13px*var(--tekst-skala))] font-medium text-ark hover:bg-aksent-mork"
          >
            Ferdig{" "}
            <span className="text-[10.5px] opacity-70">{visTast("⌘↵")}</span>
          </button>
        </div>
        <div className="mt-2 flex items-center gap-3 pl-[24px]">
          <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
            <span className="first-letter:uppercase">{langDato(okt.dato)}</span>
            {okt.klokkeslett && (
              <>
                ·
                <span className="tabular-nums">
                  {okt.klokkeslett}–
                  {sluttKlokke(okt.klokkeslett, okt.varighetMin)}
                </span>
              </>
            )}
            {okt.sted && (
              <>
                ·{" "}
                <span>
                  {/^\d/.test(okt.sted) ? `Rom ${okt.sted}` : okt.sted}
                </span>
              </>
            )}
            {periode && (
              <>
                ·
                <span className="inline-flex items-center gap-[5px]">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      background: periode.farge ?? "var(--color-linje-sterk)",
                    }}
                  />
                  {periode.navn}
                </span>
              </>
            )}
            ·{/* Klassekartet på et blikk (27): et kort over økta, K. */}
            <span className="relative">
              <button
                onClick={() => {
                  setVurdApen(false);
                  setKartApen((v) => !v);
                }}
                aria-expanded={kartApen}
                title="Klassekartet (K)"
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-2 py-0.5 ${
                  kartApen
                    ? "bg-flate-svak text-blekk"
                    : "text-blekk-dempet hover:bg-flate-svak hover:text-blekk"
                }`}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  aria-hidden
                >
                  <rect x="1.5" y="3" width="5.5" height="4" rx="1" />
                  <rect x="9" y="3" width="5.5" height="4" rx="1" />
                  <rect x="1.5" y="9.5" width="5.5" height="4" rx="1" />
                  <rect x="9" y="9.5" width="5.5" height="4" rx="1" />
                </svg>
                Klassekart
                <kbd className="rounded px-1 text-[10.5px] text-blekk-svak shadow-[inset_0_0_0_1px_var(--color-linje)]">
                  K
                </kbd>
              </button>
              {kartApen && (
                <OktKlassekart
                  skolearId={skolearId}
                  skolearFagId={okt.skolearFagId}
                  fagKode={okt.fagKode}
                  dato={okt.dato}
                  elever={elever}
                  verdier={verdier}
                  onLukk={lukkKart}
                  onVelgElev={(elevId) => {
                    const i = elever.findIndex((e) => e.elevId === elevId);
                    if (i < 0) return;
                    setFilter("alle");
                    setMarkert(i);
                    setBlinkElev(elevId);
                    window.setTimeout(() => setBlinkElev(null), 1000);
                  }}
                  onApneFull={(kartId) => {
                    visFraKateteret(kartId, okt.dato);
                    ark.gaTil("klassekart", kartId);
                  }}
                  onLagKart={() => ark.gaTil("klassekart", "nytt")}
                />
              )}
            </span>
            <span className="relative">
              <button
                onClick={() => {
                  setKartApen(false);
                  setVurdApen((v) => !v);
                }}
                aria-expanded={vurdApen}
                title="Vurdering i denne økta (V)"
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-2 py-0.5 ${
                  vurdApen
                    ? "bg-flate-svak text-blekk"
                    : "text-blekk-dempet hover:bg-flate-svak hover:text-blekk"
                }`}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  aria-hidden
                >
                  <path d="M4 2.5h6l2.5 2.5v8.5h-8.5z" />
                  <path d="M6 8l1.5 1.5L10.5 6.5" />
                </svg>
                Vurdering
                <kbd className="rounded px-1 text-[10.5px] text-blekk-svak shadow-[inset_0_0_0_1px_var(--color-linje)]">
                  V
                </kbd>
              </button>
              {vurdApen && (
                <OktVurderingKort
                  okt={okt}
                  skolearId={skolearId}
                  onLukk={lukkVurd}
                  onEndret={onEndret}
                />
              )}
            </span>
          </p>
          <Bryter
            storrelse="liten"
            verdi={modus}
            settVerdi={(v) => setModus(v as Oktmodus)}
            valg={[
              { id: "skaring", navn: "Skåring og logg" },
              { id: "plan", navn: "Planlegging" },
            ]}
          />
        </div>
      </header>

      {modus === "plan" ? (
        <OktPlanlegging
          okt={okt}
          skolearId={skolearId}
          fagOkter={fagOkter}
          periode={periode}
          onEndret={onEndret}
          onLukk={onLukk}
          onVisIOkter={onVisIOkter}
          onApneVurdering={() => {
            setKartApen(false);
            setVurdApen(true);
          }}
        />
      ) : (
        <>
          {/* Den dagen økta er: stripa under arkhodet (30.4), eller med
              Øktplan: Enkel én linje om hva som skjer nå (15.10). */}
          {visesLive(okt, na) &&
            (visning === "enkel" ? (
              <Nalinje okt={okt} na={na} />
            ) : (
              <Tidsstripe okt={okt} na={na} />
            ))}
          <div className="flex min-h-0 flex-1">
            <div
              ref={liste}
              tabIndex={0}
              onKeyDown={tastetrykk}
              aria-label="Elevliste: skår med talltastene"
              className="uten-fokusring min-w-0 flex-1 overflow-auto px-[22px] pt-3 outline-none"
            >
              {/*
                «Elever · 9 av 16 skåret · 1 borte» og filteret til høyre
                (30.3). Fremdrift, ikke statistikk (DESIGN.md §12).
              */}
              <div className="mx-2 mb-2 mt-1 flex items-center gap-2.5 text-[calc(12.5px*var(--tekst-skala))] text-blekk-dempet">
                <span className="text-[calc(13px*var(--tekst-skala))] font-semibold text-blekk">
                  Elever
                </span>
                {elever.length > 0 && (
                  <span className="tabular-nums">
                    {antallSkaret - antallBorte} av{" "}
                    {elever.length - antallBorte} skåret · {antallBorte} borte
                  </span>
                )}
                <span className="flex-1" />
                {elever.length > 0 && (
                  <button
                    onClick={() => setLaerNavn(true)}
                    className="text-[calc(13px*var(--tekst-skala))] text-blekk-dempet hover:text-blekk"
                  >
                    Lær navnene
                  </button>
                )}
                {/* Alle · Til stede · Borte (16.1), tastene A og B. */}
                {borteverdi && elever.length > 0 && (
                  <Bryter
                    storrelse="liten"
                    verdi={filter}
                    settVerdi={(v) => {
                      setFilter(v as typeof filter);
                      liste.current?.focus();
                    }}
                    valg={[
                      { id: "alle", navn: "Alle" },
                      { id: "tilstede", navn: "Til stede" },
                      { id: "borte", navn: "Borte" },
                      // Bare når økta er i gang: før det er alle «ikke sett».
                      ...(antallSkaret > 0
                        ? [{ id: "ikkesett", navn: "Ikke sett" }]
                        : []),
                    ]}
                  />
                )}
              </div>

              {filter === "borte" && (
                <div className="mt-2 flex items-center gap-2.5 rounded-[10px] bg-flate-svak px-3 py-2 text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
                  <span>
                    {antallBorte === 0
                      ? "Ingen var borte i økta."
                      : `${antallBorte} ${antallBorte === 1 ? "elev" : "elever"} var ikke i økta ${langDato(okt.dato)}${
                          okt.klokkeslett
                            ? `, ${okt.klokkeslett}–${sluttKlokke(okt.klokkeslett, okt.varighetMin)}`
                            : ""
                        }.`}
                  </span>
                  {antallBorte > 0 && (
                    <button
                      onClick={() => {
                        void navigator.clipboard.writeText(
                          elever
                            .filter(erBorte)
                            .map((e) => `${e.fornavn} ${e.etternavn}`)
                            .join("\n"),
                        );
                        liste.current?.focus();
                      }}
                      className="ml-auto h-[26px] shrink-0 rounded-full border border-linje bg-ark px-3 text-[calc(12.5px*var(--tekst-skala))] text-blekk hover:bg-flate"
                    >
                      Kopier navnene
                    </button>
                  )}
                </div>
              )}

              {elever.length === 0 && (
                <p className="px-5 py-6 text-center text-brod text-blekk-dempet">
                  Ingen elever er koblet til {okt.fagKode} ennå. Legg dem inn
                  under Elever, så dukker de opp her, også i økter som allerede
                  er skåret.
                </p>
              )}

              <div className="relative">
                {/*
              Markøren er én flate som glir til neste elev (DESIGN.md §8),
              ikke en bakgrunn som hopper. Skåringen venter aldri på den.
            */}
                {elever.length > 0 && (
                  <div
                    aria-hidden
                    className="markor-flate pointer-events-none absolute inset-x-0 top-0 z-0 h-[44px] rounded-vanlig"
                    style={{
                      transform: `translateY(${Math.max(0, synlige.indexOf(markert)) * RAD}px)`,
                    }}
                  />
                )}
                {synlige
                  .map((i) => elever[i])
                  .map((elev, k) => {
                    const i = synlige[k];
                    return (
                      <ElevRad
                        key={elev.elevId}
                        elev={elev}
                        verdier={plott}
                        tastekart={tastekart}
                        markert={i === markert}
                        radRef={i === markert ? markertRad : undefined}
                        avholdt={avholdt}
                        nullverdi={nullverdi}
                        pop={sistSatt === elev.elevId}
                        blink={blinkElev === elev.elevId}
                        onKlikk={() => {
                          setMarkert(i);
                          liste.current?.focus();
                        }}
                        onVelg={(v) => skaar(i, v)}
                        onNotat={() => setNotatFor(elev.elevId)}
                        skriverNotat={notatFor === elev.elevId}
                        onNotatFerdig={async (tekst) => {
                          if (tekst !== null) {
                            await settSkaringsnotat(elev.elevId, okt.id, tekst);
                            setElever((f) =>
                              f.map((e) =>
                                e.elevId === elev.elevId
                                  ? { ...e, notat: tekst.trim() || null }
                                  : e,
                              ),
                            );
                          }
                          setNotatFor(null);
                          liste.current?.focus();
                        }}
                        onApneElev={() => {
                          setMarkert(i);
                          setPanel(true);
                          liste.current?.focus();
                        }}
                        onMeny={(ev) => {
                          ev.preventDefault();
                          setMarkert(i);
                          setMeny({ x: ev.clientX, y: ev.clientY, i });
                        }}
                      />
                    );
                  })}
              </div>
              <div className="h-4" />
            </div>

            {/*
              Høyre kolonne (30.4, 30.6): planen med tida igjen, og
              øktloggen i notat-editoren. Kladden og forrige økts logg står
              under når det står noe i dem.
            */}
            {panel && elever[markert] && (
              <Elevpanel
                elevId={elever[markert].elevId}
                skolearId={skolearId}
                fagKode={okt.fagKode}
                skolearFagId={okt.skolearFagId}
                oktDato={okt.dato}
                denne={{
                  valg: [
                    ...plott.filter((v) => v.rang > 0),
                    ...(nullverdi ? [nullverdi] : []),
                  ].map((v) => ({
                    id: v.id,
                    navn: v.teller_ikke === 1 ? "Ikke i økta" : v.kode,
                    farge: skalafarge(v.farge) || "var(--color-borte)",
                    tast: tastekart.get(v.id),
                  })),
                  valgt: elever[markert].skalaverdiId,
                  onVelg: (id) => {
                    const v = verdier.find((x) => x.id === id);
                    if (v) void skaar(markert, v);
                  },
                  notat: elever[markert].notat ?? "",
                  onNotat: async (tekst) => {
                    const e = elever[markert];
                    await settSkaringsnotat(e.elevId, okt.id, tekst);
                    setElever((f) =>
                      f.map((x) =>
                        x.elevId === e.elevId
                          ? { ...x, notat: tekst.trim() || null }
                          : x,
                      ),
                    );
                  },
                  onFerdig: () => liste.current?.focus(),
                }}
                nr={synlige.indexOf(markert) + 1}
                av={synlige.length}
                onForrige={() => setMarkert((i) => nesteSynlige(i, -1))}
                onNeste={() => setMarkert((i) => nesteSynlige(i, 1))}
                onLukk={() => {
                  setPanel(false);
                  liste.current?.focus();
                }}
                onHeleKortet={() => onApneElev(elever[markert].elevId)}
                onRediger={() =>
                  onApneElev(elever[markert].elevId, { rediger: true })
                }
              />
            )}
            <aside
              className={`flex w-[330px] shrink-0 flex-col gap-[22px] overflow-auto border-l border-linje-medium px-[22px] py-4 ${
                panel && elever[markert] ? "hidden" : ""
              }`}
            >
              <Liveplan
                okt={okt}
                na={na}
                onLagre={async (plan) => {
                  await endreOkt(okt.id, { plan });
                  onEndret();
                }}
                onApnePlan={() => setModus("plan")}
              />
              <div className="flex min-h-[180px] flex-col">
                <p className="mb-2 text-etikett font-semibold text-blekk">
                  Øktlogg
                </p>
                <div className="text-[calc(14px*var(--tekst-skala))] leading-[1.6]">
                  <Markdownfelt
                    key={`logg-${okt.id}`}
                    verdi={okt.logg}
                    minRader={5}
                    plassholder="Hvordan gikk det?"
                    onLagre={async (v) => {
                      await endreOkt(okt.id, { logg: v });
                      onEndret();
                    }}
                  />
                </div>
                <p className="mt-1 text-[calc(12px*var(--tekst-skala))] leading-snug text-blekk-svak">
                  # overskrift · - punkt · [] blir gjøremål på I dag · / meny
                </p>
              </div>
              {/* Kladden står foran deg i økta når du har skrevet noe (16.7). */}
              {okt.kladd?.trim() && (
                <div>
                  <p className="mb-2 text-etikett font-semibold text-blekk">
                    Kladd
                  </p>
                  <Kladdfelt
                    kompakt
                    verdi={okt.kladd}
                    onLagre={async (v) => {
                      await endreOkt(okt.id, { kladd: v });
                      onEndret();
                    }}
                  />
                </div>
              )}
              <Forrigenotat okt={okt} />
            </aside>
          </div>

          <Tastestripe
            id="skaring"
            klasse="shrink-0 justify-start gap-4 px-[22px]"
          >
            <Tasthint
              taster={plott
                .filter((v) => v.rang > 0)
                .map((v) => tastekart.get(v.id) ?? "")}
            >
              {plott
                .filter((v) => v.rang > 0)
                .map((v) => v.kode.toLowerCase())
                .join(" · ")}
            </Tasthint>
            {nullverdi && (
              <Tasthint taster={[tastekart.get(nullverdi.id) ?? ""]}>
                {nullverdi.teller_ikke === 1
                  ? "borte"
                  : nullverdi.kode.toLowerCase()}
              </Tasthint>
            )}
            <Tasthint taster={["N"]}>notat</Tasthint>
            <Tasthint taster={["F"]}>følg opp</Tasthint>
            <Tasthint taster={["K"]}>klassekart</Tasthint>
            <Tasthint taster={["V"]}>vurdering</Tasthint>
            {borteverdi && (
              <Tasthint taster={["B", "A"]}>borte / alle</Tasthint>
            )}
            <Tasthint taster={["⌫"]}>fjern</Tasthint>
            <span className="ml-auto">
              <Tasthint taster={["esc"]}>lukk, alt er lagret</Tasthint>
            </span>
          </Tastestripe>
        </>
      )}
      {meny && elever[meny.i] && (
        <Kontekstmeny
          x={meny.x}
          y={meny.y}
          tittel={`${elever[meny.i].fornavn} ${elever[meny.i].etternavn}`}
          onLukk={() => {
            setMeny(null);
            liste.current?.focus();
          }}
        >
          {/* Samme valg og taster som i lista: 1 2 3, 4 for ikke i økta. */}
          {[
            ...plott.filter((v) => v.rang > 0),
            ...(nullverdi ? [nullverdi] : []),
          ].map((v) => (
            <Menyvalg
              key={v.id}
              farge={skalafarge(v.farge)}
              tast={tastekart.get(v.id)}
              onKlikk={() => void skaar(meny.i, v)}
            >
              {v.teller_ikke === 1 ? "Ikke i økta" : v.kode}
            </Menyvalg>
          ))}
          <Menyskille />
          <Menyvalg tast="N" onKlikk={() => setNotatFor(elever[meny.i].elevId)}>
            Notat …
          </Menyvalg>
          <Menyvalg
            tast="↵"
            onKlikk={() => {
              setMarkert(meny.i);
              setPanel(true);
            }}
          >
            Åpne elevkort
          </Menyvalg>
          <Menyvalg tast="F" onKlikk={() => void folgOpp(meny.i)}>
            Legg i Følg opp
          </Menyvalg>
        </Kontekstmeny>
      )}
      {laerNavn && (
        <LaerNavn
          elever={elever}
          tittel={[
            okt.fagKode,
            ...new Set(elever.map((e) => e.klasse).filter(Boolean)),
          ].join(", ")}
          onLukk={() => {
            setLaerNavn(false);
            liste.current?.focus();
          }}
        />
      )}
    </section>
  );
}

/** Radhøyden i skåringslista (38.8: 44 px med 32 px bilde). */
const RAD = 44;

type Filter = "alle" | "tilstede" | "borte" | "ikkesett";

/** Filteret økta skal åpne med, satt av «Vis» i Ferdig-linja (19.4). */
let startfilter: Filter | null = null;

function sluttKlokke(kl: string, min: number): string {
  const [t, m] = kl.split(":").map(Number);
  const tot = t * 60 + m + min;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(tot / 60) % 24)}:${p(tot % 60)}`;
}

function ElevRad({
  elev,
  verdier,
  tastekart,
  markert,
  radRef,
  avholdt,
  nullverdi,
  pop,
  blink,
  onKlikk,
  onVelg,
  onNotat,
  skriverNotat,
  onNotatFerdig,
  onApneElev,
  onMeny,
}: {
  elev: OktElev;
  verdier: Skalaverdi[];
  tastekart: Map<string, string>;
  markert: boolean;
  /** settes bare på den markerte raden, så autoscrollen vet hvor den er */
  radRef?: React.RefObject<HTMLDivElement | null>;
  avholdt: boolean;
  nullverdi: Skalaverdi | null;
  /** verdien ble nettopp satt: prikken «popper» */
  pop: boolean;
  /** klikket i kartkortet (27.5): blinker kort */
  blink?: boolean;
  onKlikk: () => void;
  onVelg: (v: Skalaverdi) => void;
  onNotat: () => void;
  /** notatfeltet er åpent i denne raden (N) */
  skriverNotat: boolean;
  /** null = avbrutt */
  onNotatFerdig: (tekst: string | null) => void;
  onApneElev: () => void;
  /** høyreklikk (33.4) */
  onMeny: (e: React.MouseEvent) => void;
}) {
  // Er økta avholdt, har alle en verdi. De du ikke har trykket på er 0 (§3.3).
  const visesSom =
    elev.skalaverdiId ?? (avholdt ? (nullverdi?.id ?? null) : null);
  const eksplisitt = elev.skalaverdiId !== null;
  // Borte (16.8, variant B): den fjerde prikken blir mørk med kryss og
  // ring, trafikklyset dempes, og navn og bilde blekes. Raden står der den
  // står, uten merkelapp.
  const borte =
    eksplisitt &&
    verdier.find((v) => v.id === elev.skalaverdiId)?.teller_ikke === 1;

  return (
    <div
      ref={radRef}
      onClick={onKlikk}
      onContextMenu={onMeny}
      // 44 px rader med 32 px bilde (38.8, tegningen UnslopOktkort). Høyden
      // er låst, så heller ikke notatfeltet i raden kan gjøre den høyere.
      className={`group relative z-[1] grid h-[44px] cursor-default grid-cols-[16px_32px_minmax(0,1fr)_48px] items-center gap-x-3 rounded-vanlig px-2 text-[calc(14px*var(--tekst-skala))] hover:bg-flate-svak ${
        blink ? "bytteblink" : ""
      }`}
    >
      {/*
        Trafikklyset først (11.4), så blikket ikke må hoppe fra navnet og
        ut til høyre kant. Bare det som er valgt, med sin form (38.8); ikke
        skåret er en tom ring.
      */}
      <span className={pop ? "pop" : ""}>
        <Skarprikk
          slag={
            eksplisitt
              ? slagFraVerdi(
                  verdier.find((v) => v.id === elev.skalaverdiId) ?? null,
                )
              : "t"
          }
          storrelse={12}
        />
      </span>
      {/*
        Med musa: alle valgene kommer fram til høyre i raden, så man kan
        skåre uten tastaturet. Fast rekkefølge: rød · gul · grønn · ikke i
        økta.
      */}
      <div className="absolute right-14 top-1/2 z-[2] hidden -translate-y-1/2 gap-1 rounded-vanlig bg-ark px-1 shadow-[0_0_0_1px_var(--color-linje)] group-hover:flex">
        {verdier.map((v) => (
          <Merke
            key={v.id}
            verdi={v}
            valgt={visesSom === v.id}
            eksplisitt={eksplisitt}
            borte={borte}
            pop={pop && visesSom === v.id}
            tast={tastekart.get(v.id)}
            onVelg={(e) => {
              e.stopPropagation();
              onVelg(v);
            }}
          />
        ))}
      </div>
      <span
        className="inline-flex"
        style={borte ? { opacity: 0.4, filter: "grayscale(1)" } : undefined}
      >
        <Elevfoto
          elevId={elev.elevId}
          storrelse={32}
          navn={`${elev.fornavn} ${elev.etternavn}`}
          initialer
        />
      </span>
      {/*
        Navnet, og notatet fra økta i kursiv rett etter (30.3). N åpner
        feltet i raden. Står markøren på en elev uten notat, vises forrige
        notat i grått: det man skrev sist er ofte det man trenger å huske nå.
      */}
      <span className="flex min-w-0 items-center gap-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onApneElev();
          }}
          title={`${elev.fornavn} ${elev.etternavn}: åpne eleven`}
          className={`max-w-[60%] shrink-0 truncate text-left hover:text-aksent ${
            borte
              ? "text-blekk-svak"
              : eksplisitt || markert
                ? "font-medium"
                : "text-blekk-dempet"
          }`}
        >
          {elev.fornavn} {elev.etternavn}
        </button>
        {skriverNotat ? (
          <Notatfelt start={elev.notat ?? ""} onFerdig={onNotatFerdig} />
        ) : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onNotat();
            }}
            title={
              elev.notat ??
              (elev.forrigeNotat
                ? `Forrige økt: ${elev.forrigeNotat}`
                : "Legg til notat (N)")
            }
            className="min-w-0 flex-1 truncate text-left text-[calc(12px*var(--tekst-skala))] italic"
          >
            {elev.notat ? (
              <span className="text-blekk-dempet">{elev.notat}</span>
            ) : markert && elev.forrigeNotat ? (
              <span className="text-blekk-svakest">{elev.forrigeNotat}</span>
            ) : (
              <span className="not-italic text-blekk-svakest opacity-0 group-hover:opacity-100">
                + notat
              </span>
            )}
          </button>
        )}
      </span>

      <span className="truncate text-right text-[calc(11.5px*var(--tekst-skala))] text-blekk-svak">
        {elev.klasse ?? ""}
      </span>
    </div>
  );
}

/**
 * Helfylt sirkel i verdiens farge (DESIGN.md §9). Valgt verdi står i full
 * styrke, de andre er nesten usynlige. En verdi som nettopp ble satt,
 * «popper» kort (§8). En verdi som bare er fylt ut ved visning — eleven
 * er ikke trykket på — tegnes som ikke skåret: ingenting valgt.
 */
function Merke({
  verdi,
  valgt,
  eksplisitt,
  borte,
  pop,
  tast,
  onVelg,
}: {
  verdi: Skalaverdi;
  valgt: boolean;
  eksplisitt: boolean;
  /** eleven er satt som borte: de andre prikkene dempes mer */
  borte: boolean;
  pop: boolean;
  tast?: string;
  onVelg: (e: React.MouseEvent) => void;
}) {
  const farge = skalafarge(verdi.farge);
  const pa = valgt && eksplisitt;
  // Borte: mørk prikk med hvitt kryss og en ring, så den ikke kan
  // forveksles med «ikke skåret ennå» (fire lyse prikker).
  if (pa && verdi.teller_ikke === 1)
    return (
      <button
        onClick={onVelg}
        title={`${tast ? `${tast}: ` : ""}${verdi.kode}${verdi.etikett ? `: ${verdi.etikett}` : ""}`}
        className="grid h-6 w-7 place-items-center rounded-md"
      >
        <span
          className={`rounded-full shadow-[0_0_0_2px_var(--color-ark),0_0_0_3.5px_var(--color-borte)] ${
            pop ? "pop" : ""
          }`}
        >
          <Skarprikk slag="o" storrelse={13} />
        </span>
      </button>
    );

  return (
    <button
      onClick={onVelg}
      title={`${tast ? `${tast}: ` : ""}${verdi.kode}${verdi.etikett ? `: ${verdi.etikett}` : ""}`}
      className={`grid h-6 w-7 place-items-center rounded-md ${
        pa
          ? ""
          : borte
            ? "opacity-15 hover:bg-bord hover:opacity-70"
            : "opacity-20 hover:bg-bord hover:opacity-70"
      }`}
    >
      <span className={pa && pop ? "pop" : ""}>
        <Skarprikk
          slag={slagFraVerdi(verdi)}
          farge={
            verdi.farge && !["gronn", "gul", "rod"].includes(verdi.farge)
              ? farge
              : undefined
          }
          storrelse={pa ? 15 : 13}
        />
      </span>
    </button>
  );
}

/**
 * Det du skrev i loggen forrige gang i faget, nederst i høyre kolonne — så
 * beskjeden fra sist står der du er når timen begynner.
 */
function Forrigenotat({ okt }: { okt: Okt }) {
  const [forrige, setForrige] = useState<Awaited<
    ReturnType<typeof hentForrigeOkt>
  > | null>(null);
  const ark = useArk();
  useEffect(() => {
    void hentForrigeOkt(okt).then(setForrige);
  }, [okt.id, okt.dato, okt.klokkeslett]);

  // Står det ingenting, tar den ingen plass (30.4).
  if (!forrige?.logg?.trim()) return null;

  return (
    <div>
      <button
        onClick={() => ark.apneOkt(forrige.id)}
        className="mb-1.5 block text-left text-etikett font-semibold text-blekk hover:underline"
      >
        Fra forrige økt
        <span className="font-normal text-blekk-svak">
          {" "}
          · {kortDag(forrige.dato)}
        </span>
      </button>
      <div className="text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
        <Markdown tekst={forrige.logg} />
      </div>
    </div>
  );
}

/**
 * Notatfeltet i raden. Én linje, samme høyde som raden: Enter lagrer, Esc
 * angrer. Tom tekst fjerner notatet.
 */
function Notatfelt({
  start,
  onFerdig,
}: {
  start: string;
  onFerdig: (tekst: string | null) => void;
}) {
  const [tekst, setTekst] = useState(start);
  // Esc og Enter flytter fokus tilbake til lista, og da mister feltet
  // fokus. Uten vakta ville blur-en lagre teksten man nettopp angret.
  const ferdig = useRef(false);
  const avslutt = (t: string | null) => {
    if (ferdig.current) return;
    ferdig.current = true;
    onFerdig(t);
  };
  return (
    <input
      autoFocus
      value={tekst}
      placeholder="Notat: Enter lagrer, Esc angrer"
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => setTekst(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") avslutt(null);
        if (e.key === "Enter") avslutt(tekst);
      }}
      onBlur={() => avslutt(tekst)}
      className="h-5 min-w-0 flex-1 rounded-vanlig border border-aksent bg-ark px-1.5 text-liten outline-none placeholder:text-blekk-svak"
    />
  );
}

export function langDato(dato: string): string {
  return new Date(`${dato}T00:00:00`).toLocaleDateString("nb-NO", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** Minutter igjen av økta, når den pågår nå; ellers null. */
function minIgjen(okt: Okt, na: Date): number | null {
  if (!okt.klokkeslett) return null;
  const idag = `${na.getFullYear()}-${String(na.getMonth() + 1).padStart(2, "0")}-${String(na.getDate()).padStart(2, "0")}`;
  if (okt.dato !== idag) return null;
  const [t, m] = okt.klokkeslett.split(":").map(Number);
  const start = t * 60 + m;
  const naMin = na.getHours() * 60 + na.getMinutes();
  const slutt = start + okt.varighetMin;
  return naMin >= start && naMin < slutt ? slutt - naMin : null;
}
