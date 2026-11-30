import type { Kart } from "../data/klassekart";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { FagIAr } from "../data/fag";
import { fagfarge } from "./farger";
import { Ordmerke } from "./logo";
import { Utfold } from "./Utfold";
import { Glideflate } from "./Glideflate";
import { Hovermarkor } from "./Hovermarkor";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { SKJEMA_URL, tilbakemeldingslinje } from "../tilbakemelding";
import { tast as visTast } from "./taster";

/**
 * Sidemenyen til venstre (DESIGN.md §6, variant A i lerretet).
 *
 * Bare skjermene står fast. Lister hører til en skjerm og står som en
 * innrykket undermeny under den, med en tynn strek foran: fagene under
 * Økter (⌘1–9), kartene under Plasser og grupper. Undermenyen er åpen under
 * skjermen du står i; under de andre rulles den ut når musa holdes over
 * punktet en liten stund, på en felles glassflate. Innstillinger nederst.
 */

export type Menypunkt =
  "idag" | "okter" | "elever" | "vurderinger" | "klassekart";

/** G og en bokstav. Ø har O som reserve, for tastatur uten ø. */
export const G_SNARVEIER: Record<string, Menypunkt> = {
  d: "idag",
  ø: "okter",
  o: "okter",
  e: "elever",
  v: "vurderinger",
  // Samtaler er en del av «Vurderinger og samtaler» (28.0); G S virker fortsatt.
  s: "vurderinger",
  p: "klassekart",
  // G K var snarveien før «Plasser og grupper» (25.1); den virker fortsatt.
  k: "klassekart",
};

const PUNKTER: { id: Menypunkt; navn: string; tast: string }[] = [
  { id: "idag", navn: "I dag", tast: "G D" },
  { id: "okter", navn: "Økter", tast: "G Ø" },
  { id: "elever", navn: "Elever", tast: "G E" },
  { id: "vurderinger", navn: "Vurderinger og samtaler", tast: "G V" },
  { id: "klassekart", navn: "Plasser og grupper", tast: "G P" },
];

/** Så lenge musa må hvile på et punkt før undermenyen rulles ut. */
const HOVER_MS = 140;

export function Sidemeny({
  skolearNavn,
  aktiv,
  fag,
  valgtFag,
  onGa,
  onVelgFag,
  onFagMeny,
  klassekart,
  apentKart,
  onApneKart,
  onSok,
  onInnstillinger,
  onSkolear,
  visning,
}: {
  skolearNavn: string;
  /** hvilket punkt som er markert; null når ingen av dem er det */
  aktiv: Menypunkt | "innstillinger" | null;
  fag: FagIAr[];
  /** faget Økter står filtrert på; "" = alle fag */
  valgtFag: string;
  onGa: (p: Menypunkt) => void;
  /** et fag i undermenyen under Økter; "" = Alle fag */
  onVelgFag: (id: string) => void;
  /** høyreklikk på et fag (33.8) */
  onFagMeny?: (skolearFagId: string, x: number, y: number) => void;
  /** kartene i skoleåret, under Klassekart */
  klassekart: Kart[];
  /** kartet som er åpent; undefined = ikke i Klassekart */
  apentKart: string | null | undefined;
  /** et kart, eller «nytt» */
  onApneKart: (id: string) => void;
  onSok: () => void;
  onInnstillinger: () => void;
  /** skoleåret øverst: Innstillinger › Skoleår */
  onSkolear: () => void;
  /** skjermen man står på, til «Gi tilbakemelding» */
  visning: string;
}) {
  // Punktet musa hviler på. Settes etter en liten pause, så undermenyene
  // ikke blafrer når musa bare passerer.
  const [hover, setHover] = useState<Menypunkt | null>(null);
  const meny = useRef<HTMLUListElement>(null);
  const nav = useRef<HTMLElement>(null);
  const knapper = useRef(new Map<Menypunkt, HTMLButtonElement>());
  const [aktivKnapp, setAktivKnapp] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setAktivKnapp(
      aktiv && aktiv !== "innstillinger"
        ? (knapper.current.get(aktiv) ?? null)
        : null,
    );
  }, [aktiv]);
  const tidtaker = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (tidtaker.current) window.clearTimeout(tidtaker.current);
    },
    [],
  );

  // Undermenyen som er rullet ut ved hover, legges sammen igjen så snart
  // musa er over noe annet. mouseleave alene kom ikke alltid — når et ark
  // åpnet seg eller musa hoppet, ble den hengende ute.
  useEffect(() => {
    const sjekk = (e: PointerEvent) => {
      const li = (e.target as HTMLElement).closest?.("[data-punkt]");
      const her = li?.getAttribute("data-punkt");
      if (her && her === hover) return;
      if (tidtaker.current && her) return;
      if (hover !== null || tidtaker.current) ut();
    };
    document.addEventListener("pointerover", sjekk);
    return () => document.removeEventListener("pointerover", sjekk);
  }, [hover]);

  function inn(p: Menypunkt) {
    if (tidtaker.current) window.clearTimeout(tidtaker.current);
    tidtaker.current = window.setTimeout(() => setHover(p), HOVER_MS);
  }
  function ut() {
    if (tidtaker.current) window.clearTimeout(tidtaker.current);
    tidtaker.current = null;
    setHover(null);
  }

  const undermeny: Partial<Record<Menypunkt, ReactNode>> = {
    okter: (
      <>
        <Underpunkt
          aktiv={aktiv === "okter" && valgtFag === ""}
          merke={<Firkant farge="var(--color-linje-sterk)" />}
          onKlikk={() => onVelgFag("")}
        >
          Alle fag
        </Underpunkt>
        {fag.map((f, i) => (
          <Underpunkt
            key={f.id}
            aktiv={aktiv === "okter" && valgtFag === f.id}
            merke={<Firkant farge={f.farge ? fagfarge(f.farge) : null} />}
            tast={i < 9 ? visTast(`⌘${i + 1}`) : undefined}
            tittel={`${f.kode} · ${f.navn}`}
            onKlikk={() => onVelgFag(f.id)}
            onMeny={
              onFagMeny
                ? (e) => {
                    e.preventDefault();
                    onFagMeny(f.id, e.clientX, e.clientY);
                  }
                : undefined
            }
          >
            {f.kode}
          </Underpunkt>
        ))}
      </>
    ),
    klassekart: (
      <>
        {klassekart.map((k) => {
          const meta = `${k.romNavn ?? "Uten rom"} · ${k.antall} elever`;
          return (
            <Underpunkt
              key={k.id}
              aktiv={apentKart === k.id}
              merke={
                k.kildeType === "mentorgruppe" ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-aksent" />
                ) : (
                  <Firkant farge={k.farge ? fagfarge(k.farge) : null} />
                )
              }
              meta={meta}
              tittel={`${k.kildeNavn} · ${meta}`}
              onKlikk={() => onApneKart(k.id)}
            >
              {k.kildeNavn}
            </Underpunkt>
          );
        })}
        <Underpunkt dempet onKlikk={() => onApneKart("nytt")}>
          + Nytt kart
        </Underpunkt>
      </>
    ),
  };

  return (
    <nav
      ref={nav}
      className="glass-sidepanel ikkeutskrift relative flex w-[232px] shrink-0 flex-col border-r border-linje-medium px-3 py-4"
    >
      {/* Hover glir fra punkt til punkt, også inn i undermenyene (10.3). */}
      <Hovermarkor beholder={nav} klasse="rounded-md" />
      <div className="flex items-center gap-2 px-2 pb-2.5">
        <Ordmerke storrelse={18} />
        <button
          onClick={onSkolear}
          title="Skoleåret: bytt eller endre i Innstillinger"
          className="ml-auto rounded-vanlig px-1 text-etikett tabular-nums text-blekk-dempet hover:text-blekk"
        >
          {skolearNavn}
        </button>
      </div>

      {/* Synlig inngang til ⌘K, så snarveien kan oppdages. */}
      <button
        onClick={onSok}
        className="mb-3 flex h-8 items-center gap-2 rounded-md bg-ark px-2.5 text-liten text-blekk-svak shadow-[inset_0_0_0_1px_var(--color-linje)] hover:text-blekk"
      >
        <IkonSok />
        Søk
        <Tast>{visTast("⌘K")}</Tast>
      </button>

      <ul
        ref={meny}
        className="relative min-h-0 flex-1 space-y-px overflow-y-auto"
      >
        {/* Valgt punkt glir til det nye (DESIGN.md §8). */}
        <Glideflate
          beholder={meny}
          mal={aktivKnapp}
          klasse="glass-valgt rounded-md"
        />
        {PUNKTER.map((p) => {
          const liste = undermeny[p.id];
          const erAktiv = aktiv === p.id;
          // Under skjermen du står i, er undermenyen alltid åpen. Under de
          // andre rulles den ut når musa hviler på punktet.
          const apen = !!liste && (erAktiv || hover === p.id);
          const svever = !!liste && !erAktiv && hover === p.id;
          return (
            <li
              key={p.id}
              data-punkt={p.id}
              onMouseEnter={liste && !erAktiv ? () => inn(p.id) : undefined}
              onMouseLeave={liste && !erAktiv ? ut : undefined}
              className={`rounded-md transition-[background-color] duration-[var(--tid-utfold)] ${
                svever ? "bg-[var(--glass-valgt)]/55" : ""
              }`}
            >
              <button
                ref={(el) => {
                  if (el) knapper.current.set(p.id, el);
                  else knapper.current.delete(p.id);
                }}
                onClick={() => onGa(p.id)}
                // Snarveien står i ⌘K og «?» (38.3), og som hint her.
                title={`${p.navn} · ${p.tast}`}
                aria-current={erAktiv ? "page" : undefined}
                data-hover
                className={`relative z-[1] flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[calc(14px*var(--tekst-skala))] text-blekk ${
                  erAktiv ? "font-medium" : ""
                }`}
              >
                {p.navn}
              </button>
              {liste && (
                <Utfold apen={apen} variant="rolig">
                  <ul className="space-y-px py-1">{liste}</ul>
                </Utfold>
              )}
            </li>
          );
        })}
      </ul>

      {SKJEMA_URL && <GiTilbakemelding visning={visning} />}
      <div className="flex items-center gap-1 pt-2">
        <button
          onClick={onInnstillinger}
          aria-current={aktiv === "innstillinger" ? "page" : undefined}
          data-hover
          className={`relative z-[1] flex h-8 min-w-0 flex-1 items-center rounded-md px-2.5 text-left text-[calc(14px*var(--tekst-skala))] ${
            aktiv === "innstillinger"
              ? "glass-valgt font-medium text-blekk"
              : "text-blekk"
          }`}
        >
          Innstillinger
        </button>
      </div>
    </nav>
  );
}

/**
 * «Gi tilbakemelding» (13.1): kopierer versjon, system og skjerm til
 * utklippstavla og åpner skjemaet i nettleseren. Samme stil som
 * Innstillinger-raden under.
 */
/**
 * Kopierer versjon, system og skjerm til utklippstavla og åpner skjemaet i
 * nettleseren. `etterKopi` kalles når linja er kopiert, før nettleseren
 * åpnes. Brukes også fra Om Økta i innstillingene.
 */
export async function giTilbakemelding(
  visning: string,
  etterKopi?: () => void,
): Promise<void> {
  const [versjon, system] = await Promise.all([
    getVersion(),
    invoke<string>("systemversjon").catch(() => "ukjent system"),
  ]);
  await navigator.clipboard.writeText(
    tilbakemeldingslinje(versjon, system, visning),
  );
  etterKopi?.();
  // Nettleseren legger seg foran appen. Vent litt, så bekreftelsen
  // rekker å bli lest først.
  await new Promise((r) => setTimeout(r, 1300));
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(SKJEMA_URL);
}

function GiTilbakemelding({ visning }: { visning: string }) {
  const [kopiert, setKopiert] = useState(false);
  async function klikk() {
    await giTilbakemelding(visning, () => {
      setKopiert(true);
      setTimeout(() => setKopiert(false), 6000);
    });
  }
  return (
    <div className="flex items-center gap-1 pt-2">
      <button
        onClick={klikk}
        data-hover
        className="relative z-[1] flex min-h-8 min-w-0 flex-1 items-center rounded-md px-2.5 py-1 text-left text-[calc(14px*var(--tekst-skala))] text-blekk"
      >
        {kopiert ? (
          <span
            role="status"
            className="text-[calc(12.5px*var(--tekst-skala))] leading-snug text-blekk-dempet"
          >
            Kopiert. Lim inn under «Versjon og skjerm».
          </span>
        ) : (
          <span className="truncate">Gi tilbakemelding</span>
        )}
      </button>
    </div>
  );
}

/**
 * Et punkt i undermenyen: innrykket, med en tynn loddrett strek foran.
 * Valgt punkt får en lys flate og medium vekt.
 */
function Underpunkt({
  aktiv = false,
  dempet = false,
  merke,
  meta,
  tast,
  tittel,
  onKlikk,
  onMeny,
  children,
}: {
  aktiv?: boolean;
  dempet?: boolean;
  merke?: ReactNode;
  meta?: string;
  tast?: string;
  tittel?: string;
  onKlikk: () => void;
  /** høyreklikk */
  onMeny?: (e: React.MouseEvent) => void;
  children: ReactNode;
}) {
  return (
    <li className="relative ml-[22px] before:absolute before:-bottom-px before:-left-[11px] before:-top-px before:w-[1.5px] before:rounded-[1px] before:bg-[color-mix(in_srgb,var(--color-blekk)_16%,transparent)]">
      <button
        onClick={onKlikk}
        onContextMenu={onMeny}
        title={tittel}
        aria-current={aktiv ? "true" : undefined}
        data-hover
        className={`relative z-[1] flex min-h-7 w-full items-center gap-2 rounded-lg px-2.5 py-[3px] text-left text-[calc(13px*var(--tekst-skala))] ${
          aktiv
            ? "bg-[var(--glass-valgt)]/80 font-medium text-blekk"
            : dempet
              ? "text-blekk-dempet hover:text-blekk"
              : "text-blekk"
        }`}
      >
        {merke}
        <span className="min-w-0 flex-1">
          <span className="block truncate">{children}</span>
          {meta && (
            <span className="block truncate text-mikro font-normal tabular-nums text-blekk-dempet">
              {meta}
            </span>
          )}
        </span>
        {tast && <Tast>{tast}</Tast>}
      </button>
    </li>
  );
}

function Firkant({ farge }: { farge: string | null }) {
  return (
    <span
      aria-hidden
      className="h-2 w-2 shrink-0 rounded-[2px]"
      style={{ background: farge ?? "var(--color-linje-sterk)" }}
    />
  );
}

function Tast({ children }: { children: ReactNode }) {
  return (
    <kbd className="ml-auto shrink-0 font-sans text-[calc(10.5px*var(--tekst-skala))] font-normal tracking-[0.04em] text-blekk-dempet">
      {children}
    </kbd>
  );
}

function IkonSok() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      className="h-3.5 w-3.5 shrink-0"
    >
      <circle cx="7" cy="7" r="4" />
      <path d="M10 10l3.5 3.5" />
    </svg>
  );
}
