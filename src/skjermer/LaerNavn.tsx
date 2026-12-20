import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Elevbilde } from "../ui/Elevbilde";
import { useElevbilder } from "../ui/Elevfoto";
import { Knapp } from "../ui/felles";

/**
 * Lær navnene (38.11, tegningen Navnekort): kort med bildet foran og navnet
 * bak, i en ekte bunke. Neste kort ligger under og løfter seg; ingenting
 * hentes inn. Mellomrom snur, → kan, ← ikke ennå, ⌘Z angrer.
 *
 * Hvem man kan, lagres bare på denne maskinen (localStorage), aldri i
 * basen. Det følger derfor aldri med i eksport, oppsettfil eller deling.
 */

export type Navnekortelev = {
  elevId: string;
  fornavn: string;
  etternavn: string;
  klasse: string | null;
};

const LAGER = "okta-navnekort";

type Lager = { kan: string[]; sett: string[] };

function lesLager(): Lager {
  try {
    const o = JSON.parse(localStorage.getItem(LAGER) ?? "") as Partial<Lager>;
    return {
      kan: Array.isArray(o.kan) ? o.kan : [],
      sett: Array.isArray(o.sett) ? o.sett : [],
    };
  } catch {
    return { kan: [], sett: [] };
  }
}

function skrivLager(l: Lager) {
  try {
    localStorage.setItem(LAGER, JSON.stringify(l));
  } catch {
    // Uten lager huskes det bare til vinduet lukkes.
  }
}

/** Ny rekkefølge, så bunken ikke alltid begynner på A. */
export function stokk<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

type Hvem = "alle" | "ikke" | "nye";
type Foran = "bilde" | "navn";

export function LaerNavn({
  elever,
  tittel,
  overArk = false,
  onLukk,
}: {
  elever: Navnekortelev[];
  /** «HIS3, 1STA og 1STB» */
  tittel: string;
  /**
   * Åpnet fra et ark (økta): da dekkes hele vinduet. Ellers står
   * sidemenyen, og arket ville stukket fram i den.
   */
  overArk?: boolean;
  onLukk: () => void;
}) {
  const bilder = useElevbilder();
  const [lager, setLager] = useState<Lager>(lesLager);
  const kan = useMemo(() => new Set(lager.kan), [lager]);
  const sett = useMemo(() => new Set(lager.sett), [lager]);
  const [hvem, setHvem] = useState<Hvem>("alle");
  const [foran, setForan] = useState<Foran>("bilde");

  const utvalg = (h: Hvem) =>
    elever.filter((e) =>
      h === "ikke"
        ? !kan.has(e.elevId)
        : h === "nye"
          ? !sett.has(e.elevId)
          : true,
    );
  const [rekke, setRekke] = useState<string[]>(() =>
    stokk(elever.map((e) => e.elevId)),
  );
  const [i, setI] = useState(0);
  const [snudd, setSnudd] = useState(false);
  // Hvilken side som vises, byttes midt i vendingen. WebKit tegner ikke
  // alltid `backface-visibility` riktig, og da skinte baksiden gjennom
  // speilvendt.
  const [visBak, setVisBak] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setVisBak(snudd), snudd ? 150 : 0);
    return () => window.clearTimeout(t);
  }, [snudd]);
  const [ut, setUt] = useState<"" | "h" | "v">("");
  // Rett etter et svar: bunken flytter seg opp uten overgang, så det
  // neste kortet ikke glir inn fra et sted det aldri var.
  const [hopp, setHopp] = useState(false);
  // Hvert svar husker hva som var lagret før, så ⌘Z kan sette det tilbake.
  const [svar, setSvar] = useState<{ id: string; kan: boolean; for: Lager }[]>(
    [],
  );

  const av = new Map(elever.map((e) => [e.elevId, e]));
  const n = rekke.length;
  const ferdig = i >= n;

  function begynn(ider: string[]) {
    setRekke(stokk(ider));
    setI(0);
    setSvar([]);
    setSnudd(false);
    setUt("");
  }

  function lagre(id: string, kanDen: boolean | null) {
    const ny: Lager = {
      kan:
        kanDen === null
          ? lager.kan
          : kanDen
            ? [...new Set([...lager.kan, id])]
            : lager.kan.filter((x) => x !== id),
      sett: [...new Set([...lager.sett, id])],
    };
    setLager(ny);
    skrivLager(ny);
  }

  const venter = useRef(0);
  function velg(kanDen: boolean) {
    if (ferdig || ut) return;
    const id = rekke[i];
    setUt(kanDen ? "h" : "v");
    const for_ = lager;
    venter.current = window.setTimeout(() => {
      lagre(id, kanDen);
      setSvar((s) => [...s, { id, kan: kanDen, for: for_ }]);
      setI((x) => x + 1);
      setSnudd(false);
      setUt("");
      setHopp(true);
      window.setTimeout(() => setHopp(false), 40);
    }, 300);
  }

  function angre() {
    if (svar.length === 0 || ut) return;
    const siste = svar[svar.length - 1];
    setLager(siste.for);
    skrivLager(siste.for);
    setSvar((s) => s.slice(0, -1));
    setI((x) => Math.max(0, x - 1));
    setSnudd(false);
    setHopp(true);
    window.setTimeout(() => setHopp(false), 40);
  }

  // Tastene: fanges før resten av appen, så 1–4 i øktkortet under ikke
  // skårer noen mens man øver.
  const fersk = useRef({ velg, angre, onLukk });
  fersk.current = { velg, angre, onLukk };
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea")) return;
      const f = fersk.current;
      if (e.key === "Escape") f.onLukk();
      else if (e.key === " ") setSnudd((s) => !s);
      else if (e.key === "ArrowRight") f.velg(true);
      else if (e.key === "ArrowLeft") f.velg(false);
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z")
        f.angre();
      else if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", tast, true);
    return () => {
      window.removeEventListener("keydown", tast, true);
      window.clearTimeout(venter.current);
    };
  }, []);

  const antKan = svar.filter((s) => s.kan).length;
  const rest = svar.filter((s) => !s.kan).map((s) => s.id);

  const bilde = (id: string, storrelse: number, rund = false) => {
    const src = bilder.get(id);
    const e = av.get(id);
    if (src)
      return (
        <Elevbilde
          src={src}
          storrelse={storrelse}
          hjorne={rund ? storrelse / 2 : 12}
          alt=""
        />
      );
    // Uten bilde: initialene, stort.
    return (
      <span
        className="grid place-items-center bg-flate font-medium text-blekk-dempet"
        style={{
          width: storrelse,
          height: storrelse,
          borderRadius: rund ? storrelse / 2 : 12,
          fontSize: storrelse * 0.3,
        }}
      >
        {(e?.fornavn[0] ?? "") + (e?.etternavn[0] ?? "")}
      </span>
    );
  };

  const kort = (id: string, d: number) => {
    const e = av.get(id);
    if (!e) return null;
    const ovre = d === 0;
    const vis = ut && !ovre ? d - 1 : d;
    const lag = ovre && ut ? `ut-${ut}` : vis > 0 ? `d${vis}` : "";
    const navn = (
      <>
        <div className="text-center text-[28px] font-medium leading-[34px] tracking-[-.01em]">
          {e.fornavn} {e.etternavn}
        </div>
        {e.klasse && <div className="text-blekk-dempet">{e.klasse}</div>}
      </>
    );
    return (
      <div key={id} className={`navnekort-lag ${lag}`}>
        <div
          className={`navnekort ${ovre && snudd ? "snudd" : ""}`}
          onClick={() => ovre && setSnudd((s) => !s)}
        >
          <div
            className="navnekort-side"
            style={{ visibility: ovre && visBak ? "hidden" : undefined }}
          >
            {foran === "bilde" ? (
              <>
                {bilde(id, 220)}
                <div className="text-center text-[13px] text-blekk-svak">
                  Hvem er dette? Trykk eller mellomrom for å snu
                </div>
              </>
            ) : (
              <>
                {navn}
                <div className="text-center text-[13px] text-blekk-svak">
                  Ser du for deg eleven? Trykk for å snu
                </div>
              </>
            )}
          </div>
          <div
            className="navnekort-side bak"
            style={{ visibility: ovre && visBak ? undefined : "hidden" }}
          >
            {bilde(id, 120, true)}
            {navn}
          </div>
        </div>
      </div>
    );
  };

  const valg = <T extends string>(
    verdi: T,
    sett: (v: T) => void,
    liste: { id: T; navn: string; tall?: number }[],
  ) =>
    liste.map((o) => (
      <button
        key={o.id}
        role="radio"
        aria-checked={verdi === o.id}
        onClick={() => sett(o.id)}
        className="flex h-8 w-full items-center gap-2.5 text-left text-[14px]"
      >
        <i
          className={`h-4 w-4 shrink-0 rounded-full ${
            verdi === o.id
              ? "shadow-[inset_0_0_0_5px_var(--color-aksent)]"
              : "shadow-[inset_0_0_0_1.5px_var(--color-linje-sterk)]"
          }`}
        />
        {o.navn}
        {o.tall !== undefined && (
          <small className="ml-auto text-[13px] text-blekk-svak">
            {o.tall}
          </small>
        )}
      </button>
    ));

  return createPortal(
    <div
      data-esc-forst
      role="dialog"
      aria-label="Lær navnene"
      className={`fixed inset-y-0 right-0 z-[60] flex flex-col bg-ark text-[calc(14px*var(--tekst-skala))] ${overArk ? "left-0" : "left-[232px]"}`}
    >
      <div className="flex h-16 shrink-0 items-center gap-4 border-b border-linje-svak px-8">
        <span className="text-[22px] font-medium tracking-[-.01em]">
          Lær navnene
        </span>
        <span className="text-blekk-dempet">
          {tittel}, {elever.length} elever
        </span>
        <span className="flex-1" />
        <Knapp onClick={onLukk}>Ferdig</Knapp>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[260px_minmax(0,1fr)]">
        <div className="overflow-auto border-r border-linje-svak py-6 pl-8 pr-6">
          <div className="mb-6">
            <div className="mb-2 text-[13px] font-semibold">Hvem</div>
            {valg(
              hvem,
              (h) => {
                setHvem(h);
                const ider = utvalg(h).map((e) => e.elevId);
                if (ider.length) begynn(ider);
              },
              [
                { id: "alle", navn: "Hele gruppa", tall: elever.length },
                {
                  id: "ikke",
                  navn: "Bare de jeg ikke kan",
                  tall: utvalg("ikke").length,
                },
                {
                  id: "nye",
                  navn: "Ikke øvd på ennå",
                  tall: utvalg("nye").length,
                },
              ],
            )}
          </div>
          <div className="mb-6">
            <div className="mb-2 text-[13px] font-semibold">
              Foran på kortet
            </div>
            {valg(
              foran,
              (f) => {
                setForan(f);
                setSnudd(false);
              },
              [
                { id: "bilde", navn: "Bilde, gjett navnet" },
                { id: "navn", navn: "Navn, se for deg eleven" },
              ],
            )}
          </div>
          <div className="mb-6">
            <Knapp onClick={() => begynn(utvalg(hvem).map((e) => e.elevId))}>
              Stokk på nytt
            </Knapp>
          </div>
          <p className="text-[13px] leading-[19px] text-blekk-svak">
            Hvem du kan, ligger bare på denne maskinen. Ingenting av dette blir
            delt eller eksportert.
          </p>
        </div>

        <div className="relative flex flex-col items-center justify-center p-6">
          <div className="absolute inset-x-10 top-6 flex items-baseline gap-4 text-blekk-dempet">
            <span>
              <b className="font-medium text-blekk">{Math.min(i + 1, n)}</b> av{" "}
              {n}
            </span>
            <span className="h-1 flex-1 self-center overflow-hidden rounded-sm bg-flate">
              <span
                className="block h-full bg-aksent transition-[width] duration-[260ms]"
                style={{ width: `${n ? Math.round((i / n) * 100) : 0}%` }}
              />
            </span>
            <span>
              <b className="font-medium text-blekk">{antKan}</b> sitter
            </span>
            <span>
              <b className="font-medium text-blekk">{svar.length - antKan}</b>{" "}
              øver
            </span>
          </div>

          {!ferdig && (
            <>
              <div className={`navnekort-bunke ${hopp ? "uten" : ""}`}>
                {/* Det øverste kortet sist, så det ligger over. */}
                {[2, 1, 0]
                  .filter((d) => i + d < n)
                  .map((d) => kort(rekke[i + d], d))}
              </div>
              <div className="mt-7 flex gap-3">
                <Knapp onClick={() => velg(false)}>
                  <span className="text-[#8a5a00]">← Ikke ennå</span>
                </Knapp>
                <Knapp
                  variant="stille"
                  disabled={svar.length === 0}
                  onClick={angre}
                >
                  Angre
                </Knapp>
                <Knapp onClick={() => velg(true)}>
                  <span className="text-lys-gronn">Kan →</span>
                </Knapp>
              </div>
            </>
          )}

          {ferdig && (
            <div className="text-center">
              <div className="mb-1 text-[40px] font-medium leading-[48px] tracking-[-.02em] tabular-nums">
                {antKan} av {n} sitter
              </div>
              {rest.length > 0 && (
                <>
                  <div className="mt-1.5 text-blekk-dempet">
                    Disse kommer igjen neste gang:
                  </div>
                  <div className="mx-auto my-5 flex max-w-[520px] flex-wrap justify-center gap-3">
                    {rest.map((id) => (
                      <div
                        key={id}
                        className="flex w-20 flex-col items-center gap-1.5 text-[13px]"
                      >
                        {bilde(id, 48, true)}
                        {av.get(id)?.fornavn}
                      </div>
                    ))}
                  </div>
                </>
              )}
              <div className="mt-4 flex justify-center gap-3">
                {rest.length > 0 && (
                  <Knapp variant="primar" onClick={() => begynn(rest)}>
                    Øv på de {rest.length} igjen
                  </Knapp>
                )}
                <Knapp onClick={() => begynn(elever.map((e) => e.elevId))}>
                  Alle på nytt
                </Knapp>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
