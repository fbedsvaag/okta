import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Skarprikk } from "../../ui/Skarprikk";
import { Slettmeny, slettRundeMedSporsmal } from "../Slettmeny";
import {
  hentSamtaledager,
  endreSamtaledag,
  opprettSamtaledag,
  settMotte,
  type Samtaledag,
  tilKlokke,
  tilMin,
} from "../../data/samtale";
import {
  delMal,
  endreRunde,
  hentDetaljer,
  hentElevoversikt,
  hentMal,
  hentMentorelever,
  hentRunder,
  opprettRunde,
  rundenavn,
  hentSamtalensNotat,
  leggTilMal,
  settForesatt,
  settGuideStilt,
  settMalstatus,
  malstatus,
  type Malstatus,
  hentMentorklasse,
  slettMal,
  type Elevoversikt,
  type Samtaledetaljer,
  type Samtalemal,
  type Samtalerunde,
} from "../../data/samtalerunde";
import {
  framdrift,
  leggUtMedSlutt,
  dagrekkefolge,
  lesTidsplan,
  type Lesttidsplan,
  type Utlagtdag,
} from "../../data/tidsplan";
import { endreElevnotat, opprettElevnotat } from "../../data/elevnotat";
import {
  fjernOnske,
  hentOnsker,
  leggTilOnske,
  type Onske,
} from "../../data/onsker";
import { lyttVurderinger, varsleVurderinger } from "../../data/endringer";
import { idag } from "../../db";
import { Bryter, Knapp, Setningsfelt, Steg, Sti } from "../../ui/felles";
import { Redigerbartnavn } from "../../ui/Redigerbartnavn";
import { Elevfoto } from "../../ui/Elevfoto";
import { Notat } from "../../ui/Notat";
import { tast as visTast } from "../../ui/taster";
import { kortDag, MENTORORD } from "../../data/vurderingsoversikt";
import {
  Dagmeny,
  iDag,
  plussDag,
  oktdato,
  tilTidsplandager,
  usePlanoppsett,
} from "../tidsplan/Generator";
import { Klikkbar } from "../../ui/Klikkbar";
import { Tidsplanliste } from "../tidsplan/Tidsplanliste";
import { useLagrePlan } from "../tidsplan/bruk";
import { Ferdigkort, ferdiglinje } from "../tidsplan/Ferdigkort";
import { Elevsok } from "../Elevsok";
import { hentAlleElever } from "../../data/elever";
import { somMarkdown, somTeamsHtml } from "../../data/samtale";
import { useArk } from "../../ui/Arkstabel";
import { Notater } from "./Notater";

type Modus = "plan" | "gj" | "not" | "sum";

type Mentorelev = { elevId: string; fornavn: string; etternavn: string };

/**
 * Mentorsamtalene i ny stil (ARBEIDSLISTE 29.6, lerretet Kontaktsamtaler):
 * samme skall som muntlig vurdering. Planlegg (samme generator) ·
 * Gjennomfør (guide, notat, mål, ønsker, en liten oversikt) ·
 * Oppsummering. Ingen karakter.
 *
 * Notatene, målene og ønskene er bare lærerens. De vises aldri i fag,
 * eksport, utskrift, Teams eller kalender; tidsplanen til Teams har bare
 * navn og tider.
 */
export function MentorArk({
  rundeId,
  skolearId,
  onLukk,
  onApneElev,
}: {
  rundeId: string;
  skolearId: string;
  onLukk: () => void;
  onApneElev: (elevId: string) => void;
}) {
  const [runde, setRunde] = useState<Samtalerunde | null>(null);
  // Alle rundene i året, til Notater (§37).
  const [runder, setRunder] = useState<Samtalerunde[]>([]);
  const ark = useArk();
  const [dager, setDager] = useState<Samtaledag[]>([]);
  const [elever, setElever] = useState<Mentorelev[]>([]);
  const [plan, setPlan] = useState<Lesttidsplan | null>(null);
  const [detaljer, setDetaljer] = useState<Map<string, Samtaledetaljer>>(
    new Map(),
  );
  const [modus, setModus] = useState<Modus | null>(null);
  const [valgt, setValgt] = useState<string | null>(null);
  const [kopiert, setKopiert] = useState(false);
  const [naa, setNaa] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNaa(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Klassen til mentorgruppa i arkhodet, når alle går i samme (29.6).
  const [klasse, setKlasse] = useState<string | null>(null);
  useEffect(() => {
    void hentMentorklasse(skolearId).then(setKlasse);
  }, [skolearId]);

  const last = useCallback(async () => {
    const [r, alle, e] = await Promise.all([
      hentRunder(skolearId),
      hentSamtaledager(skolearId),
      hentMentorelever(skolearId),
    ]);
    const d = alle
      .filter((x) => x.samtalerundeId === rundeId)
      .sort(dagrekkefolge);
    const p = await lesTidsplan(d, e);
    setRunde(r.find((x) => x.id === rundeId) ?? null);
    setRunder(r);
    setDager(d);
    setElever(e);
    setPlan(p);
    setDetaljer(await hentDetaljer([...p.samtale.values()].map((s) => s.id)));
  }, [rundeId, skolearId]);
  useEffect(() => {
    void last();
  }, [last]);
  useEffect(() => lyttVurderinger(() => void last()), [last]);

  const min = runde?.samtaleMin ?? plan?.tider?.minutter ?? 20;
  const pause = runde?.pauseMin ?? plan?.tider?.pause ?? 5;
  const tp = useMemo(() => tilTidsplandager(dager), [dager]);
  // Dagene har slutttid; de som ikke får plass, venter på en dag (41.6).
  const { dager: utlagt, utenTid } = useMemo(
    () =>
      plan
        ? leggUtMedSlutt(plan.rekke, tp, min, pause)
        : { dager: [], utenTid: [] as string[] },
    [plan, tp, min, pause],
  );
  const lagrePlan = useLagrePlan({
    dager: tp,
    min,
    pause,
    medSlutt: true,
    vis: (rekke, harPlan) => setPlan((p) => (p ? { ...p, rekke, harPlan } : p)),
    etter: async () => {
      varsleVurderinger();
      await last();
    },
  });

  // Holdt: tida er passert, og eleven møtte.
  const holdt = (elevId: string) => {
    const s = plan?.samtale.get(elevId);
    const d = utlagt.find((x) => x.rader.some((r) => r.elevId === elevId));
    const r = d?.rader.find((x) => x.elevId === elevId);
    if (!s || !s.motte || !d || !r || !d.dag.dato) return false;
    const i = idag();
    const kl = `${String(naa.getHours()).padStart(2, "0")}:${String(naa.getMinutes()).padStart(2, "0")}`;
    return d.dag.dato < i || (d.dag.dato === i && r.til <= kl);
  };
  const antHoldt = elever.filter((e) => holdt(e.elevId)).length;

  const gjeldende = useMemo(() => {
    if (!plan) return null;
    for (const d of utlagt)
      for (const r of d.rader)
        if (!holdt(r.elevId) && plan.samtale.get(r.elevId)?.motte !== false)
          return r.elevId;
    return utlagt[0]?.rader[0]?.elevId ?? null;
    // holdt avhenger av klokka; et nytt valg per minutt holder.
  }, [plan, utlagt]);
  // Siste samtale er holdt: «Alle samtalene er holdt» (31.4).
  const [ferdig, setFerdig] = useState(false);
  useEffect(() => {
    if (modus !== "gj") setFerdig(false);
  }, [modus]);
  useEffect(() => {
    if (valgt === null && gjeldende) setValgt(gjeldende);
  }, [valgt, gjeldende]);
  useEffect(() => {
    if (!plan || modus) return;
    setModus(plan.harPlan ? "gj" : "plan");
  }, [plan, modus]);

  if (!runde || !plan || !modus) return null;
  const navn = new Map(
    elever.map((e) => [e.elevId, `${e.fornavn} ${e.etternavn}`]),
  );
  const datoer = dager
    .map((d) => d.dato)
    .filter(Boolean)
    .sort();
  const spenn =
    datoer.length === 0
      ? null
      : datoer.length === 1
        ? kortDag(datoer[0])
        : `${kortDag(datoer[0])} – ${kortDag(datoer[datoer.length - 1])}`;

  function neste() {
    const rekke = utlagt.flatMap((d) => d.rader.map((r) => r.elevId));
    const i = valgt ? rekke.indexOf(valgt) : -1;
    const ny = rekke
      .slice(i + 1)
      .find((id) => plan!.samtale.get(id)?.motte !== false);
    // Siste samtale: gratulerer før oppsummeringen (31.4).
    if (ny) setValgt(ny);
    else setFerdig(true);
  }

  async function kopierTidsplan() {
    // Bare navn og tider. Aldri notater, mål eller ønsker.
    const dagene = utlagt.map((d) => ({
      dato: d.dag.dato,
      lunsj: d.lunsj,
      rader: d.rader.map((r) => ({
        navn: navn.get(r.elevId) ?? "",
        tema: null,
        fra: r.fra,
        til: r.til,
        motte: plan!.samtale.get(r.elevId)?.motte !== false,
      })),
    }));
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([somTeamsHtml(dagene, false)], {
          type: "text/html",
        }),
        "text/plain": new Blob([somMarkdown(dagene, false)], {
          type: "text/plain",
        }),
      }),
    ]);
    setKopiert(true);
    window.setTimeout(() => setKopiert(false), 1500);
  }

  const valgtSamtale = valgt ? plan.samtale.get(valgt) : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/*
        Samme topp som muntlig (41.6, lerretet UnslopMentorPlanlegg): sti,
        tittel, én meta-linje, «n av m holdt», Kopier tidsplan og ⋯; fanene
        under.
      */}
      <header className="shrink-0 border-b border-linje-svak px-8 pt-4">
        <Sti
          deler={[
            {
              tekst: "Vurderinger og samtaler",
              onKlikk: () => ark.gaTil("vurderinger"),
            },
            { tekst: klasse ?? MENTORORD.gruppe },
          ]}
        />
        <div className="mt-1.5 flex items-center gap-4">
          <span className="flex min-w-0 items-center gap-2.5 text-[calc(22px*var(--tekst-skala))] font-medium tracking-[-.01em]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] bg-aksent" />
            <Redigerbartnavn
              verdi={runde.navn}
              klasse="min-w-0 truncate"
              tittel="Klikk for å endre navnet"
              onLagre={async (n) => {
                await endreRunde(runde.id, { navn: n });
                await last();
              }}
            />
          </span>
          <span className="flex-1" />
          <span className="text-liten tabular-nums text-blekk-svak">
            {antHoldt} av {elever.length} holdt
          </span>
          <Knapp
            tittel="Bare navn og tider"
            disabled={!plan.harPlan}
            onClick={() => void kopierTidsplan()}
          >
            {kopiert ? "Kopiert ✓" : "Kopier tidsplan til Teams"}
          </Knapp>
          <Slettmeny
            tekst="Slett runden…"
            under="Notatene og målene blir stående på elevene"
            onSlett={async () => {
              if (await slettRundeMedSporsmal(runde)) onLukk();
            }}
          />
        </div>
        <p className="mt-1 text-[calc(14px*var(--tekst-skala))] text-blekk-dempet">
          {[
            `${MENTORORD.gruppe} ${klasse ?? ""}`.trim(),
            `${min} min per samtale`,
            spenn,
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
        <div className="mt-3">
          <Bryter
            verdi={modus}
            settVerdi={(m) => setModus(m as Modus)}
            valg={[
              { id: "plan", navn: "Planlegg" },
              { id: "gj", navn: "Gjennomfør" },
              { id: "not", navn: "Notater" },
              { id: "sum", navn: "Oppsummering" },
            ]}
          />
        </div>
      </header>

      {modus === "not" && (
        <Notater
          skolearId={skolearId}
          runder={runder}
          rundeId={rundeId}
          elever={elever}
          onApneElev={onApneElev}
          onNyRunde={() =>
            void opprettRunde(
              skolearId,
              rundenavn(iDag(), MENTORORD.samtaler),
            ).then((id) => ark.apneRunde(id))
          }
        />
      )}
      <div
        className={`grid min-h-0 flex-1 grid-cols-[minmax(0,480px)_minmax(0,1fr)] gap-10 px-8 pt-4 ${
          modus === "not" ? "hidden" : ""
        }`}
      >
        <div className="min-h-0 overflow-auto pb-5">
          <Tidsplanliste
            utlagt={utlagt}
            navn={navn}
            min={min}
            pause={pause}
            kanDra={modus === "plan" && plan.harPlan}
            valgt={modus === "gj" ? valgt : null}
            rad={(id) => {
              const s = plan.samtale.get(id);
              const borte = s?.motte === false;
              const h = holdt(id);
              return {
                under: borte
                  ? "møtte ikke"
                  : s && detaljer.get(s.id)?.medForesatt
                    ? "med foresatt"
                    : "eleven alene",
                merke: h ? "✓" : null,
                fylt: h,
                borte,
              };
            }}
            onVelg={(id) => {
              setFerdig(false);
              setValgt(id);
              if (modus !== "gj") setModus("gj");
            }}
            onFlytt={(rekke) => void lagrePlan(rekke, () => null)}
          />
          {plan.harPlan && utenTid.length > 0 && (
            <section className="mt-4 rounded-vanlig bg-[color-mix(in_srgb,var(--color-lys-rod)_7%,var(--color-ark))] px-3 pb-2 pt-3">
              <div className="flex flex-wrap items-center gap-3 pb-2 text-[calc(14px*var(--tekst-skala))]">
                <span>
                  {utenTid.length}{" "}
                  {utenTid.length === 1 ? "elev har" : "elever har"} ikke fått
                  tid ennå
                </span>
                <Knapp
                  onClick={() =>
                    void mentoroppsett({
                      runde,
                      dager,
                      elever,
                      plan,
                      min,
                      pause,
                      lagrePlan,
                      last,
                      skolearId,
                    }).nyDag()
                  }
                >
                  Legg til dag
                </Knapp>
              </div>
              {utenTid.map((id) => (
                <div
                  key={id}
                  className="flex h-11 items-center gap-3 border-t border-[color-mix(in_srgb,var(--color-lys-rod)_18%,transparent)] pl-[118px] text-[calc(14px*var(--tekst-skala))]"
                >
                  <Elevfoto elevId={id} storrelse={28} navn={navn.get(id)} />
                  {navn.get(id)}
                </div>
              ))}
            </section>
          )}
        </div>
        <div className="min-h-0 overflow-auto pb-5">
          {modus === "plan" && (
            <Planlegg
              runde={runde}
              dager={dager}
              elever={elever}
              plan={plan}
              min={min}
              pause={pause}
              lagrePlan={lagrePlan}
              last={last}
              skolearId={skolearId}
              klasse={klasse}
            />
          )}
          {modus === "gj" && ferdig && (
            <Ferdigkort
              {...(() => {
                // Samme telling som «n av m holdt» øverst; den som nettopp
                // var inne, regnes med selv om tida ikke er helt ute.
                const s = elever
                  .map((e) => ({ e, x: plan.samtale.get(e.elevId) }))
                  .filter((y) => !!y.x);
                const ok = s.filter(
                  (y) =>
                    y.x!.motte && (holdt(y.e.elevId) || y.e.elevId === valgt),
                );
                const ikke = s.filter((y) => !y.x!.motte).length;
                const alle = ok.length + ikke === s.length;
                return {
                  tittel: alle
                    ? `Alle ${MENTORORD.samtalerSmaa} er holdt`
                    : "Du er gjennom tidsplanen",
                  linje: alle
                    ? ferdiglinje({
                        holdt: ok.length,
                        motteIkke: ikke,
                        medForesatt: ok.filter(
                          (y) => detaljer.get(y.x!.id)?.medForesatt,
                        ).length,
                      })
                    : `${ok.length} av ${s.length} holdt, resten har ikke vært ennå`,
                };
              })()}
              hoved="Se oppsummeringen"
              onHoved={() => {
                setFerdig(false);
                setModus("sum");
              }}
              onTilbake={() => setFerdig(false)}
            />
          )}
          {modus === "gj" && !ferdig && valgt && valgtSamtale && (
            <Gjennomfor
              key={valgt}
              skolearId={skolearId}
              runde={runde}
              elev={elever.find((e) => e.elevId === valgt)!}
              elever={elever}
              samtaleId={valgtSamtale.id}
              motte={valgtSamtale.motte}
              detaljer={detaljer.get(valgtSamtale.id)}
              dag={utlagt.find((d) => d.rader.some((r) => r.elevId === valgt))}
              naa={naa}
              onNeste={neste}
              onApneElev={() => onApneElev(valgt)}
              last={last}
            />
          )}
          {modus === "gj" && !ferdig && !valgtSamtale && (
            <p className="mt-10 text-center text-brod text-blekk-dempet">
              Ingen tidsplan ennå. Sett den opp under Planlegg.
            </p>
          )}
          {modus === "sum" && (
            <Oppsummering
              utlagt={utlagt}
              navn={navn}
              plan={plan}
              detaljer={detaljer}
              holdt={holdt}
            />
          )}
        </div>
      </div>
      {/* Personvernet én gang, nederst (41.6). */}
      <p className="shrink-0 border-t border-linje-svak px-8 py-2.5 text-[calc(13px*var(--tekst-skala))] text-blekk-svak">
        {MENTORORD.samtaler} er ikke vurderinger. Notatene er bare dine og vises
        aldri i fagene, i eksport eller i kalenderen. Kalenderen får bare
        fornavn og klokkeslett.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- planlegg

function Planlegg({
  runde,
  dager,
  elever,
  plan,
  min,
  pause,
  lagrePlan,
  last,
  skolearId,
  klasse,
}: {
  runde: Samtalerunde;
  dager: Samtaledag[];
  elever: Mentorelev[];
  plan: Lesttidsplan;
  min: number;
  pause: number;
  lagrePlan: ReturnType<typeof useLagrePlan>;
  last: () => Promise<void>;
  skolearId: string;
  klasse: string | null;
}) {
  const [guide, setGuide] = useState(runde.guide);
  const venter = useRef<number | null>(null);
  function endreGuide(ny: string[]) {
    setGuide(ny);
    if (venter.current !== null) window.clearTimeout(venter.current);
    venter.current = window.setTimeout(() => {
      venter.current = null;
      void endreRunde(runde.id, { guide: ny });
    }, 500);
  }
  // Samme handlinger som muntlig vurdering (41.6), uten karakter og økter.
  const h = mentoroppsett({
    runde,
    dager,
    elever,
    plan,
    min,
    pause,
    lagrePlan,
    last,
    skolearId,
  });
  const fornavn = new Map(elever.map((e) => [e.elevId, e.fornavn]));
  const ider = plan.rekke;
  const alfabetisk = ider.every(
    (id, i) =>
      i === 0 ||
      (fornavn.get(ider[i - 1]) ?? "").localeCompare(
        fornavn.get(id) ?? "",
        "nb",
      ) <= 0,
  );
  const del = "mb-6 border-b border-linje-svak pb-6";
  const tittel = "mb-3 font-semibold";

  return (
    <div className="max-w-[620px] text-[calc(14px*var(--tekst-skala))]">
      <section className={del}>
        <h3 className={tittel}>Når</h3>
        {dager.map((d) => (
          <div
            key={d.id}
            className="flex h-11 items-center gap-3 border-b border-linje-svak"
          >
            <span className="min-w-0 flex-1 truncate">
              <Klikkbar
                liten
                tekst={
                  d.dato ? (
                    <span className="inline-block font-medium first-letter:uppercase">
                      {oktdato(d.dato)}
                    </span>
                  ) : (
                    "Uten dato"
                  )
                }
              >
                <Dagmeny d={d} endreDag={h.endreDag} fjernDag={h.fjernDag} />
              </Klikkbar>
              <span className="ml-3 inline-flex items-center gap-1.5 tabular-nums">
                <input
                  type="time"
                  defaultValue={d.fra}
                  key={`f${d.fra}`}
                  aria-label="Fra"
                  onBlur={(e) =>
                    e.target.value &&
                    e.target.value !== d.fra &&
                    void h.endreDag(d.id, { fra: e.target.value })
                  }
                  className="felt !h-9 w-[88px] !px-2"
                />
                –
                <input
                  type="time"
                  defaultValue={tilMin(d.til) > tilMin(d.fra) ? d.til : ""}
                  key={`t${d.til}`}
                  aria-label="Til"
                  onBlur={async (e) => {
                    const til = e.target.value || d.fra;
                    if (til === d.til) return;
                    await endreSamtaledag(d.id, { til });
                    await lagrePlan(
                      plan.rekke,
                      () => null,
                      tilTidsplandager(
                        dager.map((x) => (x.id === d.id ? { ...x, til } : x)),
                      ),
                    );
                  }}
                  className="felt !h-9 w-[88px] !px-2"
                />
              </span>
            </span>
            <span className="tabular-nums text-blekk-dempet">
              {(() => {
                const n = plan.harPlan
                  ? (leggUtMedSlutt(
                      plan.rekke,
                      tilTidsplandager(dager),
                      min,
                      pause,
                    ).dager.find((x) => x.dag.id === d.id)?.rader.length ?? 0)
                  : 0;
                return `${n} ${n === 1 ? "samtale" : "samtaler"}`;
              })()}
            </span>
            <button
              onClick={() => void h.fjernDag(d.id)}
              aria-label="Fjern dagen"
              title="Fjern dagen"
              className="grid h-7 w-7 place-items-center rounded text-blekk-svak hover:bg-flate hover:text-blekk"
            >
              ×
            </button>
          </div>
        ))}
        <button
          onClick={() => void h.nyDag()}
          className="mt-2 text-aksent hover:underline"
        >
          + Legg til dag
        </button>
        {dager.length === 0 && (
          <p className="mt-2 text-[13px] text-blekk-svak">
            {elever.length === 0
              ? `Du har ingen ${MENTORORD.elever} ennå. Kryss dem av under Elever.`
              : `Legg til en dag, så legges de ${elever.length} ${MENTORORD.elevene} ut med tider.`}
          </p>
        )}
        <p className="mt-4 leading-[2.4]">
          Samtalene varer
          <Setningsfelt
            etikett="Minutter per samtale"
            verdi={min}
            enhet="min"
            settVerdi={(v) =>
              v && v > 0 && void h.settTider(Math.round(v), pause)
            }
          />
          med
          <Setningsfelt
            etikett="Pause mellom, minutter"
            verdi={pause}
            enhet="min"
            settVerdi={(v) =>
              void h.settTider(min, Math.max(0, Math.round(v ?? 0)))
            }
          />
          pause mellom.
          {dager.length > 0 &&
            (h.lunsjFra ? (
              <>
                <span className="ml-2 inline-flex items-center gap-2">
                  Lunsj
                  <Steg
                    verdi={h.lunsjFra}
                    onMinus={() =>
                      void h.settLunsj(
                        tilKlokke(tilMin(h.lunsjFra!) - 5),
                        h.lunsjMin,
                      )
                    }
                    onPluss={() =>
                      void h.settLunsj(
                        tilKlokke(tilMin(h.lunsjFra!) + 5),
                        h.lunsjMin,
                      )
                    }
                  />
                  <Steg
                    verdi={`${h.lunsjMin} min`}
                    minus={h.lunsjMin > 5}
                    onMinus={() =>
                      void h.settLunsj(h.lunsjFra, Math.max(5, h.lunsjMin - 5))
                    }
                    onPluss={() => void h.settLunsj(h.lunsjFra, h.lunsjMin + 5)}
                  />
                </span>
                <button
                  onClick={() => void h.settLunsj(null, h.lunsjMin)}
                  className="ml-1 text-[13px] text-blekk-svak hover:text-feil"
                >
                  Ingen lunsj
                </button>
              </>
            ) : (
              <button
                onClick={() => void h.settLunsj("11:30", 30)}
                className="ml-2 text-aksent hover:underline"
              >
                + Lunsj
              </button>
            ))}
        </p>
      </section>

      <section className={del}>
        <h3 className={tittel}>Hvem</h3>
        <p>
          {`${MENTORORD.gruppe} ${klasse ?? ""}`.trim()}, {elever.length}{" "}
          {elever.length === 1 ? "elev" : "elever"}
        </p>
        <p className="mt-1 text-[13px] text-blekk-svak">
          Merk «med foresatt» på eleven under Gjennomfør.
        </p>
        <div className="mt-3 flex items-center gap-4">
          <span className="text-blekk-dempet">Rekkefølge</span>
          <Bryter
            verdi={alfabetisk ? "alfa" : "trukket"}
            settVerdi={(x) =>
              x === "alfa" ? h.alfabetisk() : h.trekkRekkefolge()
            }
            valg={[
              { id: "alfa", navn: "Alfabetisk" },
              { id: "trukket", navn: "Trukket" },
            ]}
          />
          {!alfabetisk && (
            <button
              onClick={h.trekkRekkefolge}
              className="text-aksent hover:underline"
            >
              Trekk på nytt
            </button>
          )}
        </div>
      </section>

      <section className="mb-6">
        <h3 className={tittel}>
          Samtaleguide
          <span className="ml-2 font-normal text-blekk-dempet">
            gjelder alle samtalene i runden
          </span>
        </h3>
        {guide.map((q, i) => (
          <div
            key={i}
            className="group flex h-10 items-center gap-3 border-b border-linje-svak"
          >
            <span className="w-4 tabular-nums text-blekk-svak">{i + 1}</span>
            <input
              value={q}
              data-guide={i}
              placeholder="Spørsmål"
              onChange={(e) =>
                endreGuide(guide.map((x, j) => (j === i ? e.target.value : x)))
              }
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const ny = [...guide];
                ny.splice(i + 1, 0, "");
                endreGuide(ny);
                window.setTimeout(
                  () =>
                    document
                      .querySelector<HTMLInputElement>(
                        `[data-guide="${i + 1}"]`,
                      )
                      ?.focus(),
                  30,
                );
              }}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-blekk-svakest"
            />
            <button
              onClick={() => endreGuide(guide.filter((_, j) => j !== i))}
              title="Fjern"
              className="px-1 text-blekk-svak opacity-0 hover:text-blekk group-hover:opacity-100"
            >
              ×
            </button>
          </div>
        ))}
        <button
          onClick={() => endreGuide([...guide, ""])}
          className="mt-2 text-aksent hover:underline"
        >
          + Spørsmål
        </button>
      </section>
    </div>
  );
}

// ------------------------------------------------------------- gjennomfør

function Gjennomfor({
  skolearId,
  runde,
  elev,
  samtaleId,
  motte,
  detaljer,
  dag,
  naa,
  onNeste,
  onApneElev,
  last,
}: {
  skolearId: string;
  runde: Samtalerunde;
  elev: Mentorelev;
  elever: Mentorelev[];
  samtaleId: string;
  motte: boolean;
  detaljer: Samtaledetaljer | undefined;
  dag: Utlagtdag | undefined;
  naa: Date;
  onNeste: () => void;
  onApneElev: () => void;
  last: () => Promise<void>;
}) {
  const [stilt, setStilt] = useState(detaljer?.guideStilt ?? []);
  const [foresatt, setForesattState] = useState(detaljer?.medForesatt ?? false);
  const [notat, setNotat] = useState<{
    id: string | null;
    tekst: string;
  } | null>(null);
  const [mal, setMal] = useState<Samtalemal[]>([]);
  const [nyttMal, setNyttMal] = useState<string | null>(null);
  const [onsker, setOnsker] = useState<Onske[]>([]);
  const [oversikt, setOversikt] = useState<Elevoversikt | null>(null);
  const [leggerTil, setLeggerTil] = useState(false);
  const [alleNavn, setAlleNavn] = useState<
    { id: string; fornavn: string; etternavn: string }[]
  >([]);
  useEffect(() => {
    void hentAlleElever().then(setAlleNavn);
  }, []);
  const rad = dag?.rader.find((r) => r.elevId === elev.elevId);

  const lastMal = () => void hentMal(elev.elevId).then(setMal);
  const lastOnsker = () =>
    void hentOnsker().then((o) =>
      setOnsker(o.filter((x) => x.elevId === elev.elevId)),
    );
  useEffect(() => {
    void hentSamtalensNotat(samtaleId).then((n) =>
      setNotat(n ? { id: n.id, tekst: n.tekst } : { id: null, tekst: "" }),
    );
    lastMal();
    lastOnsker();
    void hentElevoversikt(elev.elevId, skolearId).then(setOversikt);
  }, [samtaleId, elev.elevId, skolearId]);

  // Notatet lagres litt etter siste tastetrykk. Første gang lages det, med
  // samtalens id, så det står på elevkortet under møteloggen.
  const venter = useRef<number | null>(null);
  const notatId = useRef<string | null>(null);
  useEffect(() => {
    notatId.current = notat?.id ?? null;
  }, [notat?.id]);
  const siste = useRef<string | null>(null);
  async function lagreNotat(tekst: string) {
    if (notatId.current) await endreElevnotat(notatId.current, { tekst });
    else if (tekst.trim()) {
      notatId.current = await opprettElevnotat(elev.elevId, skolearId, {
        dato: dag?.dag.dato || idag(),
        tekst,
        samtaleId,
      });
    }
  }
  function skrivNotat(t: string) {
    siste.current = t;
    if (venter.current !== null) window.clearTimeout(venter.current);
    venter.current = window.setTimeout(() => {
      venter.current = null;
      void lagreNotat(t);
    }, 700);
  }
  useEffect(
    () => () => {
      if (venter.current !== null && siste.current !== null) {
        window.clearTimeout(venter.current);
        void lagreNotat(siste.current);
      }
    },
    [],
  );

  // ⌘↵ neste elev.
  const fersk = useRef(onNeste);
  fersk.current = onNeste;
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        fersk.current();
      }
    };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  }, []);

  const p = rad && dag ? framdrift(rad, dag.dag.dato, naa) : null;
  const sek = p !== null ? Math.floor(p * (tilMinutter(rad!) * 60)) : 0;
  const { fraForrige, tilNeste } = delMal(mal, samtaleId);
  // Ønskene kan gjelde elever utenfor mentorgruppa (31.2).
  const navn = new Map(
    alleNavn.map((e) => [e.id, `${e.fornavn} ${e.etternavn}`]),
  );

  const lys: Record<string, "g" | "y" | "r" | "o"> = {
    gronn: "g",
    gul: "y",
    rod: "r",
  };

  return (
    <div className="max-w-[1000px]">
      {/* Eleven, tida og hvem som er med; Møtte ikke og Neste elev. */}
      <div className="flex items-center gap-4">
        <button onClick={onApneElev} title="Åpne elevkortet">
          <Elevfoto
            elevId={elev.elevId}
            storrelse={52}
            navn={`${elev.fornavn} ${elev.etternavn}`}
          />
        </button>
        <div className="min-w-0">
          <div className="truncate text-[calc(24px*var(--tekst-skala))] font-medium tracking-[-.01em]">
            {elev.fornavn} {elev.etternavn}
          </div>
          <div className="flex items-center gap-1 text-[calc(14px*var(--tekst-skala))] tabular-nums text-blekk-dempet">
            {!motte
              ? "Møtte ikke"
              : rad
                ? `${rad.fra}–${rad.til}` +
                  (p !== null
                    ? `, pågår ${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, "0")}`
                    : "")
                : ""}
            {motte && (
              <>
                ,{" "}
                <button
                  onClick={async () => {
                    const ny = !foresatt;
                    setForesattState(ny);
                    await settForesatt(samtaleId, ny);
                    await last();
                  }}
                  title="Bytt mellom eleven alene og med foresatt"
                  className="rounded hover:text-blekk hover:underline"
                >
                  {foresatt ? "med foresatt" : "eleven alene"}
                </button>
              </>
            )}
          </div>
        </div>
        <span className="flex-1" />
        <button
          onClick={async () => {
            await settMotte(samtaleId, !motte);
            varsleVurderinger();
            await last();
            if (motte) onNeste();
          }}
          className="h-9 rounded-vanlig px-3 text-brod text-blekk-dempet hover:bg-flate hover:text-blekk"
        >
          {motte ? "Møtte ikke" : "Møtte likevel"}
        </button>
        <button
          onClick={onNeste}
          className="flex h-9 items-center gap-2 rounded-vanlig bg-aksent px-3.5 text-brod font-medium text-ark hover:bg-aksent-mork"
        >
          Neste elev
          <span className="text-[12px] opacity-70">{visTast("⌘↵")}</span>
        </button>
      </div>
      {p !== null && (
        <div className="mt-3 h-1 overflow-hidden rounded-[2px] bg-flate">
          <span
            className="block h-full bg-aksent/70 transition-[width] duration-1000 ease-linear"
            style={{ width: `${Math.round(p * 100)}%` }}
          />
        </div>
      )}

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_260px] gap-10 text-[calc(14px*var(--tekst-skala))]">
        <div className="min-w-0">
          <section className="mb-6">
            <Overskrift>
              Mål fra forrige gang
              {fraForrige[0]?.dato && (
                <span className="ml-2 font-normal text-blekk-dempet">
                  samtalen {kortDato(fraForrige[0].dato)}
                </span>
              )}
            </Overskrift>
            {fraForrige.length === 0 && (
              <p className="text-blekk-svak">Ingen mål fra før.</p>
            )}
            {fraForrige.map((m) => (
              <Mal
                key={m.id}
                mal={m}
                onStatus={async (st) => {
                  await settMalstatus(m.id, st);
                  lastMal();
                }}
              />
            ))}
          </section>

          <section className="mb-6">
            <Overskrift>Samtaleguide</Overskrift>
            {runde.guide
              .map((q, i) => [q, i] as const)
              .filter(([q]) => q.trim())
              .map(([q, i]) => {
                const pa = stilt.includes(i);
                return (
                  <button
                    key={i}
                    onClick={async () => {
                      const ny = pa
                        ? stilt.filter((x) => x !== i)
                        : [...stilt, i];
                      setStilt(ny);
                      await settGuideStilt(samtaleId, ny);
                    }}
                    title={pa ? "Stilt" : "Klikk når spørsmålet er stilt"}
                    className={`flex w-full items-baseline gap-2.5 py-1 text-left leading-snug transition-colors duration-200 ${
                      pa ? "text-blekk-svak line-through" : ""
                    }`}
                  >
                    {q}
                  </button>
                );
              })}
          </section>

          <section className="mb-6">
            <Overskrift>Notat</Overskrift>
            {notat && (
              <div className="felt !h-auto py-2">
                <Notat
                  verdi={notat.tekst}
                  onEndre={skrivNotat}
                  minHoyde={120}
                  plassholder="Skriv mens dere snakker …"
                />
              </div>
            )}
          </section>

          <section>
            <Overskrift>Mål til neste gang</Overskrift>
            {tilNeste.map((m) => (
              <div
                key={m.id}
                className="group flex items-center gap-2 border-b border-linje-svak py-2"
              >
                <span className="flex-1">{m.tekst}</span>
                <button
                  onClick={async () => {
                    await slettMal(m.id);
                    lastMal();
                  }}
                  title="Fjern"
                  className="px-1 text-blekk-svak opacity-0 hover:text-blekk group-hover:opacity-100"
                >
                  ×
                </button>
              </div>
            ))}
            <input
              value={nyttMal ?? ""}
              onChange={(e) => setNyttMal(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setNyttMal(null);
                }
                if (e.key === "Enter" && nyttMal?.trim()) {
                  await leggTilMal(elev.elevId, samtaleId, nyttMal.trim());
                  setNyttMal("");
                  lastMal();
                }
              }}
              placeholder="Nytt mål, trykk ↵"
              className="felt mt-2 w-full"
            />
          </section>
        </div>

        <div className="flex flex-col gap-6">
          {oversikt && (
            <section>
              <Overskrift>Oversikt</Overskrift>
              <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-y-2">
                <span className="text-blekk-dempet">Fravær</span>
                <span>
                  {oversikt.fravaer} {oversikt.fravaer === 1 ? "økt" : "økter"}{" "}
                  i dine fag
                </span>
                {oversikt.innsats.map((x) => (
                  <Fragment key={x.fagKode}>
                    <span className="text-blekk-dempet">Innsats</span>
                    <span className="flex items-center gap-1.5">
                      <span className="mr-1">{x.fagKode}</span>
                      {x.farger.map((f, k) => (
                        <Skarprikk
                          key={k}
                          slag={(f && lys[f]) || "o"}
                          storrelse={10}
                        />
                      ))}
                    </span>
                  </Fragment>
                ))}
                <span className="text-blekk-dempet">Frister</span>
                <span>
                  {oversikt.ikkeLevert === 0
                    ? "alt levert"
                    : `${oversikt.ikkeLevert} ikke levert`}
                </span>
              </div>
            </section>
          )}
          <section>
            <Overskrift>Trives med</Overskrift>
            {onsker.length > 0 && (
              <p>
                {onsker.map((o, k) => (
                  <span key={o.id} className="group">
                    {navn.get(o.onskerElevId) ?? "Elev"}
                    <button
                      onClick={async () => {
                        await fjernOnske(o.id);
                        lastOnsker();
                      }}
                      title="Fjern"
                      className="px-0.5 text-blekk-svak opacity-0 hover:text-blekk group-hover:opacity-100"
                    >
                      ×
                    </button>
                    {k < onsker.length - 1 ? ", " : ""}
                  </span>
                ))}
              </p>
            )}
            {leggerTil ? (
              <div className="mt-2">
                {/* Alle elevene, på tvers av klasser og fag (31.2). */}
                <Elevsok
                  skolearId={skolearId}
                  startApen
                  onLukk={() => setLeggerTil(false)}
                  utenom={
                    new Set([elev.elevId, ...onsker.map((o) => o.onskerElevId)])
                  }
                  onVelg={async (id) => {
                    await leggTilOnske(elev.elevId, id, "samtale", samtaleId);
                    setLeggerTil(false);
                    lastOnsker();
                    void hentAlleElever().then(setAlleNavn);
                  }}
                />
              </div>
            ) : (
              <button
                onClick={() => setLeggerTil(true)}
                className="mt-1 text-aksent hover:underline"
              >
                Legg til
              </button>
            )}
            <p className="mt-1 text-[13px] text-blekk-svak">
              Lagres på elevkortet og brukes i Plasser og grupper.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function tilMinutter(r: { fra: string; til: string }): number {
  const m = (k: string) => Number(k.slice(0, 2)) * 60 + Number(k.slice(3, 5));
  return m(r.til) - m(r.fra);
}

function kortDato(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return `${d.getDate()}.${d.getMonth() + 1}`;
}

/** Et mål fra forrige gang: teksten, og Nådd / Pågår / Ikke nådd (41.6). */
function Mal({
  mal,
  onStatus,
}: {
  mal: Samtalemal;
  onStatus: (s: Malstatus | null) => void;
}) {
  const na = malstatus(mal);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-linje-svak py-2">
      <span
        className={`min-w-0 flex-1 ${na === "nadd" ? "text-blekk-dempet" : ""}`}
      >
        {mal.tekst}
      </span>
      <span className="flex gap-1">
        {(
          [
            ["nadd", "Nådd"],
            ["pagar", "Pågår"],
            ["ikke", "Ikke nådd"],
          ] as const
        ).map(([id, tekst]) => (
          <button
            key={id}
            aria-pressed={na === id}
            onClick={() => onStatus(na === id ? null : id)}
            className={`h-8 rounded-vanlig px-2.5 text-[calc(13px*var(--tekst-skala))] ${
              na === id
                ? "bg-valgt font-medium text-aksent"
                : "text-blekk-dempet hover:bg-flate hover:text-blekk"
            }`}
          >
            {tekst}
          </button>
        ))}
      </span>
    </div>
  );
}

function Overskrift({
  children,
  ingenMarg,
}: {
  children: React.ReactNode;
  ingenMarg?: boolean;
}) {
  return (
    <div
      className={`text-[calc(14px*var(--tekst-skala))] font-semibold text-blekk ${
        ingenMarg ? "" : "mb-2"
      }`}
    >
      {children}
    </div>
  );
}

// ----------------------------------------------------------- oppsummering

function Oppsummering({
  utlagt,
  navn,
  plan,
  detaljer,
  holdt,
}: {
  utlagt: Utlagtdag[];
  navn: Map<string, string>;
  plan: Lesttidsplan;
  detaljer: Map<string, Samtaledetaljer>;
  holdt: (elevId: string) => boolean;
}) {
  const [mal, setMal] = useState<Map<string, Samtalemal[]>>(new Map());
  useEffect(() => {
    const ider = utlagt.flatMap((d) => d.rader.map((r) => r.elevId));
    void Promise.all(ider.map((id) => hentMal(id))).then((alle) =>
      setMal(new Map(ider.map((id, i) => [id, alle[i]]))),
    );
  }, [utlagt]);
  return (
    <div>
      <div className="mb-2 text-[calc(13px*var(--tekst-skala))] font-semibold text-blekk">
        Oppsummering
      </div>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="text-left text-liten text-blekk-svak">
            <th className="py-1.5 pr-3 font-normal">Elev</th>
            <th className="py-1.5 pr-3 font-normal">Tid</th>
            <th className="py-1.5 pr-3 font-normal">Status</th>
            <th className="py-1.5 font-normal">Til neste gang</th>
          </tr>
        </thead>
        <tbody>
          {utlagt.flatMap((d) =>
            d.rader.map((r) => {
              const s = plan.samtale.get(r.elevId);
              const til = s
                ? (mal.get(r.elevId) ?? []).filter((m) => m.samtaleId === s.id)
                : [];
              return (
                <tr
                  key={r.elevId}
                  className="border-t border-linje-svak align-top"
                >
                  <td className="whitespace-nowrap py-2 pr-3">
                    {navn.get(r.elevId)}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-blekk-dempet">
                    {d.dag.dato ? kortDag(d.dag.dato) : ""} {r.fra}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 text-blekk-dempet">
                    {s?.motte === false
                      ? "møtte ikke"
                      : holdt(r.elevId)
                        ? s && detaljer.get(s.id)?.medForesatt
                          ? "holdt, med foresatt"
                          : "holdt"
                        : "ikke ennå"}
                  </td>
                  <td className="py-2 text-blekk-dempet">
                    {til.map((m) => m.tekst).join(", ")}
                  </td>
                </tr>
              );
            }),
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Handlingene i mentortidsplanen: dager, tider, lunsj og rekkefølge. */
function mentoroppsett(a: {
  runde: Samtalerunde;
  dager: Samtaledag[];
  elever: Mentorelev[];
  plan: Lesttidsplan;
  min: number;
  pause: number;
  lagrePlan: ReturnType<typeof useLagrePlan>;
  last: () => Promise<void>;
  skolearId: string;
}) {
  return usePlanoppsett({
    kilde: {
      dager: a.dager,
      elever: a.elever,
      rekke: a.plan.rekke,
      harPlan: a.plan.harPlan,
      min: a.min,
      pause: a.pause,
      tema: () => null,
    },
    lagrePlan: a.lagrePlan,
    last: a.last,
    // En ny dag går fra start til tre timer og et kvarter etter, så den
    // har en slutt (41.6). Tida kan endres i Når.
    sluttFor: (fra) => tilKlokke(tilMin(fra) + 195),
    opprettDag: (d) =>
      opprettSamtaledag(a.skolearId, {
        skolearFagId: null,
        samtalerundeId: a.runde.id,
        til: d.fra,
        ...d,
      }),
    settTider: (m, p) => endreRunde(a.runde.id, { samtaleMin: m, pauseMin: p }),
    // Neste skoledag: en dag lagt på i dag står som holdt så fort klokka
    // har passert tidene.
    standardDato: plussDag(iDag()),
  });
}
