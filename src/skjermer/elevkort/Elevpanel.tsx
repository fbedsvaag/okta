import { useEffect, useRef, useState, type ReactNode } from "react";
import { Delinnsats } from "./Delinnsats";
import {
  hentElevAr,
  hentElevGrunnlag,
  hentElevVurderinger,
  hentHeatmap,
  type ElevAr,
  type ElevVurdering,
  type ElevGrunnlag,
  type HeatmapRute,
} from "../../data/elevportal";
import {
  fravaerstekst,
  innsatsPerManed,
  sist,
  telling,
} from "../../data/elevpanel";
import {
  fravaer,
  hentFravaersgrunnlag,
  hentOktrader,
  type Oktrad,
} from "../../data/oktrader";
import {
  flettTidslinje,
  hentElevnotater,
  hentOktnotater,
  type Tidslinjepunkt,
} from "../../data/elevnotat";
import { Skarprikk, type Skarslag } from "../../ui/Skarprikk";
import {
  lytt,
  lyttElever,
  lyttKlassekart,
  lyttVurderinger,
} from "../../data/endringer";
import {
  hentElevIKart,
  leggTilRegel,
  slettRegel,
  type ElevIKart,
} from "../../data/klassekart";
import { Velger } from "../../ui/Velger";
import { Knapp } from "../../ui/felles";
import { useArk } from "../../ui/Arkstabel";
import { FORKLARING } from "../ElevPanel";
import { Elevfoto } from "../../ui/Elevfoto";
import { hovedtast, tast as visTast } from "../../ui/taster";
import { useSisteSvar } from "../../ui/sisteSvar";

/**
 * Elevkortet i økta (ARBEIDSLISTE §40, tegningen UnslopElevkort): et panel
 * til høyre for elevlista, der Plan og Øktlogg ellers står. Ikke et ark
 * over øktkortet: lista er synlig hele tiden, og valgt elev er markert i
 * den. ↑/↓ i lista bytter elev, og panelet følger med. Esc lukker.
 *
 * Det store elevkortet (ElevPanel) er fortsatt der, bak «Hele kortet».
 */
export function Elevpanel({
  elevId,
  skolearId,
  fagKode,
  skolearFagId,
  oktDato,
  denne,
  nr,
  av,
  onForrige,
  onNeste,
  onLukk,
  onHeleKortet,
  onRediger,
}: {
  /** Rediger (⌘E): det store kortet, rett i redigering (40.4) */
  onRediger: () => void;
  elevId: string;
  skolearId: string;
  /** faget økta er i, til linja under navnet */
  fagKode: string;
  skolearFagId: string;
  /** datoen til økta, så «sist» blir økta før denne */
  oktDato: string;
  /**
   * «I denne økta» (40.3): de samme valgene og tastene som i lista, og
   * notatet fra økta. Det som settes her, er det samme som i lista.
   */
  denne: {
    valg: { id: string; navn: string; slag: Skarslag; tast?: string }[];
    valgt: string | null;
    onVelg: (id: string) => void;
    notat: string;
    onNotat: (tekst: string) => void;
    /** Esc eller ↵ i notatfeltet: tilbake til lista */
    onFerdig: () => void;
  };
  /** plassen i lista, «6 av 17» */
  nr: number;
  av: number;
  onForrige: () => void;
  onNeste: () => void;
  onLukk: () => void;
  onHeleKortet: () => void;
}) {
  const [elev, setElev] = useState<ElevGrunnlag | null>(null);
  const [ar, setAr] = useState<ElevAr | null>(null);
  // «Del med eleven» ved Innsats (43.4).
  const [deler, setDeler] = useState(false);
  const [ruter, setRuter] = useState<HeatmapRute[]>([]);
  const [notater, setNotater] = useState<Tidslinjepunkt[]>([]);
  const [vurderinger, setVurderinger] = useState<ElevVurdering[]>([]);
  const [kart, setKart] = useState<ElevIKart[]>([]);
  const [leggerTil, setLeggerTil] = useState(false);
  // Fraværsgrunnlaget for hele året: hentes én gang, ikke per elev (40.9).
  const [aret, setAret] = useState<{
    rader: Oktrad[];
    grunnlag: Map<string, number | null>;
  } | null>(null);
  useEffect(() => {
    let avbrutt = false;
    const last = () =>
      void Promise.all([
        hentOktrader(skolearId),
        hentFravaersgrunnlag(skolearId),
      ]).then(([rader, grunnlag]) => {
        if (!avbrutt) setAret({ rader, grunnlag });
      });
    last();
    const slutt = lytt(last);
    return () => {
      avbrutt = true;
      slutt();
    };
  }, [skolearId]);
  const ark = useArk();
  const vakt = useSisteSvar();
  useEffect(() => {
    const les = () => {
      const gjeldende = vakt();
      void Promise.all([
        hentElevGrunnlag(elevId),
        hentElevAr(elevId),
        hentHeatmap(elevId, skolearId),
        hentElevnotater(elevId),
        hentOktnotater(elevId),
        hentElevVurderinger(elevId, skolearId),
        hentElevIKart(elevId, skolearId),
      ]).then(([g, a, h, n, o, v, k]) => {
        if (!gjeldende()) return;
        setKart(k);
        setVurderinger(v.filter((x) => x.skolearFagId === skolearFagId));
        // De siste først, uansett om det er møtelogg eller økt (40.7).
        setNotater(
          flettTidslinje(n, o).sort((x, y) => y.dato.localeCompare(x.dato)),
        );
        setElev(g);
        setAr(a.find((x) => x.skolearId === skolearId) ?? null);
        setRuter(h.find((r) => r.skolearFagId === skolearFagId)?.ruter ?? []);
      });
    };
    les();
    // Notatet fra økta og skåringene skal stå her så snart de er lagret.
    const a = lyttElever(les);
    const b = lytt(les);
    const c = lyttVurderinger(les);
    const d = lyttKlassekart(les);
    return () => {
      a();
      b();
      c();
      d();
    };
  }, [elevId, skolearId, skolearFagId]);
  const forrige = sist(ruter, oktDato);
  const idag = oktDato > iDag() ? oktDato : iDag();
  const maneder = innsatsPerManed(ruter, idag);

  // Esc lukker også når fokus står i panelet, ikke i lista. ⌘E redigerer.
  // Ikke når noe ligger over økta (det store kortet).
  const rot = useRef<HTMLElement>(null);
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (rot.current?.closest('[aria-hidden="true"]')) return;
      if (hovedtast(e) && !e.shiftKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        onRediger();
        return;
      }
      if (e.key !== "Escape") return;
      if (
        (e.target as HTMLElement).closest?.(
          "input, textarea, [contenteditable]",
        )
      )
        return;
      onLukk();
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  }, [onLukk, onRediger]);

  if (!elev) return null;

  return (
    <aside
      ref={rot}
      aria-label={`Elevkort: ${elev.fornavn} ${elev.etternavn}`}
      // Esc lukker panelet, ikke økta (Arkstabel lar det være).
      data-esc-forst
      className="flex w-[600px] max-w-[62%] shrink-0 flex-col overflow-auto border-l border-linje-svak px-8 pb-6 pt-5 text-[calc(14px*var(--tekst-skala))]"
    >
      {/* Hodet (40.2): bildet, navnet størst på kortet, og hvem eleven er. */}
      <div className="flex items-center gap-3.5">
        <Elevfoto
          elevId={elevId}
          storrelse={48}
          navn={`${elev.fornavn} ${elev.etternavn}`}
          initialer
        />
        <div className="min-w-0">
          <h2 className="truncate text-[calc(20px*var(--tekst-skala))] font-medium leading-[26px] tracking-[-.005em]">
            {elev.fornavn} {elev.etternavn}
          </h2>
          <div className="text-[calc(13.5px*var(--tekst-skala))] text-blekk-dempet">
            {[ar?.klasse, fagKode].filter(Boolean).join(", ")}
            {ar?.mentor && (
              <>
                , <b className="font-medium text-aksent">mentorelev</b>
              </>
            )}
            <button
              onClick={onHeleKortet}
              className="ml-3 text-aksent hover:underline"
            >
              Hele kortet
            </button>
          </div>
        </div>
        <Navigering
          nr={nr}
          av={av}
          onForrige={onForrige}
          onNeste={onNeste}
          onLukk={onLukk}
        >
          <Knapp variant="stille" onClick={onRediger}>
            Rediger <Tast>{visTast("⌘E")}</Tast>
          </Knapp>
        </Navigering>
      </div>

      {/* I denne økta (40.3): det man gjør her, øverst. */}
      <section className="mt-5 rounded-[8px] bg-flate-svak px-4 pb-4 pt-3.5 shadow-[inset_0_0_0_1px_var(--color-linje-svak)]">
        <div className="mb-2 flex items-baseline">
          <h3 className="text-[13px] font-semibold">I denne økta</h3>
          {forrige && (
            <span className="ml-auto text-[13px] text-blekk-svak">
              sist: {forrige}
            </span>
          )}
        </div>
        {/* Bredden følger ordet, og knappene brytes til ny linje når det
            blir trangt eller skalaen har flere verdier enn trafikklyset. */}
        <div className="flex flex-wrap gap-1.5">
          {denne.valg.map((v) => {
            const pa = denne.valgt === v.id;
            return (
              <button
                key={v.id}
                aria-pressed={pa}
                onClick={() => denne.onVelg(v.id)}
                className={`flex h-9 flex-1 items-center gap-2 whitespace-nowrap rounded-vanlig px-2.5 text-left ${
                  pa
                    ? "bg-valgt font-medium shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
                    : "bg-ark shadow-[inset_0_0_0_1px_var(--color-linje)] hover:bg-flate"
                }`}
              >
                <Skarprikk slag={v.slag} storrelse={12} />
                <span className="flex-1">{v.navn}</span>
                {v.tast && <Tast>{v.tast}</Tast>}
              </button>
            );
          })}
        </div>
        <input
          id="elevpanel-notat"
          key={`${elevId}-${denne.notat}`}
          defaultValue={denne.notat}
          placeholder="Notat til økta  (N)"
          onBlur={(e) => {
            if (e.target.value !== denne.notat) denne.onNotat(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") e.currentTarget.value = denne.notat;
              e.currentTarget.blur();
              denne.onFerdig();
            }
          }}
          className="mt-2.5 block h-9 w-full rounded-vanlig bg-ark px-2.5 shadow-[inset_0_0_0_1px_var(--color-linje)] outline-none placeholder:text-blekk-svak focus:shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
        />
      </section>

      {/* Innsats (40.5): månedene så langt, med de vanlige merkene. */}
      <Seksjon
        tittel="Innsats"
        hoyre={
          <>
            {telling(maneder)}
            {maneder.length > 0 && (
              <button
                onClick={() => setDeler(true)}
                className="ml-3 text-aksent hover:underline"
              >
                Del med eleven
              </button>
            )}
          </>
        }
      >
        {deler && (
          <Delinnsats
            elevId={elevId}
            fornavn={elev.fornavn}
            skolearFagId={skolearFagId}
            fagKode={fagKode}
            onLukk={() => setDeler(false)}
          />
        )}
        {maneder.length === 0 ? (
          <p className="text-blekk-svak">Ingen økter er holdt ennå.</p>
        ) : (
          <div className="flex flex-wrap items-end gap-x-3.5 gap-y-3">
            {maneder.map((m) => (
              <div key={m.maned} className="flex flex-col gap-1.5">
                <div className="flex h-3 items-center gap-[3px]">
                  {m.merker.map((x, i) => (
                    <Skarprikk key={i} slag={x} storrelse={10} />
                  ))}
                </div>
                <span
                  className={`text-[12px] ${
                    m.maned === idag.slice(0, 7)
                      ? "font-medium text-blekk"
                      : "text-blekk-svak"
                  }`}
                >
                  {m.navn}
                </span>
              </div>
            ))}
          </div>
        )}
      </Seksjon>

      {/* Notater (40.6): 14 px, dato i margen, hvor det kom fra under. */}
      <Seksjon
        tittel="Notater"
        hoyre={
          notater.length > 3 && (
            <button
              onClick={onHeleKortet}
              className="text-aksent hover:underline"
            >
              Alle {notater.length}
            </button>
          )
        }
      >
        {notater.length === 0 ? (
          <p className="text-blekk-svak">Ingen notater ennå.</p>
        ) : (
          notater.slice(0, 3).map((p, i) => (
            <div
              key={`${p.slag}-${p.notat.id}`}
              className={`grid grid-cols-[56px_minmax(0,1fr)] gap-3 py-[7px] leading-5 ${
                i > 0 ? "border-t border-linje-svak" : ""
              }`}
            >
              <span className="tabular-nums text-blekk-svak">
                {kortDato(p.dato)}
              </span>
              <span className="min-w-0">
                <span className="line-clamp-3">
                  {forsteLinjer(p.notat.tekst)}
                </span>
                <small className="block text-[12.5px] text-blekk-svak">
                  {kilde(p)}
                </small>
              </span>
            </div>
          ))
        )}
      </Seksjon>

      {/* I klassen (40.8): etikett til venstre, verdien til høyre. */}
      <Seksjon tittel="I klassen">
        {(() => {
          // Kartet for faget økta er i, ellers det første som er brukt.
          const her =
            kart.find(
              (k) => k.kildeType === "fag" && k.kildeId === skolearFagId,
            ) ?? kart.find((k) => k.plass !== null);
          const kort = (e: { fornavn: string; etternavn: string }) =>
            `${e.fornavn} ${e.etternavn.charAt(0)}.`;
          // «Kan ikke sitte med» er én liste for eleven, ikke én per kart.
          const regler = new Map<string, { navn: string; ider: string[] }>();
          for (const k of kart)
            for (const r of k.regler) {
              const x = regler.get(r.andre.id) ?? {
                navn: kort(r.andre),
                ider: [],
              };
              x.ider.push(r.id);
              regler.set(r.andre.id, x);
            }
          const medelever = new Map(
            kart.flatMap((k) => k.medelever).map((m) => [m.id, m]),
          );
          const gruppe = her?.iGruppeMed ?? [];
          return (
            <>
              {her && her.sitterVed.length > 0 && (
                <Linje etikett="Sitter ved">
                  {her.sitterVed.map(kort).join(", ")}
                  {her.last &&
                    `, låst til ${her.rad === 1 ? "første rad" : `rad ${her.rad}`}`}
                </Linje>
              )}
              {gruppe.length > 0 && (
                <Linje etikett="Gruppe">
                  {gruppe.slice(0, 4).map(kort).join(", ")}
                  {gruppe.length > 4 && (
                    <span className="text-blekk-svak">
                      {" "}
                      og {gruppe.length - 4} til
                    </span>
                  )}
                </Linje>
              )}
              {kart.length > 0 && (
                <Linje etikett="Kan ikke sitte med">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {[...regler].map(([andre, r]) => (
                      <span
                        key={andre}
                        className="inline-flex items-center gap-1"
                      >
                        {r.navn}
                        <button
                          aria-label={`Fjern ${r.navn}`}
                          onClick={() => {
                            for (const id of r.ider) void slettRegel(id);
                          }}
                          className="text-blekk-svak hover:text-feil"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    {regler.size === 0 && !leggerTil && (
                      <span className="text-blekk-svak">ingen</span>
                    )}
                    {leggerTil ? (
                      <Velger
                        startApen
                        onLukk={() => setLeggerTil(false)}
                        verdi=""
                        settVerdi={(andre) => {
                          // I hvert kart der begge er med.
                          for (const k of kart)
                            if (k.medelever.some((m) => m.id === andre))
                              void leggTilRegel(
                                k.kildeType,
                                k.kildeId,
                                elevId,
                                andre,
                              );
                          setLeggerTil(false);
                        }}
                        variant="liten"
                        etikett="Elev"
                        plassholder="Velg elev"
                        valg={[...medelever.values()]
                          .filter((m) => !regler.has(m.id))
                          .map((m) => ({
                            verdi: m.id,
                            tekst: `${m.fornavn} ${m.etternavn}`,
                          }))}
                      />
                    ) : (
                      <button
                        onClick={() => setLeggerTil(true)}
                        className="text-aksent hover:underline"
                      >
                        Legg til
                      </button>
                    )}
                  </span>
                </Linje>
              )}
              {(() => {
                // Fravær (40.9): én verdi, rød fra 10 %.
                const f = aret
                  ? fravaer(aret.rader, elevId, aret.grunnlag).find(
                      (x) => x.skolearFagId === skolearFagId,
                    )
                  : undefined;
                if (!f) return null;
                const t = fravaerstekst(f.borte, f.okter, f.andel);
                return (
                  <Linje etikett="Fravær">
                    <span
                      className={`tabular-nums ${t.grensen ? "text-feil" : ""}`}
                    >
                      {t.tekst}
                    </span>
                  </Linje>
                );
              })()}
            </>
          );
        })()}
      </Seksjon>

      {/* Vurderinger (40.7): tittel, dato og resultat. Ingen beregning. */}
      <Seksjon tittel="Vurderinger">
        {vurderinger.length === 0 ? (
          <p className="text-blekk-svak">Ingen vurderinger i {fagKode} ennå.</p>
        ) : (
          vurderinger.map((v, i) => {
            const kommer = !v.resultat && !!v.frist && v.frist >= iDag();
            return (
              <button
                key={v.vurderingId}
                onClick={() => ark.apneVurdering(v.vurderingId)}
                className={`grid w-full grid-cols-[minmax(0,1fr)_56px_64px] items-baseline gap-3 py-[7px] text-left hover:text-aksent ${
                  i > 0 ? "border-t border-linje-svak" : ""
                } ${v.utkast ? "opacity-60" : ""}`}
              >
                <span className="truncate">{v.tittel}</span>
                <span className="tabular-nums text-blekk-svak">
                  {v.frist ? kortDato(v.frist) : ""}
                </span>
                <span
                  className={`text-right tabular-nums ${
                    v.resultat ? "font-medium" : "text-blekk-svak"
                  }`}
                >
                  {v.resultat ??
                    (kommer ? "planlagt" : v.levert === 1 ? "levert" : "–")}
                </span>
              </button>
            );
          })
        )}
      </Seksjon>

      <p className="mt-auto pt-7 text-[calc(12.5px*var(--tekst-skala))] text-blekk-svak">
        {FORKLARING}
      </p>
    </aside>
  );
}

/** Én linje i «I klassen»: etikett 140 px i t2, verdien til høyre. */
function Linje({
  etikett,
  children,
}: {
  etikett: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 border-t border-linje-svak py-[7px] first:border-t-0">
      <span className="text-blekk-dempet">{etikett}</span>
      <span className="min-w-0">{children}</span>
    </div>
  );
}

/** En seksjon i panelet: etikett 13 px/600, og noe lite til høyre (40.6). */
function Seksjon({
  tittel,
  hoyre,
  children,
}: {
  tittel: string;
  hoyre?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mt-7">
      <div className="mb-2 flex items-baseline gap-2">
        <h3 className="text-[13px] font-semibold">{tittel}</h3>
        {hoyre && (
          <span className="ml-auto text-[13px] tabular-nums text-blekk-dempet">
            {hoyre}
          </span>
        )}
      </div>
      <div>{children}</div>
    </section>
  );
}

/** «2.10» */
function kortDato(dato: string): string {
  const [, m, d] = dato.split("-").map(Number);
  return `${d}.${m}`;
}

/** Notatet som én tekst, uten listetegn og overskriftstegn. */
function forsteLinjer(tekst: string): string {
  return tekst
    .split("\n")
    .map((l) => l.replace(/^\s*([-*+]|#+|\d+\.)\s+(\[[ xX]\]\s+)?/, "").trim())
    .filter(Boolean)
    .join(" ");
}

/** Hvor notatet kom fra: økta, en samtale, eller møteloggen. */
function kilde(p: Tidslinjepunkt): string {
  if (p.slag === "okt") return `Økt: ${p.notat.tema || p.notat.fagKode}`;
  if (p.notat.samtaleId) return "Samtale";
  return p.notat.fagKode ? `Notat, ${p.notat.fagKode}` : "Notat";
}

function iDag(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function Tast({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid h-[18px] min-w-[18px] place-items-center rounded px-1 font-sans text-[11px] font-medium text-blekk-dempet shadow-[inset_0_0_0_1px_var(--color-linje)]">
      {children}
    </kbd>
  );
}

/** Pilene og «6 av 17» i panelhodet, og lukk. */
function Navigering({
  nr,
  av,
  onForrige,
  onNeste,
  onLukk,
  children,
}: {
  nr: number;
  av: number;
  onForrige: () => void;
  onNeste: () => void;
  onLukk: () => void;
  children?: ReactNode;
}) {
  const pil =
    "grid h-8 w-8 place-items-center rounded-vanlig text-blekk-dempet hover:bg-flate hover:text-blekk disabled:opacity-35";
  return (
    <div className="ml-auto flex shrink-0 items-center gap-0.5">
      <button
        onClick={onForrige}
        disabled={nr <= 1}
        aria-label="Forrige elev"
        className={pil}
      >
        ↑
      </button>
      <span className="mx-1.5 text-[13px] tabular-nums text-blekk-svak">
        {nr} av {av}
      </span>
      <button
        onClick={onNeste}
        disabled={nr >= av}
        aria-label="Neste elev"
        className={pil}
      >
        ↓
      </button>
      {children}
      <button onClick={onLukk} aria-label="Lukk" className={pil}>
        ×
      </button>
    </div>
  );
}
