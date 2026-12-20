import { Delinnsats } from "./elevkort/Delinnsats";
import { Plassholder, visesElevbilder } from "../ui/Elevfoto";
import { ElevSamarbeid } from "./ElevSamarbeid";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useArk } from "../ui/Arkstabel";
import { Elevbilde } from "../ui/Elevbilde";
import {
  hentElevbilde,
  settElevbilde,
  slettElevbilde,
} from "../data/elevbilde";
import { elevfilFor } from "../data/arkiv";
import { hentSkolear, type Skolear } from "../data/skolear";
import { Utkastmerke, Vurderingsikon } from "../ui/Vurderingsikon";
import { Karakterlinje } from "./elevkort/Karakterlinje";
import { lyttElever, lyttKlassekart, lyttVurderinger } from "../data/endringer";
import {
  hentElevIKart,
  leggTilRegel,
  slettRegel,
  type ElevIKart,
} from "../data/klassekart";
import { confirm as bekreft } from "@tauri-apps/plugin-dialog";
import {
  hentElevAr,
  hentElevFag,
  hentElevGrunnlag,
  hentElevVurderinger,
  hentHeatmap,
  type ElevAr,
  type ElevGrunnlag,
  type ElevVurdering,
  type FagRad,
  type HeatmapRute,
} from "../data/elevportal";
import {
  endreElev,
  finnEllerOpprettKlasse,
  frakobleFag,
  frakobletekst,
  hentElevvalg,
  hentKlasser,
  koblePaFag,
  settKjonn,
  settKlasse,
  settMentor,
  slettElevHelt,
  tellForElev,
  tellSkaringerIFag,
  type Klasse,
} from "../data/elever";
import { hentFagIAr, type FagIAr } from "../data/fag";
import {
  Bryter,
  Fagfirkant,
  Fagmerke,
  Kontekstmeny,
  Menylinje,
  Menyskille,
  Menyvalg,
  Ikon,
  Ikonknapp,
  Statusord,
} from "../ui/felles";
import { hentElevnotater, settLukket, type Elevnotat } from "../data/elevnotat";
import {
  fravaer,
  hentFravaersgrunnlag,
  hentOktrader,
  type Fagfravaer,
} from "../data/oktrader";
import { fravaerstekst } from "../data/elevpanel";
import { lytt } from "../data/endringer";
import { skalafarge } from "../ui/farger";
import {
  SKARNAVN,
  Skarprikk,
  slagFraVerdi,
  type Skarslag,
} from "../ui/Skarprikk";
import { hovedtast, harModifikator, tast as visTast } from "../ui/taster";
import { useSisteSvar } from "../ui/sisteSvar";
import { Klassevelger, Navnefelt } from "./elevkort/Redigering";
import { Motelogg } from "./elevkort/Notater";
import { Stille } from "./elevkort/deler";
import { Velger } from "../ui/Velger";
import { Elevsok } from "./Elevsok";
import { hentMal, settNadd, type Samtalemal } from "../data/samtalerunde";
import { hentForan, settForan } from "../data/klassekart";
import { slaSammenElever } from "../data/slasammen";
import { leggTilAngring, sisteAngring } from "../ui/angre";
import { visToast } from "../ui/Toast";

/**
 * Elevkortet, SPEC §4.5 og DESIGN.md §10 (lerretet «ElevArk»).
 *
 * Ett spørsmål: hvordan har det gått med denne eleven i år? Øverst hvem
 * eleven er — bilde, navn, år, klasse og fag. Så innsatsen gjennom året,
 * én linje per fag. Til venstre vurderingene og notatene, til høyre det som
 * er åpent for eleven og fraværet. Navn, klasse, fag og mentor endres i
 * «Rediger» (⌘E); resten av handlingene står bak «⋯».
 */
/**
 * Nederst på elevkortet og i elevpanelet (40.10): det som før var to
 * forklaringer, i én linje.
 */
export const FORKLARING =
  "Arbeidsmateriale for deg. Kjønn og bilde vises bare her, og helse og hjemmeforhold hører ikke hjemme her.";

export function ElevPanel({
  elevId,
  aktivtSkolearId,
  onLukk,
  onApneOkt,
  bla,
  startFag = "",
  startRediger = false,
}: {
  /** åpnes rett i Rediger (⌘E), fra elevpanelet i økta (40.4) */
  startRediger?: boolean;
  elevId: string;
  aktivtSkolearId: string;
  /**
   * Faget man kom fra. Har du filtrert på SAM3045 i Elever, eller åpnet
   * eleven fra fagkortet, gjelder «Ta ut av» det faget.
   */
  startFag?: string;
  onLukk: () => void;
  onApneOkt: (oktId: string) => void;
  /**
   * Bla mellom elevene i samme fag. Utelates der det ikke gir mening — i
   * Elever-tabellen er lista allerede synlig ved siden av.
   */
  bla?: {
    nr: number;
    av: number;
    retning: "opp" | "ned" | null;
    forrige: () => void;
    neste: () => void;
  };
}) {
  const ark = useArk();
  const [bilde, setBilde] = useState<string | null>(null);
  // Bildet tømmes med en gang man blar, og et tregt svar for forrige elev
  // får ikke skrive over (#5): et ansikt skal aldri stå ved feil navn.
  const bildevakt = useSisteSvar();
  useEffect(() => {
    setBilde(null);
    const gjeldende = bildevakt();
    void hentElevbilde(elevId).then((b) => {
      if (gjeldende()) setBilde(b);
    });
  }, [elevId]);
  const [elev, setElev] = useState<ElevGrunnlag | null>(null);
  // «Del med eleven» ved Innsats (43.4): faget som deles.
  const [delFag, setDelFag] = useState<{ id: string; kode: string } | null>(
    null,
  );
  const [ar, setAr] = useState<ElevAr[]>([]);
  const [skolearene, setSkolearene] = useState<Skolear[]>([]);
  // I år | Alle år (§4.5): inneværende år når kortet åpnes.
  const [alleAr, setAlleAr] = useState(false);
  // Oversikt eller Samarbeid (§26). Samarbeid er bare for læreren.
  const [fane, setFane] = useState<"oversikt" | "samarbeid">("oversikt");
  const [data, setData] = useState<
    {
      skolearId: string;
      fagRader: FagRad[];
      tommeFag: {
        skolearFagId: string;
        fagKode: string;
        farge: string | null;
      }[];
      vurderinger: ElevVurdering[];
    }[]
  >([]);
  const [klasser, setKlasser] = useState<Klasse[]>([]);
  // Alle fagene i året, ikke bare elevens — man må kunne koble til et nytt.
  const [arsFag, setArsFag] = useState<FagIAr[]>([]);
  const [apne, setApne] = useState<Elevnotat[]>([]);
  const [rediger, setRediger] = useState(startRediger);
  const [meny, setMeny] = useState<{ x: number; y: number } | null>(null);
  const [nyttNotat, setNyttNotat] = useState(0);
  // M: det nye notatet er et oppfølgingspunkt (35.6).
  const [medOppfolging, setMedOppfolging] = useState(false);
  // Mål fra mentorsamtalene som ikke er nådd (35.5), og «sitter foran» (35.4).
  const [mal, setMal] = useState<Samtalemal[]>([]);
  const [foran, setForan] = useState(false);
  useEffect(() => {
    const les = () => {
      void hentMal(elevId).then((m) => setMal(m.filter((x) => !x.nadd)));
      void hentForan(elevId).then(setForan);
    };
    les();
    const a = lyttElever(les);
    const b = lyttKlassekart(les);
    return () => {
      a();
      b();
    };
  }, [elevId]);
  const [melding, setMelding] = useState<string | null>(null);
  // «Slå sammen med…» (§7.1): søket etter den andre eleven står åpent.
  const [slarSammen, setSlarSammen] = useState(false);
  const bildefelt = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let avbrutt = false;
    (async () => {
      const [g, a, s] = await Promise.all([
        hentElevGrunnlag(elevId),
        hentElevAr(elevId),
        hentSkolear(),
      ]);
      if (avbrutt) return;
      setElev(g);
      setAr(a);
      setSkolearene(s);
    })();
    return () => {
      avbrutt = true;
    };
  }, [elevId]);

  // Årene som vises: inneværende, eller alle eleven har vært i.
  const arene = alleAr
    ? [...ar].sort((a, b) => b.navn.localeCompare(a.navn))
    : ar.filter((a) => a.skolearId === aktivtSkolearId);
  const arIder = arene.map((a) => a.skolearId).join();

  const fagvakt = useSisteSvar();
  async function lastFag() {
    const gjeldende = fagvakt();
    const ider = arIder ? arIder.split(",") : [aktivtSkolearId];
    const ut = await Promise.all(
      ider.map(async (skolearId) => {
        const [h, f, v] = await Promise.all([
          hentHeatmap(elevId, skolearId),
          hentElevFag(elevId, skolearId),
          hentElevVurderinger(elevId, skolearId),
        ]);
        return {
          skolearId,
          fagRader: h,
          tommeFag: f.filter(
            (x) => !h.some((r) => r.skolearFagId === x.skolearFagId),
          ),
          vurderinger: v,
        };
      }),
    );
    const notater = await hentElevnotater(elevId);
    if (!gjeldende()) return;
    setData(ut);
    setApne(notater.filter((n) => n.skalFolgesOpp && n.lukket === null));
  }

  useEffect(() => {
    void lastFag();
    void hentKlasser(aktivtSkolearId).then(setKlasser);
    void hentFagIAr(aktivtSkolearId).then(setArsFag);
  }, [elevId, arIder, aktivtSkolearId]);
  // Et resultat ført i vurderingsarket over kortet, eller et notat lukket,
  // skal stå her når det andre lukkes.
  useEffect(() => lyttVurderinger(() => void lastFag()), [elevId, arIder]);
  useEffect(() => lyttElever(() => void lastFag()), [elevId, arIder]);

  // Esc lukker, ⌘E bytter til redigering, ⌥↑/⌥↓ blar, N og M gir et nytt
  // notat, ⇧⌘E eksporterer. Lytteren legges på én gang og leser de nyeste
  // verdiene fra en ref, som fagRef i App (#13).
  const siste = useRef({ onLukk, eksporter, bla });
  siste.current = { onLukk, eksporter, bla };
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      const { onLukk, eksporter, bla } = siste.current;
      const iFelt = (e.target as HTMLElement).closest?.(
        "input, textarea, select, [contenteditable]",
      );
      if (e.key === "Escape" && !iFelt) onLukk();
      if (hovedtast(e) && e.key.toLowerCase() === "e") {
        e.preventDefault();
        if (e.shiftKey) void eksporter();
        else setRediger((r) => !r);
      }
      if (bla && e.altKey && e.key === "ArrowUp") {
        e.preventDefault();
        bla.forrige();
      }
      if (bla && e.altKey && e.key === "ArrowDown") {
        e.preventDefault();
        bla.neste();
      }
      if (!iFelt && !harModifikator(e) && !e.altKey) {
        if (e.key === "n" || e.key === "m") {
          e.preventDefault();
          setMedOppfolging(e.key === "m");
          setNyttNotat((n) => n + 1);
        }
      }
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  }, []);

  if (!elev) return null;

  const detteAret = ar.find((a) => a.skolearId === aktivtSkolearId);
  const iAr = data.find((d) => d.skolearId === aktivtSkolearId);
  const fagIAr = [
    ...new Map(
      [...(iAr?.fagRader ?? []), ...(iAr?.tommeFag ?? [])].map((f) => [
        f.skolearFagId,
        { id: f.skolearFagId, kode: f.fagKode, farge: f.farge },
      ]),
    ).values(),
  ].sort((a, b) => a.kode.localeCompare(b.kode, "nb-NO"));
  const elevensFagIder = new Set(fagIAr.map((f) => f.id));
  const kontekstfag = arsFag.find((f) => f.id === startFag);

  async function eksporter() {
    const s = skolearene.find((x) => x.id === aktivtSkolearId);
    if (!s || !elev) return;
    const md = await elevfilFor(s, elev.fornavn, elev.etternavn);
    if (!md) return setMelding("Fant ikke eleven i arkivet for året.");
    await navigator.clipboard.writeText(md);
    setMelding("Elevens data er kopiert som markdown.");
  }

  /**
   * Slår en annen elev inn i denne (§7.1). Denne beholder navnet; alt den
   * andre har, flyttes hit, og den andre forsvinner fra lista.
   */
  async function slaSammen(andreId: string) {
    if (!elev) return;
    const andre = (await hentElevvalg(aktivtSkolearId)).find(
      (e) => e.id === andreId,
    );
    if (!andre) return;
    const n = await tellForElev(andreId);
    const hva = [
      n.skaringer && `${n.skaringer} skåringer`,
      n.vurderinger && `${n.vurderinger} vurderingsresultater`,
      n.notater && `${n.notater} notater`,
    ].filter(Boolean);
    const andreNavn = `${andre.fornavn} ${andre.etternavn}`;
    const ok = await bekreft(
      `Slå ${andreNavn}${andre.klasse ? ` (${andre.klasse})` : ""} sammen med ${elev.fornavn} ${elev.etternavn}?

` +
        `${elev.fornavn} ${elev.etternavn} beholder navnet og klassen sin. ` +
        (hva.length > 0
          ? `${hva.join(", ")} og fagene flyttes hit. `
          : "Fagene flyttes hit. ") +
        `Den andre forsvinner fra elevlista.

` +
        "Gjør dette bare når de to er samme person. Du kan angre med en gang etterpå.",
    );
    if (!ok) return;
    await slaSammenElever(elevId, andreId);
    const tekst = `Slo ${andreNavn} sammen med ${elev.fornavn} ${elev.etternavn}`;
    leggTilAngring({ tekst, angre: () => undefined });
    visToast(tekst, { angring: sisteAngring() ?? undefined });
    await lastFag();
  }

  async function slett() {
    if (!elev) return;
    const n = await tellForElev(elevId);
    const hva = [
      n.skaringer && `${n.skaringer} skåringer`,
      n.vurderinger && `${n.vurderinger} vurderingsresultater`,
      n.notater && `${n.notater} notater`,
    ].filter(Boolean);
    const ok = await bekreft(
      `Slette ${elev.fornavn} ${elev.etternavn}?\n\n` +
        (hva.length > 0
          ? `Dette fjerner ${hva.join(", ")}, i alle skoleår, ikke bare dette.\n\n`
          : "Eleven har ingen skåringer eller vurderinger registrert.\n\n") +
        "Sikkerhetskopien fra i dag er veien tilbake.",
    );
    if (!ok) return;
    await slettElevHelt(elevId);
    onLukk();
  }

  return (
    <section
      aria-label={`Elevkort: ${elev.fornavn} ${elev.etternavn}`}
      className={`flex h-full min-h-0 flex-col ${
        bla?.retning ? `flikk-${bla.retning}` : ""
      }`}
    >
      <header className="flex shrink-0 items-center gap-2.5 border-b border-linje-medium px-[22px] py-3 text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
        {bla && bla.av > 1 && (
          <span className="flex items-center gap-1">
            <Ikonknapp
              onClick={bla.forrige}
              tittel={`Forrige elev (${visTast("⌥↑")})`}
            >
              <Ikon navn="opp" />
            </Ikonknapp>
            <span className="tabular-nums text-liten text-blekk-svak">
              {bla.nr} av {bla.av}
            </span>
            <Ikonknapp
              onClick={bla.neste}
              tittel={`Neste elev (${visTast("⌥↓")})`}
            >
              <Ikon navn="ned" />
            </Ikonknapp>
          </span>
        )}
        <Bryter
          storrelse="liten"
          verdi={fane}
          settVerdi={(v) => setFane(v as "oversikt" | "samarbeid")}
          valg={[
            { id: "oversikt", navn: "Oversikt" },
            { id: "samarbeid", navn: "Samarbeid" },
          ]}
        />
        {melding && (
          <span className="truncate text-aksent">
            <Ikon navn="hake" /> {melding}
          </span>
        )}
        <span className="flex-1" />
        <button
          onClick={() => setRediger((r) => !r)}
          className={`flex h-[30px] items-center gap-[7px] rounded-vanlig border px-[13px] text-[calc(13px*var(--tekst-skala))] ${
            rediger
              ? "border-aksent bg-aksent font-medium text-ark"
              : "border-linje bg-ark text-blekk hover:bg-flate"
          }`}
        >
          {rediger ? "Ferdig" : "Rediger"}
          <span className="text-etikett opacity-60">{visTast("⌘E")}</span>
        </button>
        <button
          aria-label="Mer"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setMeny(meny ? null : { x: r.right - 280, y: r.bottom + 6 });
          }}
          className={`grid h-[30px] w-[30px] place-items-center rounded-full text-blekk-dempet hover:bg-flate ${
            meny ? "bg-flate" : ""
          }`}
        >
          ⋯
        </button>
      </header>

      {meny && (
        <Kontekstmeny x={meny.x} y={meny.y} onLukk={() => setMeny(null)}>
          <Menyvalg
            onKlikk={() => {
              setMedOppfolging(false);
              setNyttNotat((n) => n + 1);
            }}
          >
            <Menylinje tast="N">Nytt notat</Menylinje>
          </Menyvalg>
          <Menyvalg
            onKlikk={() => {
              setMedOppfolging(true);
              setNyttNotat((n) => n + 1);
            }}
          >
            <Menylinje tast="M" under="Havner i Gjøremål på I dag">
              Nytt oppfølgingspunkt
            </Menylinje>
          </Menyvalg>
          <Menyvalg onKlikk={() => setRediger(true)}>
            <Menylinje>Legg til i fag…</Menylinje>
          </Menyvalg>
          <Menyskille />
          <Menyvalg onKlikk={() => bildefelt.current?.click()}>
            <Menylinje>{bilde ? "Bytt bilde…" : "Legg til bilde…"}</Menylinje>
          </Menyvalg>
          {bilde && (
            <Menyvalg
              onKlikk={async () => {
                if (
                  !(await bekreft(
                    `Fjerne bildet av ${elev.fornavn}? Det slettes fra basen.`,
                  ))
                )
                  return;
                await slettElevbilde(elevId);
                setBilde(null);
              }}
            >
              <Menylinje>Fjern bildet</Menylinje>
            </Menyvalg>
          )}
          {detteAret?.klasse && (
            <Menyvalg
              onKlikk={async () => {
                const ok = await settMentor(
                  elevId,
                  aktivtSkolearId,
                  !detteAret.mentor,
                );
                if (ok) setAr(await hentElevAr(elevId));
              }}
            >
              <Menylinje>
                {detteAret.mentor ? "Ikke lenger mentorelev" : "Mentorelev"}
              </Menylinje>
            </Menyvalg>
          )}
          <Menyvalg onKlikk={() => setRediger(true)}>
            <Menylinje under={`Nå ${detteAret?.klasse ?? "uten klasse"}`}>
              Bytt klasse…
            </Menylinje>
          </Menyvalg>
          <Menyvalg onKlikk={() => void settForan(elevId, !foran)}>
            <Menylinje under="I alle klassekart">
              {foran ? "Skal ikke lenger sitte foran" : "Skal sitte foran"}
            </Menylinje>
          </Menyvalg>
          <Menyvalg onKlikk={() => setSlarSammen(true)}>
            <Menylinje under="Når samme elev står to ganger">
              Slå sammen med…
            </Menylinje>
          </Menyvalg>
          <Menyskille />
          <Menyvalg onKlikk={() => void eksporter()}>
            <Menylinje tast={visTast("⇧⌘E")} under="Innsyn, som markdown">
              Eksporter elevens data
            </Menylinje>
          </Menyvalg>
          <Menyskille />
          {kontekstfag && elevensFagIder.has(kontekstfag.id) && (
            <Menyvalg
              farlig
              onKlikk={async () => {
                const n = await tellSkaringerIFag(elevId, kontekstfag.id);
                if (
                  !(await bekreft(
                    n > 0
                      ? frakobletekst(elev.fornavn, kontekstfag.kode, n)
                      : `Ta ${elev.fornavn} ut av ${kontekstfag.kode}?`,
                  ))
                )
                  return;
                await frakobleFag(elevId, kontekstfag.id);
                await lastFag();
              }}
            >
              <Menylinje>Ta ut av {kontekstfag.kode}</Menylinje>
            </Menyvalg>
          )}
          <Menyvalg farlig onKlikk={() => void slett()}>
            <Menylinje>Slett eleven…</Menylinje>
          </Menyvalg>
        </Kontekstmeny>
      )}

      {slarSammen && elev && (
        <div className="mx-[30px] mb-3 rounded-xl bg-flate px-3.5 py-3">
          <div className="mb-2 flex items-baseline gap-3 text-liten">
            <span className="font-semibold text-blekk">
              Slå en annen elev sammen med {elev.fornavn}
            </span>
            <span className="text-blekk-dempet">
              Velg duplikaten. Den forsvinner, og alt den har, flyttes hit.
            </span>
            <button
              onClick={() => setSlarSammen(false)}
              className="ml-auto text-blekk-svak hover:text-blekk"
            >
              Avbryt
            </button>
          </div>
          <div className="max-w-sm">
            <Elevsok
              skolearId={aktivtSkolearId}
              utenom={new Set([elevId])}
              startApen
              utenNy
              onLukk={() => setSlarSammen(false)}
              onVelg={(id) => slaSammen(id)}
            />
          </div>
        </div>
      )}

      {/* «Legg til bilde…»: et bilde fra disk, i gråtoner som de fra InSchool. */}
      <input
        ref={bildefelt}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const fil = e.target.files?.[0];
          e.target.value = "";
          if (!fil) return;
          const url = await somGratone(fil);
          await settElevbilde(elevId, url, "Lagt til for hånd");
          setBilde(url);
        }}
      />

      {fane === "samarbeid" ? (
        <div className="min-h-0 flex-1 overflow-auto px-[30px] pb-[20px] pt-[18px]">
          <ElevSamarbeid
            elevId={elevId}
            fornavn={elev.fornavn}
            skolearId={aktivtSkolearId}
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto px-[30px] pb-[30px] pt-[22px]">
          {/* Identitet */}
          <div className="flex items-start gap-5">
            {bilde && visesElevbilder() ? (
              <Elevbilde src={bilde} storrelse={76} hjorne={38} alt="" />
            ) : (
              <Plassholder storrelse={76} kjonn={elev.kjonn} />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                {rediger ? (
                  <span className="flex flex-wrap items-baseline gap-2">
                    <Navnefelt
                      verdi={elev.fornavn}
                      plassholder="Fornavn"
                      onLagre={async (v) => {
                        await endreElev(elevId, { fornavn: v });
                        setElev(await hentElevGrunnlag(elevId));
                      }}
                    />
                    <Navnefelt
                      verdi={elev.etternavn}
                      plassholder="Etternavn"
                      manglerTekst="Mangler etternavn"
                      onLagre={async (v) => {
                        await endreElev(elevId, { etternavn: v });
                        setElev(await hentElevGrunnlag(elevId));
                      }}
                    />
                  </span>
                ) : (
                  <h1 className="text-[calc(32px*var(--tekst-skala))] font-light leading-[1.15] tracking-overskrift">
                    {elev.fornavn} {elev.etternavn}
                  </h1>
                )}
                {detteAret?.mentor && (
                  <Statusord tone="aksent" klasse="text-liten">
                    mentorelev
                  </Statusord>
                )}
              </div>

              {/* År, klasse og fag — inneværende år først, fjorårene i grått. */}
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[calc(13.5px*var(--tekst-skala))] text-blekk">
                <b className="font-semibold">
                  {skolearene.find((s) => s.id === aktivtSkolearId)?.navn}
                </b>
                {detteAret?.klasse && <span>{detteAret.klasse}</span>}
                {fagIAr.map((f) => (
                  <span key={f.id} className="inline-flex items-center gap-1">
                    <Fagfirkant farge={f.farge} /> {f.kode}
                  </span>
                ))}
              </p>
              {ar
                .filter((a) => a.skolearId !== aktivtSkolearId)
                .map((a) => (
                  <p
                    key={a.skolearId}
                    className="mt-0.5 text-[calc(12.5px*var(--tekst-skala))] text-blekk-svak"
                  >
                    {a.navn}
                    {a.klasse && `, ${a.klasse}`}
                  </p>
                ))}

              {/*
              Kjønn (SPEC §4.11) står bare i Rediger (⌘E), også når det
              ikke er satt eller er gjettet ved import (40.4). Det vises
              ikke på kortet.
            */}
              {rediger && (
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <span className="text-[calc(12.5px*var(--tekst-skala))] text-blekk-dempet">
                    Kjønn
                  </span>
                  <Bryter
                    storrelse="liten"
                    usikker={elev.kjonnKilde === "gjettet"}
                    verdi={elev.kjonn ?? "ingen"}
                    settVerdi={async (v) => {
                      await settKjonn(
                        elevId,
                        v === "j" || v === "g" ? v : null,
                      );
                      setElev(await hentElevGrunnlag(elevId));
                    }}
                    valg={[
                      { id: "j", navn: "Jente" },
                      { id: "g", navn: "Gutt" },
                      { id: "ingen", navn: "Ikke satt" },
                    ]}
                  />
                  <span
                    className={`text-[calc(12px*var(--tekst-skala))] ${
                      elev.kjonnKilde === "gjettet"
                        ? "text-varsel"
                        : "text-blekk-svak"
                    }`}
                  >
                    {elev.kjonnKilde === "gjettet"
                      ? "Gjettet fra fornavnet ved import. Klikk for å bekrefte."
                      : elev.kjonn
                        ? "Brukes bare til klassekartet"
                        : "Ikke satt: velg for at klassekartet kan blande"}
                  </span>
                </div>
              )}

              {rediger && (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-stor bg-flate-svak px-3 py-2.5 text-liten">
                  <span className="flex items-center gap-2">
                    <span className="text-blekk-dempet">Klasse</span>
                    <Klassevelger
                      klasser={klasser}
                      valgt={detteAret?.klasse ?? null}
                      onVelg={async (klasseId) => {
                        await settKlasse(elevId, aktivtSkolearId, klasseId);
                        setAr(await hentElevAr(elevId));
                      }}
                      onNy={async (navn) => {
                        const id = await finnEllerOpprettKlasse(
                          aktivtSkolearId,
                          navn,
                        );
                        await settKlasse(elevId, aktivtSkolearId, id);
                        setKlasser(await hentKlasser(aktivtSkolearId));
                        setAr(await hentElevAr(elevId));
                      }}
                    />
                  </span>
                  {/*
                  Mentormerket henger på klassen (§3.2). Uten klasse er det
                  ingen rad å merke, og da er boksen av.
                */}
                  <label
                    className={`flex select-none items-center gap-1.5 ${
                      detteAret?.klasse ? "" : "text-blekk-svakest"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={detteAret?.mentor ?? false}
                      disabled={!detteAret?.klasse}
                      onChange={async (e) => {
                        const ok = await settMentor(
                          elevId,
                          aktivtSkolearId,
                          e.target.checked,
                        );
                        if (ok) setAr(await hentElevAr(elevId));
                      }}
                    />
                    Mentorelev
                  </label>
                  {/*
                  Frakobling rører aldri skåringene — de blir liggende, og
                  kobler du til igjen kommer de tilbake.
                */}
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-blekk-dempet">Fag</span>
                    {arsFag.map((f) => {
                      const har = elevensFagIder.has(f.id);
                      return (
                        <label
                          key={f.id}
                          title={
                            har ? `Koble fra ${f.kode}` : `Koble til ${f.kode}`
                          }
                          className="flex cursor-pointer select-none items-center gap-1"
                        >
                          <input
                            type="checkbox"
                            checked={har}
                            onChange={async (e) => {
                              if (e.target.checked) {
                                if (
                                  !(await bekreft(
                                    `Legge ${elev.fornavn} ${elev.etternavn} til i ${f.kode}? Hen kommer med i fagets elevliste og i øktene.`,
                                  ))
                                ) {
                                  e.target.checked = false;
                                  return;
                                }
                                await koblePaFag(elevId, f.id);
                              } else {
                                const n = await tellSkaringerIFag(elevId, f.id);
                                if (
                                  n > 0 &&
                                  !(await bekreft(
                                    frakobletekst(elev.fornavn, f.kode, n),
                                  ))
                                ) {
                                  e.target.checked = true;
                                  return;
                                }
                                await frakobleFag(elevId, f.id);
                              }
                              await lastFag();
                            }}
                          />
                          <Fagmerke kode={f.kode} farge={f.farge} liten />
                        </label>
                      );
                    })}
                  </span>
                  {elev.kode && (
                    <span className="font-mono text-etikett text-blekk-svak">
                      {elev.kode}
                    </span>
                  )}
                </div>
              )}
            </div>
            {ar.length > 1 && (
              <Bryter
                storrelse="liten"
                verdi={alleAr ? "alle" : "iar"}
                settVerdi={(v) => setAlleAr(v === "alle")}
                valg={[
                  { id: "iar", navn: "I år" },
                  { id: "alle", navn: "Alle år" },
                ]}
              />
            )}
          </div>

          {/* Innsats gjennom året, i full bredde. */}
          <section className="mt-[26px]">
            <div className="flex flex-wrap items-center gap-3 border-b border-linje-medium pb-2">
              <h2 className="text-[calc(13px*var(--tekst-skala))] font-semibold">
                Innsats gjennom året
              </h2>
              <span className="flex-1" />
              {/* Del med eleven (43.4): ett fag om gangen. */}
              {(() => {
                const iAr = data.find((d) => d.skolearId === aktivtSkolearId);
                const fag = iAr?.fagRader ?? [];
                if (fag.length === 0) return null;
                return (
                  <span className="flex items-center gap-2 text-[calc(13px*var(--tekst-skala))]">
                    <span className="text-blekk-dempet">Del med eleven:</span>
                    {fag.map((f) => (
                      <button
                        key={f.skolearFagId}
                        onClick={() =>
                          setDelFag({ id: f.skolearFagId, kode: f.fagKode })
                        }
                        className="text-aksent hover:underline"
                      >
                        {f.fagKode}
                      </button>
                    ))}
                  </span>
                );
              })()}
              <Tegnforklaring />
            </div>
            {delFag && elev && (
              <Delinnsats
                elevId={elevId}
                fornavn={elev.fornavn}
                skolearFagId={delFag.id}
                fagKode={delFag.kode}
                onLukk={() => setDelFag(null)}
              />
            )}
            {data.map((d) => {
              const s = skolearene.find((x) => x.id === d.skolearId);
              if (!s) return null;
              return (
                <div key={d.skolearId}>
                  {alleAr && (
                    <p className="pt-3 text-etikett font-semibold text-blekk-dempet">
                      {s.navn}
                    </p>
                  )}
                  {d.fagRader.length === 0 && d.tommeFag.length === 0 ? (
                    <Stille>Eleven har ingen fag dette skoleåret.</Stille>
                  ) : (
                    d.fagRader.map((rad) => (
                      <Innsatslinje
                        key={rad.skolearFagId}
                        rad={rad}
                        skolear={s}
                        onApneOkt={onApneOkt}
                      />
                    ))
                  )}
                </div>
              );
            })}
          </section>

          <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_250px]">
            <div className="min-w-0">
              <div className="flex items-center gap-3 border-b border-linje-medium pb-2">
                <h2 className="text-[calc(13px*var(--tekst-skala))] font-semibold">
                  Vurderinger
                </h2>
              </div>
              {data.every((d) => d.vurderinger.length === 0) && (
                <Stille>Ingen vurderinger i fagene hens ennå.</Stille>
              )}
              {data.flatMap((d) =>
                [...new Set(d.vurderinger.map((v) => v.skolearFagId))].map(
                  (fagId) => {
                    const vs = d.vurderinger.filter(
                      (v) => v.skolearFagId === fagId,
                    );
                    const f =
                      d.fagRader.find((r) => r.skolearFagId === fagId) ??
                      d.tommeFag.find((r) => r.skolearFagId === fagId);
                    return (
                      <div
                        key={`${d.skolearId}-${fagId}`}
                        className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-3.5 pb-1.5 pt-3.5"
                      >
                        <span className="flex h-5 items-center gap-[7px] text-[calc(13.5px*var(--tekst-skala))] font-semibold">
                          <Fagfirkant farge={f?.farge ?? null} />
                          {vs[0].fagKode}
                        </span>
                        <div className="mt-2">
                          {vs.map((v) => (
                            <Vurderingsrad
                              key={v.vurderingId}
                              v={v}
                              onApne={() => ark.apneVurdering(v.vurderingId)}
                            />
                          ))}
                          <Karakterlinje
                            elevId={elev.id}
                            skolearFagId={fagId}
                            skolearSlutt={
                              skolearene.find((x) => x.id === d.skolearId)
                                ?.slutt ?? ""
                            }
                          />
                        </div>
                      </div>
                    );
                  },
                ),
              )}

              <div className="mt-4">
                <Motelogg
                  elevId={elev.id}
                  skolearId={aktivtSkolearId}
                  nyttNotat={nyttNotat}
                  medOppfolging={medOppfolging}
                />
              </div>
            </div>

            <aside className="flex flex-col gap-[22px]">
              {(apne.length > 0 || mal.length > 0) && (
                <div className="rounded-xl bg-flate px-3.5 py-3.5">
                  <h2 className="mb-2 text-[calc(13px*var(--tekst-skala))] font-semibold">
                    Åpent for {elev.fornavn}
                  </h2>
                  {apne.map((n) => (
                    <label
                      key={n.id}
                      className="flex items-baseline gap-2 py-[3px] text-liten"
                    >
                      <input
                        type="checkbox"
                        onChange={async () => {
                          await settLukket(n.id, true);
                          await lastFag();
                        }}
                        className="translate-y-0.5 accent-[var(--color-aksent)]"
                      />
                      <span>
                        {forsteLinje(n.tekst)}{" "}
                        {n.frist && (
                          <span
                            className={`text-etikett ${
                              n.frist <= idagIso()
                                ? "text-feil"
                                : "text-blekk-dempet"
                            }`}
                          >
                            {n.frist === idagIso()
                              ? "i dag"
                              : kortDato(n.frist)}
                          </span>
                        )}
                      </span>
                    </label>
                  ))}
                  {/* Mål fra mentorsamtalene som ikke er nådd (35.5). */}
                  {mal.map((m) => (
                    <label
                      key={m.id}
                      className="flex items-baseline gap-2 py-[3px] text-liten"
                    >
                      <input
                        type="checkbox"
                        onChange={() => void settNadd(m.id, true)}
                        className="translate-y-0.5 accent-[var(--color-aksent)]"
                      />
                      <span>
                        {m.tekst}{" "}
                        <span className="text-etikett text-blekk-dempet">
                          mål{m.dato ? ` fra ${kortDato(m.dato)}` : ""}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {foran && (
                <p className="flex items-baseline gap-2 text-liten">
                  <span className="min-w-0 flex-1">
                    Sitter alltid foran i klassekartet
                  </span>
                  <button
                    onClick={() => void settForan(elevId, false)}
                    aria-label="Skal ikke lenger sitte foran"
                    className="text-blekk-svak hover:text-blekk"
                  >
                    ×
                  </button>
                </p>
              )}
              <Klassekartboks elevId={elevId} skolearId={aktivtSkolearId} />
              <Fravaersboks
                elevId={elevId}
                skolearId={aktivtSkolearId}
                fag={fagIAr}
              />
            </aside>
          </div>
        </div>
      )}

      {/* De to forklaringene er én linje (40.10). */}
      <footer className="shrink-0 border-t border-linje-medium px-[30px] py-[9px] text-[calc(12.5px*var(--tekst-skala))] text-blekk-svak">
        {FORKLARING}
      </footer>
    </section>
  );
}
/**
 * Hvor eleven sitter (lerretet «ElevArk»): kartet og rommet, hvem eleven
 * sitter ved, låsen — og «Kan ikke sitte med», som kan endres her.
 */
function Klassekartboks({
  elevId,
  skolearId,
}: {
  elevId: string;
  skolearId: string;
}) {
  const [kart, setKart] = useState<ElevIKart[]>([]);
  const [legger, setLegger] = useState<string | null>(null);
  const last = () => void hentElevIKart(elevId, skolearId).then(setKart);
  useEffect(last, [elevId, skolearId]);
  useEffect(() => lyttKlassekart(last), [elevId, skolearId]);
  if (kart.length === 0) return null;
  const kort = (e: { fornavn: string; etternavn: string }) =>
    `${e.fornavn} ${e.etternavn.charAt(0)}.`;
  return (
    <div>
      <h2 className="mb-2 text-[calc(13px*var(--tekst-skala))] font-semibold">
        Klassekart
      </h2>
      {kart.map((k) => (
        <div key={k.kartId} className="mb-3 last:mb-0">
          <p className="text-liten leading-[1.6] text-blekk">
            {k.kildeNavn}
            {k.romNavn && `, ${k.romNavn}`}
            {k.plass === null ? null : (
              <>
                {k.sitterVed.length > 0 && (
                  <>
                    <br />
                    <span className="text-blekk-dempet">Sitter ved</span>{" "}
                    {k.sitterVed.map(kort).join(", ")}
                  </>
                )}
                {k.last && (
                  <>
                    <br />
                    <span className="text-blekk-dempet">Låst til</span>{" "}
                    {k.rad === 1 ? "første rad" : `rad ${k.rad}`}
                  </>
                )}
              </>
            )}
            {/* Loggen over grupper: hvem eleven oftest har jobbet med. */}
            {k.iGruppeMed.length > 0 && (
              <>
                <br />
                <span className="text-blekk-dempet">I gruppe med</span>{" "}
                {k.iGruppeMed
                  .slice(0, 6)
                  .map((x) =>
                    x.ganger > 1 ? `${kort(x)} (${x.ganger})` : kort(x),
                  )
                  .join(", ")}
                {k.iGruppeMed.length > 6 && (
                  <span className="text-blekk-svak">
                    {" "}
                    og {k.iGruppeMed.length - 6} til
                  </span>
                )}
              </>
            )}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="text-liten text-blekk-dempet">
              Kan ikke sitte med
            </span>
            {k.regler.map((r) => (
              <span
                key={r.id}
                className="inline-flex h-[26px] items-center gap-1.5 rounded-vanlig bg-flate px-2.5 text-[calc(12.5px*var(--tekst-skala))]"
              >
                {kort(r.andre)}
                <button
                  aria-label={`Fjern ${r.andre.fornavn}`}
                  onClick={() => void slettRegel(r.id)}
                  className="text-blekk-svak hover:text-feil"
                >
                  ×
                </button>
              </span>
            ))}
            {legger === k.kartId ? (
              <Velger
                startApen
                onLukk={() => setLegger(null)}
                verdi=""
                settVerdi={(v) =>
                  void leggTilRegel(k.kildeType, k.kildeId, elevId, v)
                }
                variant="liten"
                etikett="Elev"
                plassholder="Velg elev"
                valg={k.medelever
                  .filter((m) => !k.regler.some((r) => r.andre.id === m.id))
                  .map((m) => ({
                    verdi: m.id,
                    tekst: `${m.fornavn} ${m.etternavn}`,
                  }))}
              />
            ) : (
              <button
                onClick={() => setLegger(k.kartId)}
                className="text-liten text-aksent hover:underline"
              >
                + Legg til
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
/** Tegnforklaringen over innsatsen. */
function Tegnforklaring() {
  return (
    <span className="flex flex-wrap gap-2.5 text-[calc(11.5px*var(--tekst-skala))] text-blekk-dempet">
      {(["g", "y", "r", "o", "t", "k"] as const).map((s) => (
        <span key={s} className="inline-flex items-center gap-[5px]">
          <Skarprikk slag={s} form="firkant" storrelse={8} />
          <span className="first-letter:uppercase">{SKARNAVN[s]}</span>
        </span>
      ))}
    </span>
  );
}
/**
 * Én linje per fag (DESIGN.md §10): hele skoleåret, aug–jun, uke for uke i
 * felles kolonner (19 px per uke), så fagene står under hverandre. Én rute
 * per økt (8 px), opptil to i en uke. Kommende økter er tomme ruter med
 * tynn kant; en økt som er holdt uten at eleven er skåret, er et hull.
 * Inneværende måned er uthevet.
 */
function Innsatslinje({
  rad,
  skolear,
  onApneOkt,
}: {
  rad: FagRad;
  skolear: Skolear;
  onApneOkt: (oktId: string) => void;
}) {
  const idag = idagIso();
  const maneder = manederIAret(skolear.start, skolear.slutt);
  const perUke = new Map<string, HeatmapRute[]>();
  for (const r of rad.ruter) {
    const m = mandag(r.dato);
    perUke.set(m, [...(perUke.get(m) ?? []), r]);
  }
  // Året er bredere enn kortet. Utpå våren ville måneden vi er i, ligget
  // utenfor til høyre uten noe som viser det: rull den inn.
  const rekke = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = rekke.current;
    const naa = el?.querySelector<HTMLElement>("[data-naa]");
    if (!el || !naa) return;
    const hoyre = naa.offsetLeft - el.offsetLeft + naa.offsetWidth;
    if (hoyre > el.clientWidth) el.scrollLeft = hoyre - el.clientWidth;
  }, [rad.skolearFagId, skolear.id]);
  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)] items-start gap-x-3.5 pb-1 pt-3">
      <span className="flex h-[9px] items-center gap-[7px] text-[calc(13.5px*var(--tekst-skala))] font-semibold">
        <Fagfirkant farge={rad.farge} />
        {rad.fagKode}
      </span>
      <div ref={rekke} className="flex gap-[5px] overflow-x-auto">
        {maneder.map((m) => {
          const naa = idag.slice(0, 7) === m.maned;
          return (
            <span
              key={m.maned}
              data-naa={naa || undefined}
              className="flex flex-col gap-1"
            >
              <span className="flex gap-[1.5px]">
                {m.uker.map((u) => (
                  <span key={u} className="flex w-[17.5px] gap-[1.5px]">
                    {(perUke.get(u) ?? []).slice(0, 2).map((r) => (
                      <Innsatsrute
                        key={r.oktId}
                        rute={r}
                        idag={idag}
                        onKlikk={() => onApneOkt(r.oktId)}
                      />
                    ))}
                  </span>
                ))}
              </span>
              <span
                className={`text-[calc(10px*var(--tekst-skala))] ${
                  naa ? "font-semibold text-aksent" : "text-blekk-svak"
                }`}
              >
                {m.navn}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
function Innsatsrute({
  rute,
  idag,
  onKlikk,
}: {
  rute: HeatmapRute;
  idag: string;
  onKlikk: () => void;
}) {
  const kommer = rute.avholdt === 0 && rute.dato >= idag;
  const avholdt = rute.avholdt > 0;
  // 19.4: ikke skåret i en avholdt økt er «ikke sett», ikke «ikke i økta».
  const slag: Skarslag | null = kommer
    ? "k"
    : !avholdt
      ? null
      : rute.tellerIkke === 1
        ? "o"
        : rute.verdiKode === null
          ? "t"
          : slagFraVerdi({ farge: rute.verdiFarge ?? null });
  const tittel = [
    kortDato(rute.dato),
    rute.tema,
    slag === null
      ? "ikke holdt"
      : slag === "n"
        ? (rute.verdiKode ?? "")
        : SKARNAVN[slag],
    rute.notat,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <button onClick={onKlikk} title={tittel} className="h-2 w-2">
      {slag && (
        <Skarprikk
          slag={slag}
          form="firkant"
          storrelse={8}
          farge={
            slag === "n" && rute.verdiFarge
              ? skalafarge(rute.verdiFarge)
              : undefined
          }
        />
      )}
    </button>
  );
}
/**
 * En vurdering på elevkortet: ikon, tittel og kommentar, dato og resultat.
 * En kommende muntlig vurdering har en vei til tidsplanen, som åpnes over
 * kortet (§29). Utkast fra i fjor er dempet og merket (§24). Alt i nøytrale
 * farger: gullet hører hjemme i Økter og Året, her stjal det blikket.
 */
function Vurderingsrad({
  v,
  onApne,
}: {
  v: ElevVurdering;
  onApne: () => void;
}) {
  const type = (v.type as "muntlig" | "skriftlig" | "praktisk" | null) ?? null;
  const kommende = !v.resultat && !!v.frist && v.frist >= idagIso();
  const gull = kommende && type === "muntlig";
  return (
    <div
      className={`grid grid-cols-[16px_minmax(0,1fr)_56px_minmax(0,120px)] items-center gap-x-2.5 border-b border-linje-svak py-2.5 ${
        v.utkast ? "opacity-60" : ""
      }`}
    >
      <Vurderingsikon type={type} noytral />
      <button onClick={onApne} className="min-w-0 text-left">
        <span className="flex min-w-0 items-center gap-2">
          {/* Vanlig tekststørrelse; navnet er det største (kartleggingen, B). */}
          <span className="truncate text-brod font-medium hover:underline">
            {v.tittel}
          </span>
          {!!v.utkast && <Utkastmerke />}
          {!!v.fortInn && (
            <span className="shrink-0 text-etikett font-normal text-blekk-svak">
              ført inn
            </span>
          )}
        </span>
        {v.kommentar && (
          <span className="block truncate text-etikett text-blekk-dempet">
            {v.kommentar}
          </span>
        )}
      </button>
      <span className="text-etikett tabular-nums text-blekk-dempet">
        {v.frist ? kortDato(v.frist) : ""}
      </span>
      {gull ? (
        <button
          onClick={onApne}
          className="whitespace-nowrap text-right text-[calc(12.5px*var(--tekst-skala))] text-blekk-dempet hover:text-blekk hover:underline"
        >
          Åpne tidsplanen
        </button>
      ) : (
        <span className="text-right font-semibold tabular-nums">
          {v.resultat ?? (
            <span className="font-normal text-blekk-svakest">
              {v.levert === 1 ? "levert" : "–"}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
/** Månedene i skoleåret, med mandagene som hører til hver. */
function manederIAret(
  start: string,
  slutt: string,
): { maned: string; navn: string; uker: string[] }[] {
  const ut: { maned: string; navn: string; uker: string[] }[] = [];
  let m = mandag(start);
  while (m <= slutt) {
    const maned = m.slice(0, 7);
    let siste = ut[ut.length - 1];
    if (!siste || siste.maned !== maned) {
      siste = {
        maned,
        navn: new Date(`${m}T00:00:00`)
          .toLocaleDateString("nb-NO", { month: "short" })
          .replace(/\.$/, ""),
        uker: [],
      };
      ut.push(siste);
    }
    siste.uker.push(m);
    const d = new Date(`${m}T00:00:00`);
    d.setDate(d.getDate() + 7);
    m = iso(d);
  }
  return ut;
}
function mandag(dato: string): string {
  const d = new Date(`${dato}T00:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return iso(d);
}
function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function idagIso(): string {
  return iso(new Date());
}
/** «24.9» */
function kortDato(dato: string): string {
  const d = new Date(`${dato}T00:00:00`);
  return `${d.getDate()}.${d.getMonth() + 1}`;
}
/** Første linje av et notat, uten listetegn. */
function forsteLinje(tekst: string): string {
  return (
    tekst
      .split("\n")
      .map((l) => l.replace(/^\s*([-*+]|\d+\.)\s+(\[[ xX]\]\s+)?/, "").trim())
      .find(Boolean) ?? ""
  );
}
/** Et bilde fra disk, i gråtoner og beskåret til et kvadrat, som JPEG. */
async function somGratone(fil: File): Promise<string> {
  const url = URL.createObjectURL(fil);
  try {
    const bilde = new Image();
    bilde.src = url;
    await bilde.decode();
    const side = Math.min(bilde.width, bilde.height, 480);
    const lerret = document.createElement("canvas");
    lerret.width = lerret.height = side;
    const g = lerret.getContext("2d")!;
    const kilde = Math.min(bilde.width, bilde.height);
    g.filter = "grayscale(1)";
    g.drawImage(
      bilde,
      (bilde.width - kilde) / 2,
      Math.max(0, (bilde.height - kilde) * 0.3),
      kilde,
      kilde,
      0,
      0,
      side,
      side,
    );
    return lerret.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
/**
 * «Fravær i år» (ARBEIDSLISTE 11.7, lerretet «ElevArk»): én rad per fag med
 * prosent av fagets timer, en stolpe mot 10 %-grensen, «9 av 24 økter ·
 * 15,8 t» og merket (Halvveis, Nær grensen, Over grensen). Fraværet er
 * «ikke i økta» i avholdte økter, i timer mot fagets årstimetall.
 */
function Fravaersboks({
  elevId,
  skolearId,
  fag,
}: {
  elevId: string;
  skolearId: string;
  fag: { id: string; kode: string; farge: string | null }[];
}) {
  const [liste, setListe] = useState<Fagfravaer[] | null>(null);
  useEffect(() => {
    let avbrutt = false;
    const last = () =>
      void Promise.all([
        hentOktrader(skolearId),
        hentFravaersgrunnlag(skolearId),
      ]).then(([rader, grunnlag]) => {
        if (!avbrutt) setListe(fravaer(rader, elevId, grunnlag));
      });
    last();
    const slutt = lytt(last);
    return () => {
      avbrutt = true;
      slutt();
    };
  }, [elevId, skolearId]);

  const rader = (liste ?? [])
    .map((f) => ({ f, fag: fag.find((x) => x.id === f.skolearFagId) }))
    .filter((x) => x.fag)
    .sort((a, b) => (b.f.andel ?? 0) - (a.f.andel ?? 0));

  return (
    <div>
      {/* Én verdi per fag, rød fra 10 %, som i elevpanelet (40.9). */}
      <h2
        className="mb-1 text-[calc(13px*var(--tekst-skala))] font-semibold"
        title="Udokumentert fravær over 10 % av timene i faget kan gi IV. InSchool er fasit; her regnes «ikke i økta»."
      >
        Fravær i år
      </h2>
      {liste !== null && rader.length === 0 && (
        <p className="text-liten text-blekk-svak">Ingen økter er holdt ennå.</p>
      )}
      {rader.map(({ f, fag: x }) => {
        const fr = fravaerstekst(f.borte, f.okter, f.andel);
        return (
          <div
            key={f.skolearFagId}
            className="flex items-baseline gap-[7px] py-1 text-[calc(13px*var(--tekst-skala))]"
          >
            <Fagfirkant farge={x!.farge} />
            <b className="font-semibold">{x!.kode}</b>
            <span
              className={`ml-auto tabular-nums ${fr.grensen ? "font-medium text-feil" : "text-blekk-dempet"}`}
            >
              {fr.tekst}
            </span>
          </div>
        );
      })}
    </div>
  );
}
