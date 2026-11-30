import { useCallback, useEffect, useMemo, useState } from "react";
import {
  hentSkalaverdier,
  hentVurderingElever,
  type Vurdering,
  type VurderingElev,
} from "../../data/vurderinger";
import {
  hentSamtaledager,
  medlemmerAv,
  type Samtale,
  type Samtaledag,
} from "../../data/samtale";
import {
  hentMuntlig,
  hentMuntligResultater,
  hentOppgavekort,
  type Muntligoppsett,
  type Muntligresultat,
  type Oppgavekort,
} from "../../data/muntlig";
import {
  dagrekkefolge,
  flyttMedlem,
  iGrupper,
  lesTidsplan,
  leggUtTidsplan,
  oppsummering,
  type Tidsplandag,
} from "../../data/tidsplan";
import { lyttVurderinger, varsleVurderinger } from "../../data/endringer";
import type { Skalaverdi } from "../../skala";
import { Knapp } from "../../ui/felles";
import { Vurderingstopp } from "./Topp";
import { Tidsplanliste } from "../tidsplan/Tidsplanliste";
import { useLagrePlan } from "../tidsplan/bruk";
import { Ferdigkort, ferdiglinje } from "../tidsplan/Ferdigkort";
import { Planlegg } from "./Planlegg";
import { Gjennomfor } from "./Gjennomfor";
import { GjennomforGruppe } from "./GjennomforGruppe";
import { Resultater } from "./Resultater";
import { kopierTidsplan } from "./eksport";
import { Slettmeny, slettVurderingMedSporsmal } from "../Slettmeny";

export type Modus = "plan" | "gj" | "res";

/** Alt arket vet om vurderingen, samlet så fanene kan dele det. */
export type Muntligdata = {
  vurdering: Vurdering;
  skolearId: string;
  oppsett: Muntligoppsett;
  kort: Oppgavekort[];
  elever: VurderingElev[];
  dager: Samtaledag[];
  /** elev → samtalen (den der eleven møtte, om det finnes flere) */
  samtale: Map<string, Samtale>;
  resultater: Map<string, Muntligresultat>;
  verdier: Skalaverdi[];
  /**
   * rekkefølgen i tidsplanen: plasser. En plass er en elev-id, eller en
   * gruppe (34.2, `medlemmerAv`).
   */
  rekke: string[];
  harPlan: boolean;
};

/**
 * Muntlig vurdering (ARBEIDSLISTE 28.1, lerretet MuntligVurdering): tre
 * faner over samme tidsplan. Planlegg setter opp dager, tider, oppgaver og
 * rubrikk; Gjennomfør er samtalen, elev for elev; Resultater er tabellen
 * etterpå. Tidsplanen står til venstre hele tida.
 */
export function MuntligArk({
  sti,
  vurdering,
  skolearId,
  onApneElev,
  onLukk,
  onEndret,
}: {
  /** stien øverst: «Vurderinger og samtaler / HIS3» (39.1) */
  sti?: React.ReactNode;
  vurdering: Vurdering;
  skolearId: string;
  onApneElev: (elevId: string) => void;
  onLukk: () => void;
  onEndret: () => void;
}) {
  const [data, setData] = useState<Muntligdata | null>(null);
  const [modus, setModus] = useState<Modus | null>(null);
  const [valgt, setValgt] = useState<string | null>(null);
  const [kopiert, setKopiert] = useState(false);

  const last = useCallback(async () => {
    const [oppsett, kort, elever, alleDager, resultater, verdier] =
      await Promise.all([
        hentMuntlig(vurdering.id),
        hentOppgavekort(vurdering.id),
        hentVurderingElever(vurdering.id, vurdering.skolearFagId),
        hentSamtaledager(skolearId),
        hentMuntligResultater(vurdering.id),
        hentSkalaverdier(vurdering.skalaId),
      ]);
    const dager = alleDager
      .filter((d) => d.vurderingId === vurdering.id)
      .sort(dagrekkefolge);
    const plan = await lesTidsplan(dager, elever, true);
    // En tidsplan som er trukket i samtaletrekkeren, har sine egne tider.
    // De gjelder til noe settes her.
    if (!oppsett.egneTider && plan.tider) {
      oppsett.samtaleMin = plan.tider.minutter;
      oppsett.pauseMin = plan.tider.pause;
    }
    setData({
      vurdering,
      skolearId,
      oppsett,
      kort,
      elever,
      dager,
      samtale: plan.samtale,
      resultater,
      verdier,
      // Før planen er skrevet første gang, står elevene én og én; i
      // grupper deles de med en gang, så tidsplanen viser det som gjelder.
      rekke:
        !plan.harPlan && oppsett.gruppe > 1
          ? iGrupper(plan.rekke, oppsett.gruppe)
          : plan.rekke,
      harPlan: plan.harPlan,
    });
  }, [vurdering, skolearId]);

  useEffect(() => {
    void last();
  }, [last]);
  useEffect(() => lyttVurderinger(() => void last()), [last]);

  const tpDager: Tidsplandag[] = useMemo(
    () =>
      (data?.dager ?? []).map((d) => ({
        id: d.id,
        dato: d.dato,
        fra: d.fra,
        lunsjFra: d.lunsjFra,
        lunsjMin: d.lunsjMin,
        oktId: d.oktId,
        til: d.til,
      })),
    [data?.dager],
  );
  const utlagt = useMemo(
    () =>
      data
        ? leggUtTidsplan(
            data.rekke,
            tpDager,
            data.oppsett.samtaleMin,
            data.oppsett.pauseMin,
          )
        : [],
    [data, tpDager],
  );

  // Første gang: Gjennomfør når planen finnes og noen står igjen,
  // Resultater når alle er ført, ellers Planlegg.
  const ferdige = data
    ? data.elever.filter(
        (e) =>
          data.resultater.get(e.elevId)?.skalaverdiId ||
          data.samtale.get(e.elevId)?.motte === false,
      ).length
    : 0;
  useEffect(() => {
    if (!data || modus) return;
    setModus(
      !data.harPlan
        ? "plan"
        : ferdige >= data.elever.length && data.elever.length > 0
          ? "res"
          : "gj",
    );
  }, [data, modus, ferdige]);

  // Gjeldende plass: den første der noen verken har karakter eller er
  // borte. En plass er en elev, eller en gruppe som er inne samtidig.
  const venter = useCallback(
    (plass: string) =>
      !!data &&
      medlemmerAv(plass).some(
        (id) =>
          !data.resultater.get(id)?.skalaverdiId &&
          data.samtale.get(id)?.motte !== false,
      ),
    [data],
  );
  const gjeldende = useMemo(() => {
    if (!data) return null;
    for (const d of utlagt)
      for (const r of d.rader) if (venter(r.elevId)) return r.elevId;
    return utlagt[0]?.rader[0]?.elevId ?? null;
  }, [data, utlagt, venter]);
  // Eleven står til du går videre selv: en karakter flytter ikke valget.
  useEffect(() => {
    if (valgt === null && gjeldende) setValgt(gjeldende);
  }, [valgt, gjeldende]);
  // Alle er ført: «Alle samtalene er holdt» (31.4).
  const [ferdig, setFerdig] = useState(false);
  useEffect(() => {
    if (modus !== "gj") setFerdig(false);
  }, [modus]);
  // Deles gruppene på nytt, finnes ikke den valgte plassen lenger.
  const valgtElev = valgt && data?.rekke.includes(valgt) ? valgt : gjeldende;
  // Oppgaven hører til plassen: hele gruppa har den samme.
  const temaFor = (plass: string) =>
    data?.samtale.get(medlemmerAv(plass)[0])?.tema ?? null;

  const lagrePlan = useLagrePlan({
    dager: tpDager,
    min: data?.oppsett.samtaleMin ?? 12,
    pause: data?.oppsett.pauseMin ?? 3,
    vis: (rekke, harPlan) => setData((d) => (d ? { ...d, rekke, harPlan } : d)),
    etter: async () => {
      varsleVurderinger();
      await last();
    },
  });

  if (!data || !modus) return null;
  const v = vurdering;
  const fortsatt = data.elever.length - ferdige;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Vurderingstopp
        vurdering={v}
        sti={sti}
        onEndret={onEndret}
        faner={{
          verdi: modus,
          valg: [
            { id: "plan", navn: "Planlegg" },
            { id: "gj", navn: "Gjennomfør" },
            { id: "res", navn: "Resultater" },
          ],
        }}
        settFane={(m) => setModus(m as Modus)}
        hoyre={
          <>
            <span className="text-liten tabular-nums text-blekk-svak">
              {data.elever.length - fortsatt} av {data.elever.length} ferdig
            </span>
            <Knapp
              disabled={data.dager.length === 0}
              onClick={async () => {
                await kopierTidsplan(data, utlagt);
                setKopiert(true);
                window.setTimeout(() => setKopiert(false), 1500);
              }}
            >
              {kopiert ? "Kopiert ✓" : "Kopier tidsplan til Teams"}
            </Knapp>
            <Slettmeny
              tekst="Slett vurderingen…"
              under={data.harPlan ? "Tidsplanen slettes også" : undefined}
              onSlett={async () => {
                if (!(await slettVurderingMedSporsmal(v))) return;
                onLukk();
                onEndret();
              }}
            />
          </>
        }
      />

      <div
        className={`grid min-h-0 flex-1 ${
          modus === "plan"
            ? // Planlegg (39.3): tidsplanen er hoveddelen, innstillingene
              // står i en smal kolonne til høyre.
              "grid-cols-[minmax(0,1fr)_380px]"
            : // Gruppene trenger plass til navnene ved siden av hverandre.
              `gap-[26px] px-8 pt-4 ${
                data.rekke.some((p) => medlemmerAv(p).length > 1)
                  ? "grid-cols-[400px_minmax(0,1fr)]"
                  : "grid-cols-[340px_minmax(0,1fr)]"
              }`
        }`}
      >
        <div
          className={`min-h-0 overflow-auto ${
            modus === "plan" ? "px-8 pb-10 pt-5" : "pb-5"
          }`}
        >
          {modus === "plan" && (
            <div className="mb-3 flex max-w-[720px] items-baseline gap-3">
              <h2 className="text-[13px] font-semibold">Tidsplan</h2>
              {data.dager.length > 0 && (
                <span className="text-[13px] tabular-nums text-blekk-dempet">
                  {oppsummering(utlagt)}
                </span>
              )}
            </div>
          )}
          <Tidsplanliste
            utlagt={utlagt}
            navn={
              new Map(
                data.elever.map((e) => [
                  e.elevId,
                  `${e.fornavn} ${e.etternavn}`,
                ]),
              )
            }
            min={data.oppsett.samtaleMin}
            pause={data.oppsett.pauseMin}
            kortnavn={
              new Map(
                data.elever.map((e) => [
                  e.elevId,
                  `${e.fornavn} ${e.etternavn.slice(0, 1)}.`,
                ]),
              )
            }
            grupper={
              data.oppsett.gruppe > 1 ||
              data.rekke.some((p) => medlemmerAv(p).length > 1)
            }
            onFlyttMedlem={(elevId, til) =>
              void lagrePlan(flyttMedlem(data.rekke, elevId, til), temaFor)
            }
            // Planen finnes så snart det er dager (39.4).
            kanDra={modus === "plan" && data.dager.length > 0}
            rad={(id) => {
              const s = data.samtale.get(id);
              const r = data.resultater.get(id);
              const kar = r?.skalaverdiId
                ? data.verdier.find((x) => x.id === r.skalaverdiId)
                : undefined;
              const borte = s?.motte === false;
              return {
                under: borte ? "møtte ikke" : (s?.tema ?? ""),
                merke: kar?.kode ?? (borte ? "–" : null),
                fylt: !!kar,
                borte,
              };
            }}
            valgt={modus === "gj" ? valgtElev : null}
            onVelg={(id) => {
              setFerdig(false);
              setValgt(id);
              if (modus === "res") setModus("gj");
            }}
            onFlytt={(rekke) => void lagrePlan(rekke, temaFor)}
          />
        </div>
        <div
          className={`min-h-0 overflow-auto ${
            modus === "plan"
              ? "border-l border-linje-svak px-7 pb-10 pt-5"
              : "pb-5"
          }`}
        >
          {modus === "plan" && (
            <Planlegg
              data={data}
              lagrePlan={lagrePlan}
              last={last}
              onLukk={onLukk}
              onEndret={onEndret}
            />
          )}
          {modus === "gj" && ferdig && (
            <Ferdigkort
              {...(() => {
                const fort = data.elever.filter(
                  (e) => data.resultater.get(e.elevId)?.skalaverdiId,
                ).length;
                const ikke = data.elever.filter(
                  (e) => data.samtale.get(e.elevId)?.motte === false,
                ).length;
                const n = data.elever.length;
                // Alle har karakter eller møtte ikke: da er runden ferdig.
                return fort + ikke >= n
                  ? {
                      tittel: "Alle samtalene er holdt",
                      linje: ferdiglinje({
                        holdt: fort,
                        motteIkke: ikke,
                        karakterer: data.elever
                          .map(
                            (e) => data.resultater.get(e.elevId)?.skalaverdiId,
                          )
                          .map((id) => data.verdier.find((v) => v.id === id))
                          .filter((v): v is NonNullable<typeof v> => !!v),
                      }),
                    }
                  : {
                      tittel: "Du er gjennom tidsplanen",
                      linje: `${fort} av ${n} ført · ${n - fort - ikke} mangler karakter`,
                    };
              })()}
              hoved="Se resultatene"
              onHoved={() => {
                setFerdig(false);
                setModus("res");
              }}
              onTilbake={() => setFerdig(false)}
            />
          )}
          {modus === "gj" &&
            !ferdig &&
            valgtElev &&
            (() => {
              const neste = () => {
                const rekke = utlagt.flatMap((d) =>
                  d.rader.map((r) => r.elevId),
                );
                const i = rekke.indexOf(valgtElev);
                const n = [...rekke.slice(i + 1), ...rekke.slice(0, i)].find(
                  venter,
                );
                // Siste samtale: gratulerer før resultatene (31.4).
                if (n) setValgt(n);
                else setFerdig(true);
              };
              return medlemmerAv(valgtElev).length > 1 ? (
                <GjennomforGruppe
                  key={valgtElev}
                  data={data}
                  utlagt={utlagt}
                  plass={valgtElev}
                  onNeste={neste}
                  onApneElev={onApneElev}
                  last={last}
                />
              ) : (
                <Gjennomfor
                  key={valgtElev}
                  data={data}
                  utlagt={utlagt}
                  elevId={valgtElev}
                  onNeste={neste}
                  onApneElev={onApneElev}
                  last={last}
                />
              );
            })()}
          {modus === "gj" && !ferdig && !valgtElev && (
            <p className="mt-10 text-center text-brod text-blekk-dempet">
              Ingen tidsplan ennå. Sett den opp under Planlegg.
            </p>
          )}
          {modus === "res" && <Resultater data={data} />}
        </div>
      </div>
    </div>
  );
}
