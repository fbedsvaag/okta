import { flytt, type Utlagtdag } from "../../data/tidsplan";
import { medlemmerAv, tilMin } from "../../data/samtale";
import { nyPlass, useDra, useDraTil, type Mal } from "../../ui/dra";
import { langDato } from "../samtaler/deler";
import { useEffect, useRef, type ReactNode } from "react";
import { useGlid } from "../../ui/useGlid";
import { createPortal } from "react-dom";
import { Ticker } from "../../ui/Ticker";
import { Elevfoto } from "../../ui/Elevfoto";

/** Det som står på raden for en elev, utenom tida og navnet. */
export type Radinfo = {
  /** liten linje under navnet: oppgaven, «med foresatt», «møtte ikke» */
  under: string;
  /** ruta til høyre: karakteren, ✓, tom rute; null = ingen rute */
  merke: ReactNode | null;
  /** merket er fylt (en karakter, en hake) */
  fylt: boolean;
  /** eleven møtte ikke: navnet streket over */
  borte: boolean;
};

/**
 * Tidsplanen til venstre i muntlig vurdering og mentorsamtalene (28.2b,
 * 28.3, 29.6). I Planlegg kan rekkefølgen dras (⋮⋮) med samtaletimeplanens
 * dra-mekanikk, og tidene følger med. Ellers er dra skrudd av, og et klikk
 * velger eleven.
 *
 * Med `grupper` (34.2) er hver rad en plass med elevene som piller. Raden
 * dras som før; en pille dras over i en annen gruppe, eller ned til «egen
 * plass». Tida står på plassen, så hele gruppa har den samme.
 */
export function Tidsplanliste({
  utlagt,
  navn,
  kortnavn,
  min,
  pause,
  kanDra,
  valgt,
  rad,
  onVelg,
  onFlytt,
  grupper = false,
  onFlyttMedlem,
  grense,
}: {
  /** streken der økta slutter, når noen ikke får plass (39.5) */
  grense?: (d: Utlagtdag) => ReactNode;
  utlagt: Utlagtdag[];
  navn: Map<string, string>;
  /** «Tony S.», til pillene */
  kortnavn?: Map<string, string>;
  min: number;
  pause: number;
  kanDra: boolean;
  /** plassen som er valgt: en elev-id, eller gruppas id */
  valgt: string | null;
  rad: (elevId: string) => Radinfo;
  onVelg: (plass: string) => void;
  onFlytt: (rekke: string[]) => void;
  grupper?: boolean;
  /** eleven flyttes til plassen `til`, eller til en egen plass (null) */
  onFlyttMedlem?: (elevId: string, til: string | null) => void;
}) {
  const flat = utlagt.flatMap((d) => d.rader.map((r) => r.elevId));
  const start = (dag: number) =>
    utlagt.slice(0, dag).reduce((n, d) => n + d.rader.length, 0);

  const { dra, reg, begynn, tast, draget, stil, erDratt, malPlass } = useDra({
    nokkel: (p) => utlagt[p.gruppe]?.rader[p.nr]?.elevId,
    onSlipp: (fra, mal: Mal) => {
      const til = nyPlass(fra, mal);
      const a = start(fra.gruppe) + fra.nr;
      let b = start(til.gruppe) + til.nr;
      if (til.gruppe > fra.gruppe) b -= 1;
      if (a !== b) onFlytt(flytt(flat, a, Math.max(0, b)));
    },
  });

  // Klokkeslettene hører til plassene og står fast mens du drar. Plassen
  // raden havner på, skjuler sitt; raden du drar viser det i stedet, og det
  // ruller som et telleverk (samtaletimeplanen, 7.x).
  const malTid = malPlass
    ? (utlagt[malPlass.gruppe]?.rader[malPlass.nr] ??
      utlagt[malPlass.gruppe]?.rader[malPlass.nr - 1])
    : undefined;

  // Et navn som dras (useDraTil): det svever med pekeren, og plassen det
  // er over, lyser. `til`: plassen, null = egen plass.
  const kanFlytteMedlem = kanDra && grupper && !!onFlyttMedlem;
  const plassAv = (elevId: string) =>
    flat.find((p) => medlemmerAv(p).includes(elevId));
  const {
    svev: pille,
    begynn: begynnPille,
    hjorne,
  } = useDraTil<{ til: string | null }>({
    finn: (under, _p, elevId) => {
      if (under?.closest("[data-egen-plass]")) return { til: null };
      const plass = under?.closest<HTMLElement>("[data-plass]")?.dataset.plass;
      return plass && plass !== plassAv(elevId) ? { til: plass } : null;
    },
    land: (elevId, mal) => {
      if (mal?.til) {
        // Neste ledige kolonne i gruppa navnet slippes i.
        const grid = document.querySelector(
          `[data-plass="${CSS.escape(mal.til)}"] [data-navnegrid]`,
        );
        const r = grid?.getBoundingClientRect();
        if (r) {
          const n = medlemmerAv(mal.til).length;
          return {
            x: r.left + (n % NAVNKOLONNER) * NAVNBREDDE,
            y: r.top + Math.floor(n / NAVNKOLONNER) * NAVNHOYDE,
          };
        }
      }
      const sel =
        mal === null
          ? `[data-pille="${CSS.escape(elevId)}"]`
          : "[data-egen-plass]";
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return r ? { x: r.left, y: r.top } : undefined;
    },
    onSlipp: (elevId, mal) => {
      // Navnet som ble sluppet, har alt glidd på plass; de andre glir.
      nettopp.current = elevId;
      onFlyttMedlem?.(elevId, mal.til);
    },
  });
  const over = pille?.mal === null ? undefined : pille?.mal.til;

  // Når en elev flyttes, glir navnene som blir igjen i gruppa på plass
  // (useGlid). Nøkkelen er hvem som er i hvilken gruppe, ikke rekkefølgen:
  // en rad som dras, glir allerede med dra.ts.
  const beholder = useRef<HTMLDivElement>(null);
  const nettopp = useRef<string | null>(null);
  useGlid(
    beholder,
    flat
      .map((p) => [...medlemmerAv(p)].sort().join("+"))
      .sort()
      .join("|"),
  );
  useEffect(() => {
    const t = window.setTimeout(() => (nettopp.current = null), 600);
    return () => window.clearTimeout(t);
  });

  if (utlagt.length === 0)
    return (
      <p className="mx-1 mt-1 text-liten text-blekk-svak">
        Ingen dager ennå. Legg til en dag under Planlegg, så legges elevene ut
        her.
      </p>
    );

  const visNavn = (id: string) => kortnavn?.get(id) ?? navn.get(id) ?? "?";

  return (
    <div ref={beholder}>
      {utlagt.map((d, di) => (
        <div key={d.dag.id} className="mb-3">
          {kanDra ? (
            // Planlegg: minutter og pause står i kolonnen til høyre.
            <div className="flex max-w-[720px] items-baseline gap-2.5 pb-1.5 pt-3 text-[calc(14px*var(--tekst-skala))]">
              <b className="whitespace-nowrap font-semibold first-letter:uppercase">
                {langDato(d.dag.dato)}
              </b>
              <span className="truncate text-[13.5px] tabular-nums text-blekk-dempet">
                {d.dag.oktId && d.dag.til
                  ? `i økta ${d.dag.fra}–${d.dag.til}`
                  : `${d.dag.fra}${d.slutt ? `–${d.slutt}` : ""}`}
              </span>
            </div>
          ) : (
            <div className="mx-1 mb-2.5 mt-0.5 flex items-center gap-2">
              <b className="whitespace-nowrap text-[13px] font-semibold first-letter:uppercase">
                {langDato(d.dag.dato)}
              </b>
              <span className="truncate text-liten text-blekk-svak tabular-nums">
                {d.dag.fra}
                {d.slutt ? `–${d.slutt}` : ""} · {min} min
                {pause ? ` + ${pause} min pause` : ""}
              </span>
            </div>
          )}
          {d.rader.map((r, ri) => {
            const medlemmer = medlemmerAv(r.elevId);
            const info = rad(medlemmer[0]);
            const borte = info.borte;
            const erValgt = valgt === r.elevId;
            const slippHer = !!pille && over === r.elevId;
            // Lunsjen står foran den første samtalen etter den.
            const lunsjHer =
              d.lunsj &&
              r.fra >= d.lunsj.til &&
              (ri === 0 || d.rader[ri - 1].fra < d.lunsj.fra);
            // Går over øktas slutt: streken før den første, tida i rødt.
            const etterSlutt =
              !!d.dag.oktId && !!d.dag.til && tilMin(r.til) > tilMin(d.dag.til);
            const forsteOver =
              etterSlutt &&
              (ri === 0 || tilMin(d.rader[ri - 1].til) <= tilMin(d.dag.til!));
            return (
              <div key={r.elevId}>
                {lunsjHer && d.lunsj && (
                  <Lunsj fra={d.lunsj.fra} til={d.lunsj.til} />
                )}
                {forsteOver && grense?.(d)}
                <div
                  ref={reg({ gruppe: di, nr: ri })}
                  data-plass={r.elevId}
                  onPointerDown={
                    kanDra
                      ? (e) => begynn(e, { gruppe: di, nr: ri })
                      : undefined
                  }
                  tabIndex={kanDra ? 0 : undefined}
                  onKeyDown={
                    kanDra ? (e) => tast(e, { gruppe: di, nr: ri }) : undefined
                  }
                  onClick={() => {
                    if (draget.current) return;
                    onVelg(r.elevId);
                  }}
                  // Hele raden dras (39.7); tida står stille, gruppa glir.
                  className={`group relative grid cursor-pointer select-none items-center gap-x-2.5 text-[calc(14px*var(--tekst-skala))] outline-none transition-[background-color,box-shadow] duration-200 focus-visible:shadow-[inset_0_0_0_2px_var(--color-aksent)] ${
                    grupper ? "min-h-11 py-1.5" : "h-11"
                  } ${
                    kanDra
                      ? "max-w-[720px] touch-none grid-cols-[116px_minmax(0,1fr)] border-t border-linje-svak"
                      : "grid-cols-[96px_minmax(0,1fr)] rounded-[10px] px-2.5"
                  } ${
                    slippHer
                      ? "bg-valgt"
                      : erValgt
                        ? "bg-ark shadow-[inset_0_0_0_1.5px_var(--color-aksent),0_4px_14px_rgba(36,70,138,.12)]"
                        : dra || pille
                          ? ""
                          : "hover:bg-flate-svak"
                  }`}
                >
                  {kanDra && (
                    // Grepet vises ved hover og fokus (tegningen).
                    <svg
                      aria-hidden
                      width="14"
                      height="14"
                      viewBox="0 0 14 14"
                      className="pointer-events-none absolute left-[122px] top-1/2 -mt-[7px] cursor-grab text-blekk-svak opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      <g fill="currentColor">
                        <circle cx="5" cy="3" r="1.2" />
                        <circle cx="9" cy="3" r="1.2" />
                        <circle cx="5" cy="7" r="1.2" />
                        <circle cx="9" cy="7" r="1.2" />
                        <circle cx="5" cy="11" r="1.2" />
                        <circle cx="9" cy="11" r="1.2" />
                      </g>
                    </svg>
                  )}
                  {/* Tida står på plassen, ikke på eleven. */}
                  <span
                    className={`relative tabular-nums ${
                      kanDra ? "" : "text-[12.5px]"
                    } ${etterSlutt ? "text-feil" : "text-blekk-dempet"}`}
                  >
                    <span
                      className={
                        dra && malPlass?.gruppe === di && malPlass.nr === ri
                          ? "opacity-0"
                          : ""
                      }
                    >
                      {r.fra}–{r.til}
                    </span>
                    {erDratt({ gruppe: di, nr: ri }) && malTid && (
                      <span
                        className="absolute left-0 top-0 z-30 font-medium text-aksent"
                        style={{ transform: `translateY(${dra!.d}px)` }}
                      >
                        <Ticker tekst={`${malTid.fra}–${malTid.til}`} />
                      </span>
                    )}
                  </span>
                  {grupper ? (
                    <div
                      data-dra-innhold={r.elevId}
                      style={kanDra ? stil({ gruppe: di, nr: ri }) : undefined}
                      className={`min-w-0 ${kanDra ? "pl-[26px]" : ""} ${
                        erDratt({ gruppe: di, nr: ri })
                          ? "relative z-20 -my-1.5 rounded-vanlig bg-ark py-1.5 shadow-[var(--shadow-ark)]"
                          : ""
                      }`}
                    >
                      {/* Faste kolonner (39.6): elev 1, 2 og 3 står rett
                          under hverandre i hele planen, og en gruppe hopper
                          ikke i bredde når et navn flyttes. */}
                      <div
                        data-navnegrid
                        className="grid"
                        style={{
                          gridTemplateColumns: `repeat(${NAVNKOLONNER}, ${NAVNBREDDE}px)`,
                          gridAutoRows: NAVNHOYDE,
                        }}
                      >
                        {medlemmer.map((id) => {
                          const m = rad(id);
                          return (
                            <span
                              key={id}
                              data-ikke-dra
                              data-pille={id}
                              data-glid={
                                nettopp.current === id ? undefined : `n-${id}`
                              }
                              onPointerDown={(e) =>
                                kanFlytteMedlem && begynnPille(e, id)
                              }
                              title={navn.get(id)}
                              // Ikke en pille (39.6): elevbildet og «Fornavn E.».
                              className={`flex h-8 min-w-0 items-center gap-2 justify-self-start whitespace-nowrap rounded-vanlig pl-1 pr-2.5 transition-opacity duration-200 ${
                                kanFlytteMedlem
                                  ? "cursor-grab touch-none hover:bg-flate"
                                  : ""
                              } ${pille?.id === id ? "opacity-30" : ""} ${
                                m.borte
                                  ? "text-blekk-svakest line-through"
                                  : m.fylt
                                    ? "text-blekk-dempet"
                                    : ""
                              }`}
                            >
                              <Elevfoto
                                elevId={id}
                                storrelse={24}
                                navn={navn.get(id)}
                                initialer
                              />
                              <span className="truncate">{visNavn(id)}</span>
                              {m.merke !== null && m.merke !== "–" && (
                                <b className="font-semibold text-blekk no-underline">
                                  {m.merke}
                                </b>
                              )}
                            </span>
                          );
                        })}
                      </div>
                      {info.under && !borte && (
                        <small className="ml-1 mt-0.5 block truncate text-[12px] text-blekk-svak">
                          {info.under}
                        </small>
                      )}
                    </div>
                  ) : (
                    <div
                      data-dra-innhold={r.elevId}
                      style={kanDra ? stil({ gruppe: di, nr: ri }) : undefined}
                      className={`grid min-w-0 grid-cols-[24px_minmax(0,1fr)_minmax(34px,auto)] items-center gap-2.5 ${
                        kanDra ? "pl-[30px]" : ""
                      } ${
                        erDratt({ gruppe: di, nr: ri })
                          ? "relative z-20 -my-1.5 rounded-vanlig bg-ark py-1.5 shadow-[var(--shadow-ark)]"
                          : ""
                      }`}
                    >
                      <Elevfoto
                        elevId={r.elevId}
                        storrelse={24}
                        navn={navn.get(r.elevId)}
                        initialer
                      />
                      <span
                        className={`min-w-0 truncate ${
                          borte
                            ? "text-blekk-dempet"
                            : info.fylt
                              ? "text-blekk-dempet"
                              : ""
                        }`}
                      >
                        {navn.get(r.elevId) ?? "?"}
                        {/* «møtte ikke» i rødt (44.1). */}
                        <small
                          className={`mt-px block truncate text-[11.5px] ${
                            borte ? "text-feil" : "text-blekk-svak"
                          }`}
                        >
                          {info.under}
                        </small>
                      </span>
                      {info.merke === null ? (
                        <span />
                      ) : info.fylt && info.merke === "✓" ? (
                        <span className="inline-grid h-[22px] w-[22px] place-items-center justify-self-center rounded-full bg-aksent text-[11px] text-ark">
                          ✓
                        </span>
                      ) : info.merke === "–" ? (
                        // Møtte ikke: bare streken, uten rute (tegningen).
                        <span className="justify-self-center text-[13px] text-blekk-svak">
                          –
                        </span>
                      ) : (
                        <span
                          // Karakteren som tall til høyre (44.1); en rute
                          // som ikke er fylt ennå, står stiplet.
                          className={`inline-grid h-7 min-w-7 place-items-center justify-self-end px-1.5 text-[14px] font-semibold tabular-nums ${
                            info.fylt
                              ? ""
                              : "rounded-lg shadow-[inset_0_0_0_1.5px_var(--color-linje)] [border-style:dashed]"
                          }`}
                        >
                          {info.merke}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
      {/* Mens en pille dras: slipp her, så får eleven en egen plass. */}
      {pille && medlemmerAv(plassAv(pille.id) ?? "").length > 1 && (
        <div
          data-egen-plass
          className={`mx-1 mb-2 grid h-11 place-items-center rounded-[10px] border border-dashed text-liten transition-colors duration-200 ${
            over === null
              ? "border-aksent bg-valgt text-blekk"
              : "border-linje-sterk text-blekk-svak"
          }`}
        >
          Slipp her for en egen plass
        </div>
      )}
      {kanDra && (
        <p className="mt-4 max-w-[720px] text-[13px] leading-[22px] text-blekk-svak">
          {grupper
            ? "Dra en rad for å bytte tid, eller et navn over i en annen gruppe. "
            : "Dra en rad for å bytte tid. "}
          Tidene står stille. Med tastaturet: <Tast>⌥</Tast>
          <Tast>↑</Tast>
          <Tast>↓</Tast> flytter raden. <Tast>Esc</Tast> avbryter et drag.
        </p>
      )}
      {pille &&
        createPortal(
          <span
            aria-hidden
            className={`dra-svev inline-flex items-center rounded-full px-2 text-[12.5px] ${
              pille.lander ? "dra-lander" : ""
            }`}
            style={{ ...hjorne(pille), height: pille.h }}
          >
            {visNavn(pille.id)}
          </span>,
          document.body,
        )}
    </div>
  );
}

/** Kolonnene navnene står i, i en gruppe (39.6, tegningen). */
const NAVNKOLONNER = 4;
const NAVNBREDDE = 140;
const NAVNHOYDE = 32;

function Tast({ children }: { children: ReactNode }) {
  return (
    <kbd className="mx-px inline-grid h-[18px] min-w-[18px] place-items-center rounded px-1 font-sans text-[11px] font-medium text-blekk-dempet shadow-[inset_0_0_0_1px_var(--color-linje)]">
      {children}
    </kbd>
  );
}

function Lunsj({ fra, til }: { fra: string; til: string }) {
  return (
    <div className="flex h-[30px] items-center gap-2.5 px-2.5 text-liten tabular-nums text-blekk-svak after:h-px after:flex-1 after:bg-linje-svak">
      {fra}–{til} lunsj
    </div>
  );
}
