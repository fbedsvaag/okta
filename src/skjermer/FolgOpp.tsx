import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hentMentorklasse } from "../data/samtalerunde";
import type { Skolear } from "../data/skolear";
import type { FagIAr } from "../data/fag";
import { hentOktrader } from "../data/oktrader";
import { hentElever, type ElevRad } from "../data/elever";
import {
  angreFulgtOpp,
  byggFolgOpp,
  GRUNNAVN,
  grunnord,
  hentAvtalerTilFolgOpp,
  hentFrister,
  hentFulgt,
  hentFulgtIDag,
  settFulgtOpp,
  siden,
  type Folgopprad,
  type Grunnslag,
  samtaletekst,
} from "../data/folgopp";
import { leggTilMal } from "../data/samtalerunde";
import { lyttElever, lyttVurderinger } from "../data/endringer";
import { idag } from "../db";
import { useArk } from "../ui/Arkstabel";
import { Bryter, Fagfirkant } from "../ui/felles";
import { Elevfoto } from "../ui/Elevfoto";
import { Skarprikk } from "../ui/Skarprikk";
import { Tastestripe, Tasthint } from "../ui/Tastestripe";
import { Tomside } from "../ui/Tomside";
import { Velger } from "../ui/Velger";
import { leggTilAngring, sisteAngring } from "../ui/angre";
import { visToast } from "../ui/Toast";
import { iFelt } from "../data/oktkart";
import { MENTORORD } from "../data/mentorord";

/** Fargen på det første ordet i grunnen (41.2). */
const ORDFARGE: Record<Grunnslag, string> = {
  rod: "text-feil",
  ikkesett: "text-blekk",
  borte: "text-blekk",
  frist: "text-varsel",
  avtale: "text-aksent",
};

const SKAR: Record<string, "g" | "y" | "r"> = {
  gronn: "g",
  gul: "y",
  rod: "r",
};

type Rekkefolge = "nyeste" | "eldste" | "navn";

/**
 * Følg opp (ARBEIDSLISTE 41.2, lerretet UnslopFolgOpp), fra «Se alle» på
 * I dag. Filtrene er faner med antall. Én rad per elev, ikke kort: grunnen
 * er én setning med farget første ord. Avkrysningen først i raden er
 * «fulgt opp»; raden går ned til «Fulgt opp i dag», og ⌘Z angrer. Notat og
 * Til samtale står bare på valgt rad. Taster: ↑↓, mellomrom, N, S, ↵.
 */
export function FolgOpp({
  skolear,
  fag,
  onTilbake,
}: {
  skolear: Skolear;
  fag: FagIAr[];
  onTilbake: () => void;
}) {
  const [rader, setRader] = useState<Folgopprad[] | null>(null);
  const [ferdige, setFerdige] = useState<Folgopprad[]>([]);
  const [elever, setElever] = useState<Map<string, ElevRad>>(new Map());
  const [filter, setFilter] = useState<Grunnslag | "alle">("alle");
  const [fagFilter, setFagFilter] = useState("");
  const [rekke, setRekke] = useState<Rekkefolge>("nyeste");
  const [valgt, setValgt] = useState(0);
  const [ut, setUt] = useState<Set<string>>(new Set());
  const liste = useRef<HTMLDivElement>(null);
  const ark = useArk();
  // Mentoravtaler viser klassen når hele gruppa går i samme (29.7).
  const [mentorklasse, setMentorklasse] = useState<string | null>(null);
  useEffect(() => {
    void hentMentorklasse(skolear.id).then(setMentorklasse);
  }, [skolear.id]);

  const last = useCallback(async () => {
    const [o, f, a, fulgt, iDag, e] = await Promise.all([
      hentOktrader(skolear.id),
      hentFrister(skolear.id),
      hentAvtalerTilFolgOpp(),
      hentFulgt(),
      hentFulgtIDag(),
      hentElever(skolear.id),
    ]);
    setElever(new Map(e.map((x) => [x.id, x])));
    // Det som er fulgt opp i dag, telles ikke som fulgt her: raden står i
    // «Fulgt opp i dag» så avkrysningen kan tas av igjen.
    const tidligere = new Set([...fulgt].filter((k) => !iDag.has(k)));
    const alle = byggFolgOpp({
      rader: o,
      frister: f,
      avtaler: a,
      fulgt: tidligere,
    });
    const erFerdig = (r: Folgopprad) =>
      r.grunner.every((g) => iDag.has(`${r.elevId}|${g.nokkel}`));
    setRader(
      alle
        .filter((r) => !erFerdig(r))
        .map((r) => ({
          ...r,
          grunner: r.grunner.filter(
            (g) => !iDag.has(`${r.elevId}|${g.nokkel}`),
          ),
        })),
    );
    setFerdige(alle.filter(erFerdig));
  }, [skolear.id]);
  useEffect(() => {
    void last();
  }, [last]);
  useEffect(() => lyttVurderinger(() => void last()), [last]);
  useEffect(() => lyttElever(() => void last()), [last]);
  useEffect(() => {
    liste.current?.focus({ preventScroll: true });
  }, [rader === null]);

  const fagAv = useMemo(() => new Map(fag.map((f) => [f.id, f])), [fag]);
  const navn = (r: Folgopprad) => {
    const e = elever.get(r.elevId);
    return e ? `${e.fornavn} ${e.etternavn}` : "Elev";
  };
  const iFag = (r: Folgopprad) =>
    !fagFilter ||
    (fagFilter === "mentor" ? !r.skolearFagId : r.skolearFagId === fagFilter);
  const sorter = (l: Folgopprad[]) =>
    [...l].sort((a, b) =>
      rekke === "navn"
        ? navn(a).localeCompare(navn(b), "nb")
        : rekke === "eldste"
          ? a.dato.localeCompare(b.dato)
          : b.dato.localeCompare(a.dato),
    );

  if (!rader) return null;
  const iFaget = rader.filter(iFag);
  const synlige = sorter(
    iFaget.filter(
      (r) => filter === "alle" || r.grunner.some((g) => g.slag === filter),
    ),
  );
  const antall = (s: Grunnslag | "alle") =>
    s === "alle"
      ? iFaget.length
      : iFaget.filter((r) => r.grunner.some((g) => g.slag === s)).length;
  const i = idag();
  const nokkel = (r: Folgopprad) => `${r.elevId}|${r.skolearFagId ?? ""}`;
  const v = Math.min(valgt, Math.max(0, synlige.length - 1));
  const valgtRad = synlige[v];

  async function ferdig(r: Folgopprad) {
    // Raden glir ut først (DESIGN §8: rolig, ingen sprett), så lagres det.
    setUt((s) => new Set(s).add(nokkel(r)));
    await new Promise((x) => window.setTimeout(x, 300));
    await settFulgtOpp(
      r.elevId,
      r.grunner.map((g) => g.nokkel),
    );
    const tekst = `Fulgt opp ${navn(r)}`;
    leggTilAngring({ tekst, angre: () => undefined });
    visToast(tekst, { angring: sisteAngring() ?? undefined });
    setUt((s) => {
      const n = new Set(s);
      n.delete(nokkel(r));
      return n;
    });
    await last();
  }

  async function tilSamtale(r: Folgopprad) {
    const tekst = samtaletekst(r.grunner);
    if (tekst) await leggTilMal(r.elevId, null, tekst);
    await ferdig(r);
  }

  function tast(e: React.KeyboardEvent) {
    if (iFelt(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setValgt(
        Math.max(
          0,
          Math.min(synlige.length - 1, v + (e.key === "ArrowDown" ? 1 : -1)),
        ),
      );
      return;
    }
    if (!valgtRad) return;
    if (e.key === " ") {
      e.preventDefault();
      void ferdig(valgtRad);
    } else if (e.key === "n" || e.key === "N") {
      e.preventDefault();
      ark.apneElev(valgtRad.elevId);
    } else if (e.key === "s" || e.key === "S") {
      e.preventDefault();
      void tilSamtale(valgtRad);
    } else if (e.key === "Enter") {
      e.preventDefault();
      ark.apneElev(valgtRad.elevId);
    }
  }

  function Rad({
    r,
    nr,
    erFerdig,
  }: {
    r: Folgopprad;
    nr: number;
    erFerdig?: boolean;
  }) {
    const f = r.skolearFagId ? fagAv.get(r.skolearFagId) : undefined;
    const erValgt = !erFerdig && nr === v;
    const g = r.grunner[0];
    const [ord, rest] = g ? grunnord(g.tekst) : ["", ""];
    return (
      <div
        onClick={() => !erFerdig && setValgt(nr)}
        className={`folg-rad grid h-[58px] grid-cols-[22px_36px_minmax(0,220px)_minmax(0,1fr)_76px_64px_200px] items-center gap-x-3.5 rounded-vanlig px-3 ${
          erValgt ? "bg-valgt" : "hover:bg-flate-svak"
        } ${ut.has(nokkel(r)) ? "folg-ut" : ""} ${erFerdig ? "text-blekk-dempet" : ""}`}
      >
        <input
          type="checkbox"
          checked={!!erFerdig}
          aria-label={
            erFerdig ? `Ta av fulgt opp for ${navn(r)}` : `Fulgt opp ${navn(r)}`
          }
          onChange={() =>
            erFerdig
              ? void angreFulgtOpp(
                  r.elevId,
                  r.grunner.map((x) => x.nokkel),
                ).then(last)
              : void ferdig(r)
          }
          onClick={(e) => e.stopPropagation()}
          className="h-[18px] w-[18px] accent-[var(--color-aksent)]"
        />
        <Elevfoto elevId={r.elevId} storrelse={36} navn={navn(r)} />
        <span className="flex min-w-0 items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              ark.apneElev(r.elevId);
            }}
            className="truncate text-left text-[calc(14px*var(--tekst-skala))] hover:underline"
          >
            {navn(r)}
          </button>
          <span className="flex shrink-0 items-center gap-1.5 text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
            {f ? (
              <>
                <Fagfirkant farge={f.farge} />
                {f.kode}
              </>
            ) : (
              (mentorklasse ?? MENTORORD.rolle)
            )}
          </span>
        </span>
        <span
          title={r.grunner.map((x) => x.tekst).join("\n")}
          className="truncate text-[calc(14px*var(--tekst-skala))]"
        >
          {ord && (
            <span
              className={`font-medium ${erFerdig ? "" : g ? ORDFARGE[g.slag] : ""}`}
            >
              {ord}
            </span>
          )}
          <span className={erFerdig ? "" : "text-blekk-dempet"}>{rest}</span>
          {r.grunner.length > 1 && (
            <span className="text-blekk-svak">
              , og {r.grunner.length - 1} til
            </span>
          )}
        </span>
        <span className={`flex gap-[5px] ${erFerdig ? "opacity-50" : ""}`}>
          {r.innsats.map((x, j) =>
            x && SKAR[x] ? (
              <Skarprikk key={j} slag={SKAR[x]} storrelse={11} />
            ) : (
              <Skarprikk key={j} slag="t" storrelse={11} />
            ),
          )}
        </span>
        <span className="text-right text-[calc(13px*var(--tekst-skala))] tabular-nums text-blekk-svak">
          {r.dato ? siden(r.dato, i) : ""}
        </span>
        <span className="flex justify-end gap-1">
          {erValgt && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  ark.apneElev(r.elevId);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-vanlig px-2.5 text-[calc(14px*var(--tekst-skala))] hover:bg-flate"
              >
                Notat
                <kbd className="font-sans text-[12px] text-blekk-svak">N</kbd>
              </button>
              <button
                title={`Legges som punkt på neste ${MENTORORD.samtale}`}
                onClick={(e) => {
                  e.stopPropagation();
                  void tilSamtale(r);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-vanlig px-2.5 text-[calc(14px*var(--tekst-skala))] hover:bg-flate"
              >
                Til samtale
                <kbd className="font-sans text-[12px] text-blekk-svak">S</kbd>
              </button>
            </>
          )}
        </span>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col">
        <div className="flex shrink-0 items-end gap-3 px-3 pt-1">
          <h1 className="text-[calc(24px*var(--tekst-skala))] font-medium leading-tight tracking-overskrift">
            Følg opp
          </h1>
          <span className="pb-0.5 text-[calc(14px*var(--tekst-skala))] tabular-nums text-blekk-dempet">
            {iFaget.length} igjen
          </span>
          <span className="flex-1" />
          <Velger
            variant="stille"
            etikett="Fag"
            verdi={fagFilter}
            settVerdi={setFagFilter}
            valg={[
              { verdi: "", tekst: "Alle fag" },
              ...fag.map((f) => ({
                verdi: f.id,
                tekst: f.kode,
                farge: f.farge,
                firkant: true,
              })),
              { verdi: "mentor", tekst: MENTORORD.samtaler },
            ]}
          />
          <Velger
            variant="stille"
            etikett="Rekkefølge"
            verdi={rekke}
            settVerdi={(x) => setRekke(x as Rekkefolge)}
            valg={[
              { verdi: "nyeste", tekst: "Nyeste først" },
              { verdi: "eldste", tekst: "Eldste først" },
              { verdi: "navn", tekst: "Etter navn" },
            ]}
          />
        </div>
        <div className="mt-3 shrink-0 border-b border-linje-medium px-3">
          <Bryter
            verdi={filter}
            settVerdi={(s) => {
              setFilter(s as Grunnslag | "alle");
              setValgt(0);
            }}
            valg={(
              ["alle", ...Object.keys(GRUNNAVN)] as (Grunnslag | "alle")[]
            ).map((s) => ({
              id: s,
              navn: s === "alle" ? "Alle" : GRUNNAVN[s],
              antall: antall(s),
            }))}
          />
        </div>

        <div
          ref={liste}
          tabIndex={0}
          onKeyDown={tast}
          aria-label="Elevene du skal følge opp"
          className="uten-fokusring min-h-0 flex-1 overflow-auto pb-6 pt-2 outline-none"
        >
          {synlige.length === 0 && ferdige.length === 0 ? (
            <Tomside
              tegning="folgopp"
              tittel="Ingen å følge opp her"
              tekst="Elever havner her når de er røde, borte, ikke skåret, har en frist som er passert eller en avtale fra en samtale."
              hoved={{ tekst: "Tilbake til I dag", onKlikk: onTilbake }}
            />
          ) : (
            <>
              {synlige.length === 0 && (
                <p className="px-3 py-6 text-brod text-blekk-dempet">
                  Ingen å følge opp her.
                </p>
              )}
              <div className="flex flex-col">
                {synlige.map((r, nr) => (
                  <div
                    key={nokkel(r)}
                    className="border-b border-linje-svak last:border-0"
                  >
                    {Rad({ r, nr })}
                  </div>
                ))}
              </div>
              {ferdige.length > 0 && (
                <section className="mt-8">
                  <h2 className="mb-1 flex items-baseline gap-2 border-b border-linje-medium px-3 pb-2 text-[calc(14px*var(--tekst-skala))] font-semibold">
                    Fulgt opp i dag
                    <span className="font-normal tabular-nums text-blekk-dempet">
                      {ferdige.length}
                    </span>
                  </h2>
                  {sorter(ferdige.filter(iFag)).map((r) => (
                    <div key={nokkel(r)}>
                      {Rad({ r, nr: -1, erFerdig: true })}
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      </div>
      <Tastestripe id="folgopp" klasse="shrink-0 justify-start gap-4 px-8">
        <Tasthint taster={["↑", "↓"]}>velg elev</Tasthint>
        <Tasthint taster={["mellomrom"]}>fulgt opp</Tasthint>
        <Tasthint taster={["N"]}>notat</Tasthint>
        <Tasthint taster={["S"]}>til samtale</Tasthint>
        <Tasthint taster={["↵"]}>åpne elevkortet</Tasthint>
        <Tasthint taster={["⌘Z"]}>angre</Tasthint>
        <span className="ml-auto text-blekk-svak">
          Hver lærer ser bare sine egne fag
        </span>
      </Tastestripe>
    </div>
  );
}
