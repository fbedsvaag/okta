import { useEffect, useState, type ReactNode } from "react";
import {
  hentElevAr,
  hentElevGrunnlag,
  type ElevAr,
  type ElevGrunnlag,
} from "../../data/elevportal";
import { lyttElever } from "../../data/endringer";
import { Knapp } from "../../ui/felles";
import { Elevfoto } from "../../ui/Elevfoto";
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
  nr,
  av,
  onForrige,
  onNeste,
  onLukk,
  onHeleKortet,
}: {
  elevId: string;
  skolearId: string;
  /** faget økta er i, til linja under navnet */
  fagKode: string;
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
  const vakt = useSisteSvar();
  useEffect(() => {
    const les = () => {
      const gjeldende = vakt();
      void Promise.all([hentElevGrunnlag(elevId), hentElevAr(elevId)]).then(
        ([g, a]) => {
          if (!gjeldende()) return;
          setElev(g);
          setAr(a.find((x) => x.skolearId === skolearId) ?? null);
        },
      );
    };
    les();
    return lyttElever(les);
  }, [elevId, skolearId]);

  // Esc lukker også når fokus står i panelet, ikke i lista.
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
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
  }, [onLukk]);

  if (!elev) return null;

  return (
    <aside
      aria-label={`Elevkort: ${elev.fornavn} ${elev.etternavn}`}
      // Esc lukker panelet, ikke økta (Arkstabel lar det være).
      data-esc-forst
      className="flex w-[600px] shrink-0 flex-col overflow-auto border-l border-linje-svak px-8 pb-6 pt-5 text-[calc(14px*var(--tekst-skala))]"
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
          </div>
        </div>
        <Navigering
          nr={nr}
          av={av}
          onForrige={onForrige}
          onNeste={onNeste}
          onLukk={onLukk}
        >
          <Knapp variant="stille" onClick={onHeleKortet}>
            Hele kortet
          </Knapp>
        </Navigering>
      </div>
    </aside>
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
