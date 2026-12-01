import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Skarprikk } from "../ui/Skarprikk";
import type { FagIAr } from "../data/fag";
import type { Skolear } from "../data/skolear";
import {
  hentOkter,
  hentOktVurderinger,
  type Okt,
  type OktVurdering,
} from "../data/okter";
import { hentElever, type ElevRad } from "../data/elever";
import {
  hentAllePerioder,
  hentOktmalForFag,
  hentPeriodemal,
  type Periode,
} from "../data/perioder";
import { hentVurderinger, type Vurdering } from "../data/vurderinger";
import { finnFag, type GrepFag } from "../data/grep";
import {
  fravaer,
  fravaersmerke,
  GRENSE,
  glipper,
  hentFravaersgrunnlag,
  hentOktrader,
  rute as tilRute,
  snitt,
  timer,
  type Fagfravaer,
  type Oktrad,
  type Rute,
} from "../data/oktrader";
import {
  fasteTider,
  holdteMinutter,
  kortDag,
  maldekning,
  oppramsing,
  periodestolper,
  tempo,
  tempotekst,
} from "../data/fagside";
import { lytt, lyttOktvisning } from "../data/endringer";
import { useArk } from "../ui/Arkstabel";
import { Elevfoto } from "../ui/Elevfoto";
import { Markdown } from "../ui/Notattekst";
import { Bryter, Fagfirkant } from "../ui/felles";
import { IVerktoylinja } from "../ui/Verktoylinje";

/**
 * Fagsiden — Oversikt i Økter når et fag er valgt (ARBEIDSLISTE 11.2,
 * lerretet «Fagside»). Alt om faget på ett ark: timene mot årstimetallet,
 * hva som kommer, klassen økt for økt, hvem som går godt og hvem som
 * trenger oppfølging, fraværet mot 10 %-grensen, kompetansemålene og
 * øktloggene.
 *
 * Bare visning. Det som endres, endres der det bor: økta, eleven,
 * vurderingen og faget åpnes som ark herfra.
 */
export function Fagoversikt({
  skolear,
  fag,
  onRedigerFag,
}: {
  skolear: Skolear;
  fag: FagIAr;
  /** «Rediger fag» i verktøylinja: fagets innstillinger */
  onRedigerFag: () => void;
}) {
  const ark = useArk();
  const idag = iDag();
  const [okter, setOkter] = useState<Okt[]>([]);
  const [elever, setElever] = useState<ElevRad[]>([]);
  const [rader, setRader] = useState<Oktrad[]>([]);
  const [grunnlag, setGrunnlag] = useState<Map<string, number | null>>(
    new Map(),
  );
  const [perioder, setPerioder] = useState<Periode[]>([]);
  const [periodemal, setPeriodemal] = useState<Map<string, string[]>>(
    new Map(),
  );
  const [oktmal, setOktmal] = useState<Map<string, string[]>>(new Map());
  const [vurderinger, setVurderinger] = useState<Vurdering[]>([]);
  const [oktvurd, setOktvurd] = useState<Map<string, OktVurdering[]>>(
    new Map(),
  );
  const [grep, setGrep] = useState<GrepFag | null>(null);
  // Klassen økt for økt: siste 15 eller hele året (41.3), og alle elevene.
  const [heleAret, setHeleAret] = useState(false);
  const [visAlle, setVisAlle] = useState(false);

  useEffect(() => {
    let avbrutt = false;
    const last = async () => {
      const [o, e, r, g, p, pm, om, v, ov] = await Promise.all([
        hentOkter(skolear.id),
        hentElever(skolear.id),
        hentOktrader(skolear.id),
        hentFravaersgrunnlag(skolear.id),
        hentAllePerioder(skolear.id),
        hentPeriodemal(fag.id),
        hentOktmalForFag(fag.id),
        hentVurderinger(skolear.id),
        hentOktVurderinger(skolear.id),
      ]);
      if (avbrutt) return;
      setOkter(
        o.filter(
          (x) =>
            x.skolearFagId === fag.id &&
            x.dato >= skolear.start &&
            x.dato <= skolear.slutt,
        ),
      );
      setElever(e.filter((x) => x.fagIder.includes(fag.id)));
      setRader(r.filter((x) => x.skolearFagId === fag.id));
      setGrunnlag(g);
      setPerioder(p.filter((x) => x.skolearFagId === fag.id));
      setPeriodemal(pm);
      setOktmal(om);
      setVurderinger(v.filter((x) => x.skolearFagId === fag.id));
      setOktvurd(ov);
    };
    void last();
    const a = lytt(() => void last());
    const b = lyttOktvisning(() => void last());
    return () => {
      avbrutt = true;
      a();
      b();
    };
  }, [skolear.id, skolear.start, skolear.slutt, fag.id]);

  useEffect(() => {
    void finnFag(fag.grepKode ?? fag.fagkode).then(setGrep);
  }, [fag.grepKode, fag.fagkode]);

  // ------------------------------------------------------------ utregninger

  const klasser = useMemo(
    () =>
      [
        ...new Set(elever.map((e) => e.klasseNavn).filter(Boolean) as string[]),
      ].sort((a, b) => a.localeCompare(b, "nb-NO")),
    [elever],
  );
  const tider = useMemo(() => fasteTider(okter, idag), [okter, idag]);
  const holdtMin = holdteMinutter(okter, idag);
  const stolper = useMemo(
    () => periodestolper(okter, perioder, idag),
    [okter, perioder, idag],
  );
  const neste = okter.filter((o) => o.dato >= idag).slice(0, 3);
  const kommende = vurderinger
    .filter((v) => (v.frist ? v.frist >= idag : v.fort < v.elever))
    .sort((a, b) => (a.frist ?? "9999").localeCompare(b.frist ?? "9999"))
    .slice(0, 3);

  // De siste øktene som er holdt, eldst først.
  const avholdte = useMemo(() => {
    const sett = new Map<string, Oktrad>();
    for (const r of rader) if (!sett.has(r.oktId)) sett.set(r.oktId, r);
    return [...sett.values()];
  }, [rader]);

  const perElev = useMemo(() => {
    const kart = new Map<string, Map<string, Rute>>();
    for (const r of rader) {
      const m = kart.get(r.elevId) ?? new Map<string, Rute>();
      m.set(r.oktId, tilRute(r));
      kart.set(r.elevId, m);
    }
    return kart;
  }, [rader]);

  const siste16 = heleAret ? avholdte : avholdte.slice(-15);
  const siste6 = avholdte.slice(-6);

  const heatmap = useMemo(
    () =>
      elever
        .map((e) => {
          const m = perElev.get(e.id);
          const ruter = siste16.map((o) => m?.get(o.oktId) ?? null);
          return {
            elev: e,
            ruter,
            snitt: snitt(ruter.filter(Boolean) as Rute[]),
          };
        })
        .sort(
          (a, b) =>
            (b.snitt ?? -1) - (a.snitt ?? -1) ||
            a.elev.fornavn.localeCompare(b.elev.fornavn, "nb-NO"),
        ),
    [elever, perElev, siste16],
  );

  const naa = useMemo(() => {
    const liste = elever.map((e) => {
      const m = perElev.get(e.id);
      const ruter = siste6
        .map((o) => m?.get(o.oktId))
        .filter(Boolean) as Rute[];
      return { elev: e, ruter, snitt: snitt(ruter) };
    });
    const medSnitt = liste.filter((x) => x.snitt !== null);
    const godt = [...medSnitt]
      .filter((x) => (x.snitt ?? 0) >= 0.75)
      .sort((a, b) => (b.snitt ?? 0) - (a.snitt ?? 0))
      .slice(0, 3);
    const oppfolging = [...medSnitt]
      .filter((x) => (x.snitt ?? 1) < 0.5 || glipper(x.ruter))
      .sort((a, b) => (a.snitt ?? 0) - (b.snitt ?? 0))
      .slice(0, 3);
    return { godt, oppfolging };
  }, [elever, perElev, siste6]);

  const fraver = useMemo(
    () =>
      elever
        .map((e) => ({
          elev: e,
          f:
            fravaer(rader, e.id, grunnlag).find(
              (x) => x.skolearFagId === fag.id,
            ) ?? null,
        }))
        .filter(
          (x): x is { elev: ElevRad; f: Fagfravaer } =>
            !!x.f && x.f.borteMin > 0,
        )
        .sort((a, b) => b.f.borteMin - a.f.borteMin)
        .slice(0, 6),
    [elever, rader, grunnlag, fag.id],
  );
  const grunnlagMin = grunnlag.get(fag.id) ?? null;

  const mal = useMemo(() => {
    if (grep?.kompetansemaal.length) {
      const d = maldekning(
        grep.kompetansemaal.map((k) => k.kode),
        okter,
        periodemal,
        oktmal,
        idag,
      );
      return grep.kompetansemaal.map((k) => ({
        tekst: k.tekst,
        dekning: d.get(k.kode)!,
      }));
    }
    return (fag.kompetansemal ?? "")
      .split("\n")
      .map((l) => l.replace(/^\s*([-*]|\d+[.)])\s*/, "").trim())
      .filter(Boolean)
      .map((tekst) => ({ tekst, dekning: null }));
  }, [grep, okter, periodemal, oktmal, idag, fag.kompetansemal]);

  const logg = useMemo(
    () =>
      okter
        .filter((o) => o.dato <= idag && (o.logg ?? "").trim() !== "")
        .sort((a, b) => b.dato.localeCompare(a.dato))
        .map((o) => ({
          okt: o,
          fordeling: rader
            .filter((r) => r.oktId === o.id)
            .map(tilRute)
            .sort((a, b) => RANG[a] - RANG[b]),
        })),
    [okter, rader, idag],
  );

  // ------------------------------------------------------------------ visning

  const udir = grep?.laereplan
    ? `udir.no/lk20/${grep.laereplan.toLowerCase()}`
    : null;

  const t = fag.arstimetall
    ? tempotekst(
        tempo(holdtMin, fag.arstimetall, skolear.start, skolear.slutt, idag),
      )
    : null;

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <IVerktoylinja>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          <button
            onClick={onRedigerFag}
            className="flex h-8 items-center rounded-vanlig px-3 text-brod text-blekk-dempet hover:text-blekk"
          >
            Innstillinger for faget
          </button>
        </span>
      </IVerktoylinja>
      {/*
        Uten kort (41.3, lerretet UnslopFagoversikt): timer, neste økter og
        kommende vurderinger på én rad med en strek under; så klassen økt for
        økt til venstre og elevene, fraværet og målene til høyre.
      */}
      <div className="mx-auto max-w-6xl px-2 pb-8 pt-1">
        <h1 className="flex items-center gap-3 text-[calc(24px*var(--tekst-skala))] font-medium leading-tight tracking-overskrift">
          <Fagfirkant farge={fag.farge} storrelse={12} />
          {fag.navn}
        </h1>
        <p className="mt-1.5 flex flex-wrap gap-x-10 gap-y-1 text-[calc(14px*var(--tekst-skala))] text-blekk-dempet">
          <span>
            {[
              klasser.length ? oppramsing(klasser) : null,
              `${elever.length} ${elever.length === 1 ? "elev" : "elever"}`,
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
          {(tider || fag.rom) && (
            <span>
              {tider ? tider.charAt(0).toUpperCase() + tider.slice(1) : ""}
              {fag.rom ? `${tider ? " i rom" : "Rom"} ${fag.rom}` : ""}
            </span>
          )}
          {udir && (
            <button
              onClick={() =>
                void import("@tauri-apps/plugin-opener").then((o) =>
                  o.openUrl(`https://www.${udir}`),
                )
              }
              title={`${udir} (åpnes i nettleseren)`}
              className="text-blekk-dempet hover:text-blekk hover:underline"
            >
              Læreplanen hos Udir
            </button>
          )}
        </p>

        <div className="mt-6 grid grid-cols-[1fr_1.3fr_1.3fr] gap-10 border-b border-linje-medium pb-6">
          <Bolk tittel="Timer">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[calc(32px*var(--tekst-skala))] font-light leading-none tracking-[-0.02em] tabular-nums">
                {Math.round(holdtMin / 60)}
              </span>
              <span className="text-[calc(14px*var(--tekst-skala))] text-blekk-dempet">
                {fag.arstimetall ? `av ${fag.arstimetall}` : "timer holdt"}
              </span>
            </p>
            <p
              title={stolper
                .map(
                  (x) =>
                    `${x.navn}: ${timer(x.planlagt * x.holdt)} av ${timer(x.planlagt)}`,
                )
                .join("\n")}
              className={`mt-2 text-[calc(14px*var(--tekst-skala))] ${t?.bak ? "text-varsel" : "text-god"}`}
            >
              {t
                ? t.tekst
                : "Legg inn årstimetall under Innstillinger for faget for å se tempoet."}
            </p>
          </Bolk>

          <Bolk tittel="Neste økter">
            {neste.length === 0 ? (
              <Tom>Ingen planlagte økter igjen.</Tom>
            ) : (
              neste.map((o) => (
                <button
                  key={o.id}
                  onClick={() => ark.apneOkt(o.id)}
                  className="grid w-full grid-cols-[80px_minmax(0,1fr)] gap-2 rounded-vanlig py-[5px] text-left text-[calc(14px*var(--tekst-skala))] hover:bg-flate-svak"
                >
                  <span className="tabular-nums text-blekk-dempet">
                    {kortDag(o.dato)}
                  </span>
                  <span className="truncate">
                    {o.tema ?? (
                      <span className="text-blekk-svak">uten tema</span>
                    )}
                  </span>
                </button>
              ))
            )}
          </Bolk>

          <Bolk tittel="Kommende vurderinger">
            {kommende.length === 0 ? (
              <Tom>Ingen vurderinger med frist framover.</Tom>
            ) : (
              kommende.map((v) => (
                <button
                  key={v.id}
                  onClick={() => ark.apneVurdering(v.id)}
                  className="grid w-full grid-cols-[52px_minmax(0,1fr)] gap-2 rounded-vanlig py-[5px] text-left text-[calc(14px*var(--tekst-skala))] hover:bg-flate-svak"
                >
                  <span className="tabular-nums text-blekk-dempet">
                    {v.frist ? kortDag(v.frist).replace(/^\S+ /, "") : "–"}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate">{v.tittel}</span>
                    <span className="block text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
                      {[v.type ? v.type : null, `${v.fort} av ${v.elever} ført`]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </span>
                </button>
              ))
            )}
          </Bolk>
        </div>

        <div className="mt-6 grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start gap-12">
          <Bolk
            tittel="Klassen økt for økt"
            under="sortert etter snitt"
            hoyre={
              <Bryter
                storrelse="liten"
                verdi={heleAret ? "aret" : "siste"}
                settVerdi={(x: string) => setHeleAret(x === "aret")}
                valg={[
                  { id: "siste", navn: "Siste 15" },
                  { id: "aret", navn: `Hele året, ${avholdte.length}` },
                ]}
              />
            }
          >
            {heatmap.length === 0 || siste16.length === 0 ? (
              <Tom>
                {elever.length === 0
                  ? "Ingen elever i faget ennå."
                  : "Ingen økter er skåret ennå."}
              </Tom>
            ) : (
              <>
                {(visAlle ? heatmap : heatmap.slice(0, 20)).map(
                  ({ elev, ruter }) => (
                    <button
                      key={elev.id}
                      onClick={() =>
                        ark.apneElev(elev.id, {
                          liste: heatmap.map((h) => h.elev.id),
                          startFag: fag.id,
                        })
                      }
                      className="grid h-[30px] w-full grid-cols-[24px_170px_minmax(0,1fr)] items-center gap-x-2.5 rounded-vanlig text-left hover:bg-flate-svak"
                    >
                      <Elevfoto elevId={elev.id} storrelse={24} />
                      <span className="truncate text-[calc(14px*var(--tekst-skala))]">
                        {elev.fornavn} {elev.etternavn}
                      </span>
                      <span className="flex gap-[3px] overflow-hidden">
                        {ruter.map((r, i) => (
                          <span
                            key={i}
                            title={`${kortDag(siste16[i].dato)}${siste16[i].tema ? `, ${siste16[i].tema}` : ""}${r ? `: ${RUTENAVN[r]}` : ""}`}
                          >
                            {/* Ingen rad: eleven var ikke i faget da. */}
                            <Skarprikk
                              slag={r ?? "k"}
                              storrelse={siste16.length > 20 ? 9 : 12}
                            />
                          </span>
                        ))}
                      </span>
                    </button>
                  ),
                )}
                {heatmap.length > 20 && (
                  <button
                    onClick={() => setVisAlle(!visAlle)}
                    className="mt-1 text-[calc(14px*var(--tekst-skala))] text-aksent hover:underline"
                  >
                    {visAlle ? "Vis færre" : `Vis alle ${heatmap.length}`}
                  </button>
                )}
              </>
            )}
          </Bolk>

          <div className="flex flex-col gap-7">
            <Gruppe
              tittel="Trenger oppfølging"
              under="siste 6 økter"
              liste={naa.oppfolging}
            />
            <Gruppe tittel="Går godt" liste={naa.godt} />

            <Bolk
              tittel="Faktisk fravær"
              under={
                grunnlagMin
                  ? `grensen på 10 % er ${timer(grunnlagMin * GRENSE)}`
                  : undefined
              }
            >
              {fraver.length === 0 ? (
                <Tom>Ingen fravær registrert i faget.</Tom>
              ) : (
                fraver.map(({ elev, f }) => (
                  <Fravaerslinje
                    key={elev.id}
                    elev={elev}
                    f={f}
                    onApne={() => ark.apneElev(elev.id, { startFag: fag.id })}
                  />
                ))
              )}
            </Bolk>

            <Bolk
              tittel="Kompetansemål"
              under={
                mal.some((m) => m.dekning)
                  ? `${mal.filter((m) => m.dekning?.status === "dekket").length} av ${mal.length} dekket`
                  : undefined
              }
            >
              {mal.length === 0 ? (
                <Tom>
                  Faget har ingen kompetansemål. Legg inn Udir-kode eller mål
                  under Innstillinger for faget.
                </Tom>
              ) : (
                mal.map((m, i) => {
                  const n = m.dekning?.okter.length ?? 0;
                  return (
                    <div
                      key={i}
                      className="grid grid-cols-[22px_minmax(0,1fr)_72px] items-center gap-x-2.5 border-b border-linje-svak py-2 text-[calc(14px*var(--tekst-skala))] last:border-0"
                    >
                      <span className="tabular-nums text-blekk-svak">
                        {i + 1}
                      </span>
                      <span className="truncate" title={m.tekst}>
                        {m.tekst}
                      </span>
                      <span className="text-[calc(13px*var(--tekst-skala))] tabular-nums text-blekk-dempet">
                        {m.dekning
                          ? n === 0
                            ? "ikke ennå"
                            : `${n} ${n === 1 ? "økt" : "økter"}`
                          : ""}
                      </span>
                    </div>
                  );
                })
              )}
            </Bolk>
          </div>
        </div>

        <div className="mt-10 border-t border-linje-medium pt-6">
          <Bolk
            tittel="Logg"
            under="øktloggene, nyeste først, med fordelingen av skåringene"
          >
            {logg.length === 0 ? (
              <Tom>Ingen øktlogger ennå. De skrives i økta.</Tom>
            ) : (
              logg.map(({ okt, fordeling }) => (
                <div
                  key={okt.id}
                  className="flex gap-4 border-b border-linje-svak py-3 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() => ark.apneOkt(okt.id)}
                      className="flex items-baseline gap-3 text-left hover:underline"
                    >
                      <span className="text-[calc(13px*var(--tekst-skala))] tabular-nums text-blekk-dempet">
                        {kortDag(okt.dato)}
                      </span>
                      <b className="text-[calc(14px*var(--tekst-skala))] font-semibold">
                        {okt.tema ?? "Uten tema"}
                      </b>
                      {(oktvurd.get(okt.id) ?? []).slice(0, 1).map((v) => (
                        <span
                          key={v.id}
                          className="text-[calc(13px*var(--tekst-skala))] font-normal text-blekk-dempet"
                        >
                          {v.tittel}
                        </span>
                      ))}
                    </button>
                    <div className="mt-0.5 text-[calc(14px*var(--tekst-skala))]">
                      <Markdown tekst={okt.logg ?? ""} />
                    </div>
                  </div>
                  <span className="mt-1.5 flex h-2 w-[110px] shrink-0 gap-px">
                    {fordeling.map((r, i) => (
                      <span
                        key={i}
                        className="flex-1 rounded-[1px]"
                        style={{
                          background:
                            r === "t" ? "var(--color-stripe)" : RUTEFARGE[r],
                        }}
                      />
                    ))}
                  </span>
                </div>
              ))
            )}
          </Bolk>
        </div>

        <p className="mt-8 text-[calc(13px*var(--tekst-skala))] text-blekk-svak">
          Fravær regnes fra «ikke i økta». InSchool er fasit.
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------- deler

/** En bolk uten kort rundt (41.3): overskrift, svak forklaring, handling. */
function Bolk({
  tittel,
  under,
  hoyre,
  children,
}: {
  tittel: string;
  under?: string;
  hoyre?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0">
      <div className="mb-2.5 flex items-baseline gap-2">
        <h2 className="text-[calc(14px*var(--tekst-skala))] font-semibold">
          {tittel}
        </h2>
        {under && (
          <span className="text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
            {under}
          </span>
        )}
        {hoyre && <span className="ml-auto">{hoyre}</span>}
      </div>
      {children}
    </section>
  );
}

function Tom({ children }: { children: ReactNode }) {
  return (
    <p className="text-[calc(13px*var(--tekst-skala))] text-blekk-svak">
      {children}
    </p>
  );
}

function Gruppe({
  tittel,
  under,
  liste,
}: {
  tittel: string;
  under?: string;
  liste: { elev: ElevRad; ruter: Rute[] }[];
}) {
  const ark = useArk();
  return (
    <Bolk tittel={tittel} under={under}>
      {liste.length === 0 ? (
        <Tom>Ingen akkurat nå.</Tom>
      ) : (
        liste.map(({ elev, ruter }) => (
          <button
            key={elev.id}
            onClick={() => ark.apneElev(elev.id)}
            className="flex h-[30px] w-full items-center gap-2.5 rounded-vanlig text-left text-[calc(14px*var(--tekst-skala))] hover:bg-flate-svak"
          >
            <Elevfoto elevId={elev.id} storrelse={24} />
            <span className="min-w-0 flex-1 truncate">
              {elev.fornavn} {elev.etternavn}
            </span>
            <span className="flex shrink-0 gap-[3px]">
              {ruter.map((r, i) => (
                <Skarprikk
                  key={i}
                  slag={r}
                  storrelse={11}
                  tittel={RUTENAVN[r]}
                />
              ))}
            </span>
          </button>
        ))
      )}
    </Bolk>
  );
}

function Fravaerslinje({
  elev,
  f,
  onApne,
}: {
  elev: ElevRad;
  f: Fagfravaer;
  onApne: () => void;
}) {
  const merke = fravaersmerke(f.andel);
  const avGrensen = f.andel === null ? 0 : f.andel / GRENSE;
  const farge =
    avGrensen > 1
      ? "var(--color-lys-rod)"
      : avGrensen >= 0.5
        ? "var(--color-lys-gul)"
        : "var(--color-linje-sterk)";
  return (
    <button
      onClick={onApne}
      title={`${f.borte} av ${f.okter} økter, ${timer(f.borteMin)}`}
      className="grid h-[30px] w-full grid-cols-[24px_110px_minmax(0,1fr)_56px_72px] items-center gap-x-2.5 rounded-vanlig text-left text-[calc(14px*var(--tekst-skala))] hover:bg-flate-svak"
    >
      <Elevfoto elevId={elev.id} storrelse={24} />
      <span className="truncate">
        {elev.fornavn} {elev.etternavn.slice(0, 1)}.
      </span>
      <span className="relative h-1 rounded-[2px] bg-flate">
        <span
          className="absolute inset-y-0 left-0 rounded-[3px]"
          style={{
            width: `${Math.min(100, avGrensen * 100)}%`,
            background: farge,
          }}
        />
      </span>
      <span
        className={`text-right tabular-nums ${avGrensen > 1 ? "font-semibold text-feil" : ""}`}
      >
        {timer(f.borteMin)}
      </span>
      <span
        className={`text-right text-[calc(11.5px*var(--tekst-skala))] ${
          merke?.niva === "rod" ? "text-feil" : "text-varsel"
        }`}
      >
        {merke?.tekst ?? ""}
      </span>
    </button>
  );
}

// ------------------------------------------------------------------ hjelp

const RUTEFARGE: Record<Rute, string> = {
  g: "var(--color-lys-gronn)",
  y: "var(--color-lys-gul)",
  r: "var(--color-lys-rod)",
  o: "var(--color-lys-borte)",
  n: "var(--color-linje-sterk)",
  // Ikke skåret (19.4): til stede, ikke sett. Tom rute med kant.
  t: "transparent",
};
const RUTENAVN: Record<Rute, string> = {
  g: "grønn",
  y: "gul",
  r: "rød",
  o: "ikke i økta",
  n: "skåret",
  t: "ikke skåret",
};
const RANG: Record<Rute, number> = { g: 0, y: 1, r: 2, n: 3, t: 4, o: 5 };

function iDag(): string {
  const d = new Date();
  const to = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${to(d.getMonth() + 1)}-${to(d.getDate())}`;
}
