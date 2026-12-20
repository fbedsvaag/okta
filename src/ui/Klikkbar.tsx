import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/**
 * En verdi som står rolig, og som åpner en liten meny med − / + når den
 * klikkes (lerretet Kontaktsamtaler, Planlegg). Menyen legges i body og
 * lukkes med Esc eller et klikk utenfor.
 */
export function Klikkbar({
  tekst,
  children,
  brikke,
  liten,
  tittel,
}: {
  tekst: ReactNode;
  /** innholdet i menyen; som funksjon får det `lukk`, til et valg */
  children: ReactNode | ((lukk: () => void) => ReactNode);
  /** liten brikke (dagene), ellers en stor verdi */
  brikke?: boolean;
  /** en del av en tekstlinje (toppen av vurderingen, 39.2) */
  liten?: boolean;
  tittel?: string;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const meny = useRef<HTMLDivElement>(null);
  const knapp = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!pos) return;
    const ut = (e: MouseEvent) => {
      const m = e.target as HTMLElement;
      if (
        meny.current?.contains(m) ||
        knapp.current?.contains(m) ||
        m.closest?.('[data-inngang="meny"]')
      )
        return;
      setPos(null);
    };
    const tast = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setPos(null);
    };
    window.addEventListener("mousedown", ut);
    window.addEventListener("keydown", tast, true);
    return () => {
      window.removeEventListener("mousedown", ut);
      window.removeEventListener("keydown", tast, true);
    };
  }, [pos]);
  // Menyen holdes innenfor vinduet, også når knappen står helt til høyre
  // eller nederst.
  useLayoutEffect(() => {
    const el = meny.current;
    if (!pos || !el) return;
    const left = Math.max(
      8,
      Math.min(pos.left, window.innerWidth - el.offsetWidth - 8),
    );
    const top = Math.max(
      8,
      Math.min(pos.top, window.innerHeight - el.offsetHeight - 8),
    );
    if (left !== pos.left || top !== pos.top) setPos({ top, left });
  }, [pos]);
  return (
    <>
      <button
        ref={knapp}
        title={tittel}
        aria-expanded={!!pos}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos((p) => (p ? null : { top: r.bottom + 6, left: r.left }));
        }}
        className={
          liten
            ? `-mx-1 rounded px-1 transition-colors duration-200 ${pos ? "bg-flate text-blekk" : "hover:bg-flate hover:text-blekk"}`
            : brikke
              ? `inline-flex h-[26px] items-center gap-1 rounded-full px-2.5 text-[12.5px] tabular-nums transition-colors duration-200 ${pos ? "bg-valgt" : "bg-ark shadow-[inset_0_0_0_1px_var(--color-linje-svak)] hover:bg-valgt"}`
              : `-mx-1.5 rounded-lg px-1.5 py-0.5 text-left transition-colors duration-200 ${pos ? "bg-valgt" : "hover:bg-valgt"}`
        }
      >
        {tekst}
      </button>
      {pos &&
        createPortal(
          <div
            ref={meny}
            className="glass-meny ny-meny-inn fixed z-[70] rounded-[14px] p-3.5"
            style={{ top: pos.top, left: pos.left }}
          >
            {typeof children === "function"
              ? children(() => setPos(null))
              : children}
          </div>,
          document.body,
        )}
    </>
  );
}
