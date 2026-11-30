import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  hentMentornotater,
  nyEkstraSamtale,
  rundeoversikt,
  rundetall,
  treffer,
  type Mentornotater,
  type Mentorsamtale,
  type Rundeelev,
} from "../../data/mentornotater";
import type { Samtalemal, Samtalerunde } from "../../data/samtalerunde";
import { endreElevnotat } from "../../data/elevnotat";
import { hentOnsker, type Onske } from "../../data/onsker";
import { hentAlleElever } from "../../data/elever";
import { lyttElever, lyttVurderinger } from "../../data/endringer";
import { kortDag as kortDag0 } from "../../data/vurderingsoversikt";

/** «tir 10.11», eller «uten dato» for en dag som ikke har fått dato. */
const kortDag = (iso: string) => (iso ? kortDag0(iso) : "uten dato");
import { Bryter, Filterlenke, Knapp } from "../../ui/felles";
import { Elevfoto } from "../../ui/Elevfoto";
import { Markdown } from "../../ui/Notattekst";
import { Notat } from "../../ui/Notat";

type Elev = { elevId: string; fornavn: string; etternavn: string };
type Filter = "alle" | "holdt" | "motteIkke" | "ikke" | "folg";

/**
 * Notatene fra mentorsamtalene samlet (ARBEIDSLISTE §37, tegningene
 * Mentornotater og UnslopMentor): les alle notatene uten å klikke deg inn
 * på hver elev.
 *
 * - Én runde: samtalene under hverandre, dato i margen, notatet i midten,
 *   målene til høyre (38.9). Tall, søk som markerer treff, filter, og hver
 *   samtale kan lukkes.
 * - Hele året: elev × runde.
 * - Navnet åpner et ark med alle samtalene med eleven.
 *
 * Bare for læreren (37.5): ingenting her går ut av appen.
 */
export function Notater({
  skolearId,
  runder,
  rundeId,
  elever,
  onApneElev,
  onNyRunde,
}: {
  skolearId: string;
  runder: Samtalerunde[];
  /** runden arket står i; den vises først */
  rundeId: string;
  elever: Elev[];
  onApneElev: (elevId: string) => void;
  /** «+ Ny runde» i Hele året */
  onNyRunde: () => void;
}) {
  const [data, setData] = useState<Mentornotater | null>(null);
  const [onsker, setOnsker] = useState<Onske[]>([]);
  const [alleNavn, setAlleNavn] = useState<Map<string, string>>(new Map());
  const last = useCallback(async () => {
    const [d, o, a] = await Promise.all([
      hentMentornotater(skolearId),
      hentOnsker(),
      hentAlleElever(),
    ]);
    setData(d);
    setOnsker(o);
    setAlleNavn(
      new Map(a.map((e) => [e.id, `${e.fornavn} ${e.etternavn.slice(0, 1)}.`])),
    );
  }, [skolearId]);
  useEffect(() => {
    void last();
  }, [last]);
  useEffect(() => lyttElever(() => void last()), [last]);
  useEffect(() => lyttVurderinger(() => void last()), [last]);

  const [vis, setVis] = useState<"runde" | "aar">("runde");
  const [runde, setRunde] = useState(rundeId);
  const [sok, setSok] = useState("");
  const [filter, setFilter] = useState<Filter>("alle");
  const [lukket, setLukket] = useState<Set<string>>(new Set());
  const [ark, setArk] = useState<string | null>(null);

  const naa = useMemo(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }, [data]);

  const navn = new Map(
    elever.map((e) => [e.elevId, `${e.fornavn} ${e.etternavn}`]),
  );
  const ider = elever.map((e) => e.elevId);
  const rader = data ? rundeoversikt(runde, ider, data, naa) : [];
  const tall = rundetall(rader);
  const synlige = rader.filter((r) => {
    if (filter === "holdt" && r.status !== "holdt") return false;
    if (filter === "motteIkke" && r.status !== "motteIkke") return false;
    if (filter === "ikke" && r.status !== "planlagt" && r.status !== "ikke")
      return false;
    if (filter === "folg" && !r.samtale?.folgesOpp) return false;
    return treffer(r, navn.get(r.elevId) ?? "", sok);
  });

  if (!data) return null;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[200px_minmax(0,1fr)] text-[calc(14px*var(--tekst-skala))]">
      {/* Navnene: et klikk åpner arket med alle samtalene (37.3). */}
      <nav className="overflow-auto border-r border-linje-svak py-4 pl-6 pr-3">
        <div className="mb-2 px-2 text-[13px] font-semibold">
          {runder.find((r) => r.id === runde)?.navn ?? ""}
        </div>
        {rader.map((r) => (
          <button
            key={r.elevId}
            onClick={() => setArk(r.elevId)}
            className={`flex h-8 w-full items-center gap-2 rounded-vanlig px-2 text-left hover:bg-flate-svak ${
              ark === r.elevId ? "bg-valgt" : ""
            } ${r.status === "holdt" ? "" : "text-blekk-dempet"}`}
          >
            <span className="min-w-0 flex-1 truncate">
              {navn.get(r.elevId)}
            </span>
            <span className="text-[12.5px] tabular-nums text-blekk-svak">
              {r.samtale?.dato ? kortDag0(r.samtale.dato).split(" ")[1] : ""}
            </span>
          </button>
        ))}
      </nav>

      <div className="overflow-auto pb-12 pl-10 pr-12 pt-5">
        <div className="mb-6 flex flex-wrap items-center gap-6">
          <Bryter
            verdi={vis}
            settVerdi={(v) => setVis(v as "runde" | "aar")}
            valg={[
              { id: "runde", navn: "Én runde" },
              { id: "aar", navn: "Hele året" },
            ]}
          />
          {vis === "runde" && runder.length > 1 && (
            <Bryter
              verdi={runde}
              settVerdi={(id) => {
                setRunde(id);
                setFilter("alle");
              }}
              valg={runder.map((r) => ({ id: r.id, navn: r.navn }))}
            />
          )}
          {vis === "runde" && (
            <>
              <input
                value={sok}
                onChange={(e) => setSok(e.target.value)}
                placeholder="Søk i notatene"
                className="h-[34px] w-[280px] rounded-vanlig px-3 shadow-[inset_0_0_0_1px_var(--color-linje)] outline-none placeholder:text-blekk-svak focus:shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
              />
              <span className="flex-1" />
              <Knapp
                variant="stille"
                onClick={() =>
                  setLukket(lukket.size > 0 ? new Set() : new Set(ider))
                }
              >
                {lukket.size > 0 ? "Åpne alle" : "Lukk alle"}
              </Knapp>
            </>
          )}
        </div>

        {vis === "runde" ? (
          <>
            <div className="mb-3 flex flex-wrap gap-6 text-blekk-dempet">
              {(
                [
                  [tall.holdt, "holdt"],
                  [tall.motteIkke, "møtte ikke"],
                  [tall.igjen, "igjen"],
                  [tall.malSatt, "mål satt"],
                  [tall.folgesOpp, "følges opp"],
                ] as const
              ).map(([n, t]) => (
                <span key={t}>
                  <b className="mr-1.5 font-medium tabular-nums text-blekk">
                    {n}
                  </b>
                  {t}
                </span>
              ))}
            </div>
            <div className="mb-8 flex flex-wrap gap-4">
              {(
                [
                  ["alle", "Alle"],
                  ["holdt", "Holdt"],
                  ["motteIkke", "Møtte ikke"],
                  ["ikke", "Ikke holdt ennå"],
                  ["folg", "Følges opp"],
                ] as const
              ).map(([id, t]) => (
                <Filterlenke
                  key={id}
                  pa={filter === id}
                  onKlikk={() => setFilter(id)}
                >
                  {t}
                </Filterlenke>
              ))}
            </div>
            {sok.trim() && (
              <p className="mb-6 text-blekk-dempet">
                {synlige.length}{" "}
                {synlige.length === 1 ? "samtale nevner" : "samtaler nevner"} «
                {sok.trim()}»
              </p>
            )}
            {synlige.map((r) => (
              <Samtalerad
                key={r.elevId}
                r={r}
                navn={navn.get(r.elevId) ?? ""}
                sok={sok}
                lukket={lukket.has(r.elevId) && !sok.trim()}
                onVeksle={() => {
                  const l = new Set(lukket);
                  if (l.has(r.elevId)) l.delete(r.elevId);
                  else l.add(r.elevId);
                  setLukket(l);
                }}
                onApne={() => setArk(r.elevId)}
              />
            ))}
            {synlige.length === 0 && (
              <p className="text-blekk-dempet">Ingen samtaler her.</p>
            )}
          </>
        ) : (
          <Aret
            runder={runder}
            elever={elever}
            data={data}
            naa={naa}
            onApne={setArk}
            onNyRunde={onNyRunde}
          />
        )}
      </div>

      {ark && (
        <Elevark
          elevId={ark}
          navn={navn.get(ark) ?? ""}
          runder={runder}
          data={data}
          trives={onsker
            .filter((o) => o.elevId === ark)
            .map((o) => alleNavn.get(o.onskerElevId) ?? "")
            .filter(Boolean)}
          forrige={ider[ider.indexOf(ark) - 1]}
          neste={ider[ider.indexOf(ark) + 1]}
          onBla={setArk}
          onLukk={() => setArk(null)}
          onApneElev={() => onApneElev(ark)}
          onEkstra={async () => {
            const d = new Date();
            const kl = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
            await nyEkstraSamtale(skolearId, ark, kl);
            await last();
          }}
          onLagreNotat={async (id, tekst) => {
            await endreElevnotat(id, { tekst });
            await last();
          }}
        />
      )}
    </div>
  );
}

/** Ett notat i runden: dato i margen, notatet i midten, mål til høyre. */
function Samtalerad({
  r,
  navn,
  sok,
  lukket,
  onVeksle,
  onApne,
}: {
  r: Rundeelev;
  navn: string;
  sok: string;
  lukket: boolean;
  onVeksle: () => void;
  onApne: () => void;
}) {
  const s = r.samtale;
  const holdt = r.status === "holdt";
  return (
    <section className="mb-11 grid grid-cols-[120px_minmax(0,1fr)_260px] gap-6">
      <div className="text-blekk-dempet">
        {s ? (
          <>
            <span className="block tabular-nums">{kortDag(s.dato)}</span>
            <span className="block tabular-nums">
              {s.klokkeslett}
              {holdt ? `, ${s.varighetMin} min` : ""}
            </span>
            {holdt && (
              <small className="mt-0.5 block text-[12.5px] text-blekk-svak">
                {s.medForesatt ? "med foresatt" : "eleven alene"}
              </small>
            )}
          </>
        ) : (
          <span className="text-blekk-svak">ikke planlagt</span>
        )}
      </div>
      <div className="min-w-0">
        <h3
          onClick={onVeksle}
          className="mb-2.5 flex cursor-pointer items-center gap-3 text-[16px] font-semibold"
        >
          <Elevfoto elevId={r.elevId} storrelse={36} navn={navn} initialer />
          <button
            onClick={(e) => {
              e.stopPropagation();
              onApne();
            }}
            className="hover:text-aksent"
          >
            {navn}
          </button>
          {s?.folgesOpp && (
            <em className="text-[13px] font-medium not-italic text-[#8a5a00]">
              følges opp
            </em>
          )}
        </h3>
        {holdt ? (
          <div
            className={`max-w-[62ch] leading-[21px] ${
              lukket ? "line-clamp-1 text-blekk-dempet" : ""
            }`}
          >
            {sok.trim() ? (
              <Merket tekst={s?.notat ?? ""} sok={sok} />
            ) : s?.notat?.trim() ? (
              <Markdown tekst={s.notat} />
            ) : (
              <span className="text-blekk-svak">Ingen notat.</span>
            )}
          </div>
        ) : (
          <p className="text-blekk-dempet">
            {r.status === "motteIkke"
              ? "Møtte ikke."
              : r.status === "planlagt"
                ? `Planlagt ${s!.dato ? `${kortDag(s!.dato)} ` : ""}kl. ${s!.klokkeslett}. Notatet kommer her når samtalen er holdt.`
                : "Ikke planlagt i denne runden."}
          </p>
        )}
      </div>
      <div>
        {r.tilNeste.length > 0 && (
          <>
            <div className="mb-1 text-[13px] font-semibold">
              Mål til neste gang
            </div>
            {r.tilNeste.map((m) => (
              <Mallinje key={m.id} m={m} />
            ))}
          </>
        )}
        {r.fraForrige.length > 0 && (
          <>
            <div className="mb-1 mt-4 text-[13px] font-semibold">
              Fra forrige gang
            </div>
            {r.fraForrige.map((m) => (
              <Mallinje key={m.id} m={m} vurdert />
            ))}
          </>
        )}
      </div>
    </section>
  );
}

function Mallinje({ m, vurdert }: { m: Samtalemal; vurdert?: boolean }) {
  return (
    <div className="flex items-baseline gap-3 py-0.5 leading-5">
      <span className="flex-1">{m.tekst}</span>
      {vurdert && (
        <span
          className={`text-[13px] ${m.nadd ? "text-lys-gronn" : "text-[#8a5a00]"}`}
        >
          {m.nadd ? "Nådd" : "Ikke nådd"}
        </span>
      )}
    </div>
  );
}

/** Notatet som ren tekst, med treffene markert. */
function Merket({ tekst, sok }: { tekst: string; sok: string }) {
  const q = sok.trim().toLocaleLowerCase("nb-NO");
  const linjer = tekst
    .split("\n")
    .map((l) => l.replace(/^\s*([-*]|#+|\[[ x]\])\s*/, ""))
    .filter((l) => l.trim());
  return (
    <>
      {linjer.map((l, i) => {
        const k = l.toLocaleLowerCase("nb-NO").indexOf(q);
        return (
          <p key={i} className="mb-1.5">
            {k < 0 ? (
              l
            ) : (
              <>
                {l.slice(0, k)}
                <mark className="rounded-sm bg-valgt text-blekk">
                  {l.slice(k, k + q.length)}
                </mark>
                {l.slice(k + q.length)}
              </>
            )}
          </p>
        );
      })}
    </>
  );
}

/** Hele året (37.4): elev × runde, med starten av notatet og én mållinje. */
function Aret({
  runder,
  elever,
  data,
  naa,
  onApne,
  onNyRunde,
}: {
  runder: Samtalerunde[];
  elever: Elev[];
  data: Mentornotater;
  naa: string;
  onApne: (elevId: string) => void;
  onNyRunde: () => void;
}) {
  const ider = elever.map((e) => e.elevId);
  const perRunde = new Map(
    runder.map((r) => [
      r.id,
      new Map(rundeoversikt(r.id, ider, data, naa).map((x) => [x.elevId, x])),
    ]),
  );
  return (
    <div className="overflow-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="text-[13px]">
            <th className="w-[180px] pb-3 pr-4 font-semibold">Elev</th>
            {runder.map((r) => (
              <th key={r.id} className="pb-3 pr-4 font-semibold">
                {r.navn}
              </th>
            ))}
            <th className="w-[130px] pb-3">
              <button
                onClick={onNyRunde}
                className="font-normal text-aksent hover:underline"
              >
                + Ny runde
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {elever.map((e) => (
            <tr key={e.elevId} className="align-top">
              <td className="py-3 pr-4">
                <button
                  onClick={() => onApne(e.elevId)}
                  className="flex items-center gap-2.5 text-left hover:text-aksent"
                >
                  <Elevfoto
                    elevId={e.elevId}
                    storrelse={24}
                    navn={`${e.fornavn} ${e.etternavn}`}
                    initialer
                  />
                  {e.fornavn} {e.etternavn}
                </button>
              </td>
              {runder.map((r) => {
                const x = perRunde.get(r.id)?.get(e.elevId);
                const s = x?.samtale;
                const mal = x?.tilNeste.map((m) => m.tekst) ?? [];
                return (
                  <td key={r.id} className="py-3 pr-4">
                    <button
                      onClick={() => onApne(e.elevId)}
                      className="block w-full max-w-[280px] rounded-vanlig text-left hover:bg-flate-svak"
                    >
                      <span className="block text-[13px] tabular-nums text-blekk-dempet">
                        {s?.dato ? kortDag(s.dato) : "–"}
                        {x?.status === "motteIkke" ? ", møtte ikke" : ""}
                      </span>
                      {x?.status === "holdt" && s?.notat?.trim() && (
                        <span className="line-clamp-2 text-[13.5px]">
                          {s.notat.replace(/[#*\-[\]]/g, "").trim()}
                        </span>
                      )}
                      {mal.length > 0 && (
                        <span
                          title={mal.join("\n")}
                          className="mt-1 block truncate text-[13px] text-blekk-svak"
                        >
                          Mål: {mal.join(", ")}
                        </span>
                      )}
                    </button>
                  </td>
                );
              })}
              <td />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Arket per elev (37.3): alle samtalene som tidslinje. */
function Elevark({
  elevId,
  navn,
  runder,
  data,
  trives,
  forrige,
  neste,
  onBla,
  onLukk,
  onApneElev,
  onEkstra,
  onLagreNotat,
}: {
  elevId: string;
  navn: string;
  runder: Samtalerunde[];
  data: Mentornotater;
  trives: string[];
  forrige?: string;
  neste?: string;
  onBla: (elevId: string) => void;
  onLukk: () => void;
  onApneElev: () => void;
  onEkstra: () => Promise<void>;
  onLagreNotat: (notatId: string, tekst: string) => Promise<void>;
}) {
  const samtaler: Mentorsamtale[] = data.samtaler
    .filter((s) => s.elevId === elevId)
    .reverse();
  const apneMal = data.mal.filter((m) => m.elevId === elevId && !m.nadd);
  const rundenavn = (id: string | null) =>
    runder.find((r) => r.id === id)?.navn ?? "Ekstra samtale";

  // Esc lukker arket, ikke runden under.
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (
        (e.target as HTMLElement).closest?.(
          "input, textarea, [contenteditable]",
        )
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onLukk();
    };
    window.addEventListener("keydown", tast, true);
    return () => window.removeEventListener("keydown", tast, true);
  }, [onLukk]);

  return createPortal(
    <div
      data-esc-forst
      role="dialog"
      aria-label={navn}
      className="fixed inset-y-4 right-4 z-[60] flex w-[min(640px,calc(100%-32px))] flex-col overflow-hidden rounded-[16px] bg-ark text-[calc(14px*var(--tekst-skala))] shadow-[var(--shadow-ark)]"
    >
      <div className="flex shrink-0 items-center gap-3 border-b border-linje-svak px-6 py-4">
        <Elevfoto elevId={elevId} storrelse={40} navn={navn} initialer />
        <span className="text-[20px] font-medium">{navn}</span>
        <span className="flex-1" />
        <Knapp
          variant="stille"
          disabled={!forrige}
          onClick={() => forrige && onBla(forrige)}
        >
          Forrige
        </Knapp>
        <Knapp
          variant="stille"
          disabled={!neste}
          onClick={() => neste && onBla(neste)}
        >
          Neste
        </Knapp>
        <Knapp onClick={onLukk}>Lukk</Knapp>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <div className="text-[13px] font-semibold">Trives med</div>
            <div className="text-blekk-dempet">
              {trives.length ? trives.join(", ") : "Ingen registrert"}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold">Følges opp</div>
            <div className="text-blekk-dempet">
              {apneMal.length
                ? apneMal.map((m) => m.tekst).join(", ")
                : "Ingenting åpent"}
            </div>
          </div>
          <Knapp onClick={onApneElev}>Åpne elevkort</Knapp>
        </div>
        <div className="mb-4 flex items-center gap-3">
          <h3 className="text-[13px] font-semibold">Samtalene</h3>
          <span className="flex-1" />
          <button
            onClick={() => void onEkstra()}
            className="text-aksent hover:underline"
          >
            + Ekstra samtale
          </button>
        </div>
        {samtaler.length === 0 && (
          <p className="text-blekk-dempet">Ingen samtaler ennå.</p>
        )}
        {samtaler.map((s) => {
          const mal = data.mal.filter((m) => m.samtaleId === s.samtaleId);
          return (
            <div
              key={s.samtaleId}
              className="mb-7 grid grid-cols-[110px_minmax(0,1fr)] gap-5"
            >
              <div className="text-blekk-dempet">
                <span className="block tabular-nums">{kortDag(s.dato)}</span>
                <small className="block text-[12.5px] text-blekk-svak">
                  {rundenavn(s.rundeId)}
                </small>
              </div>
              <div className="min-w-0">
                {!s.motte ? (
                  <p className="text-blekk-dempet">Møtte ikke.</p>
                ) : s.notatId ? (
                  <Notat
                    key={s.notatId}
                    verdi={s.notat ?? ""}
                    minHoyde={24}
                    plassholder="Skriv notat fra samtalen"
                    onForlat={(t) => {
                      if (t !== (s.notat ?? ""))
                        void onLagreNotat(s.notatId!, t);
                    }}
                  />
                ) : (
                  <p className="text-blekk-svak">Ingen notat.</p>
                )}
                {mal.length > 0 && (
                  <div className="mt-2 text-[13px] text-blekk-dempet">
                    Mål:{" "}
                    {mal
                      .map((m) => m.tekst + (m.nadd ? " (nådd)" : ""))
                      .join(", ")}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}
