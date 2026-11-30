import { useEffect, useRef, useState } from "react";
import { oppdater } from "../../db";
import { medlemmerAv, settMotte } from "../../data/samtale";
import {
  oppdaterResultat,
  settMuntlig,
  trekkOppgave,
  type Rubrikkvalg,
  type Vurderingsform,
} from "../../data/muntlig";
import { framdrift, type Utlagtdag } from "../../data/tidsplan";
import { varsleVurderinger } from "../../data/endringer";
import { taster } from "../../skala";
import { Elevfoto } from "../../ui/Elevfoto";
import { Markdownfelt } from "../../ui/Notattekst";
import { iFelt } from "../../data/oktkart";
import { tast as visTast } from "../../ui/taster";
import type { Muntligdata } from "./MuntligArk";
import { Rubrikkvelger } from "./Rubrikkvelger";

/**
 * Gjennomfør for en gruppesamtale (34.2): hele gruppa er inne samtidig.
 * Oppgaven og spørsmålene er felles; hver elev har sitt eget kort med
 * karakter, kriterier og notat. Tastene 1–6 gjelder eleven som er markert,
 * og markeringen går videre til neste uten karakter.
 */
export function GjennomforGruppe({
  data,
  utlagt,
  plass,
  onNeste,
  onApneElev,
  last,
}: {
  data: Muntligdata;
  utlagt: Utlagtdag[];
  /** gruppas plass i tidsplanen */
  plass: string;
  onNeste: () => void;
  onApneElev: (elevId: string) => void;
  last: () => Promise<void>;
}) {
  const v = data.vurdering;
  const ider = medlemmerAv(plass);
  const elever = ider
    .map((id) => data.elever.find((e) => e.elevId === id))
    .filter((e): e is NonNullable<typeof e> => !!e);
  const dag = utlagt.find((d) => d.rader.some((r) => r.elevId === plass));
  const rad = dag?.rader.find((r) => r.elevId === plass);
  const forste = data.samtale.get(ider[0]);
  const tema = forste?.tema ?? null;

  const [form, setForm] = useState<Vurderingsform>(data.oppsett.form);
  const [stilte, setStilte] = useState<number[]>(
    data.resultater.get(ider[0])?.stilte ?? [],
  );
  const [karakter, setKarakter] = useState<Map<string, string | null>>(
    () =>
      new Map(
        ider.map((id) => [id, data.resultater.get(id)?.skalaverdiId ?? null]),
      ),
  );
  const borte = (id: string) => data.samtale.get(id)?.motte === false;
  const [aktiv, setAktiv] = useState<string>(
    () => ider.find((id) => !karakter.get(id) && !borte(id)) ?? ider[0],
  );
  const [naa, setNaa] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNaa(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const tastekart = taster(data.verdier);
  const fraTast = new Map(
    data.verdier.map((x) => [tastekart.get(x.id) ?? "", x] as const),
  );
  const ordskala = data.verdier.some(
    (x) => x.teller_ikke === 0 && x.kode.length > 2,
  );

  async function settKarakter(elevId: string, id: string | null) {
    const ny = new Map(karakter).set(elevId, id);
    setKarakter(ny);
    // Markeringen går til neste i gruppa som mangler karakter.
    if (id) {
      const neste = ider.find((x) => x !== elevId && !ny.get(x) && !borte(x));
      if (neste) setAktiv(neste);
    }
    await oppdaterResultat(v.id, elevId, { skalaverdiId: id });
  }

  // 1–6 gjelder den markerte eleven når du ikke skriver; ⌘↵ er neste gruppe.
  const fersk = useRef({ settKarakter, fraTast, onNeste, aktiv });
  fersk.current = { settKarakter, fraTast, onNeste, aktiv };
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        fersk.current.onNeste();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || iFelt(e.target)) return;
      const x = fersk.current.fraTast.get(e.key);
      if (x) {
        e.preventDefault();
        void fersk.current.settKarakter(fersk.current.aktiv, x.id);
      }
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  }, []);

  if (elever.length === 0) return null;

  const kort = data.kort.find((k) => k.tittel === tema);
  const sporsmal = (kort?.sporsmal ?? []).filter((s) => s.trim());
  const p = rad && dag ? framdrift(rad, dag.dag.dato, naa) : null;
  const alleFerdig = ider.every((id) => karakter.get(id) || borte(id));
  const harKriterier = data.oppsett.rubrikk.kriterier.some((k) =>
    k.tekst.trim(),
  );

  /** Spørsmålene er stilt til gruppa: de lagres likt på alle. */
  async function lagreStilte(ny: number[]) {
    setStilte(ny);
    for (const id of ider) await oppdaterResultat(v.id, id, { stilte: ny });
  }

  async function trekk() {
    const trukket = [...data.samtale.values()]
      .map((s) => s.tema)
      .filter((t): t is string => !!t);
    const ny = trekkOppgave(
      data.kort.map((k) => k.tittel),
      trukket,
      data.oppsett.trekkFlere,
      tema,
    );
    if (!ny) return;
    for (const id of ider) {
      const s = data.samtale.get(id);
      if (s) await oppdater("samtale", s.id, { tema: ny });
    }
    await lagreStilte([]);
    varsleVurderinger();
    await last();
  }

  const sek =
    rad && p !== null ? Math.floor(p * data.oppsett.samtaleMin * 60) : 0;
  const tidTekst = rad
    ? `${rad.fra}–${rad.til}` +
      (p !== null
        ? ` · pågår · ${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, "0")} av ${data.oppsett.samtaleMin}:00`
        : alleFerdig
          ? " · ferdig"
          : "")
    : "";

  return (
    <div>
      <div className="flex items-center gap-3.5">
        <div className="min-w-0">
          <div className="truncate text-[24px] font-light tracking-[-.01em]">
            {elever.map((e) => e.fornavn).join(", ")}
          </div>
          <div className="text-[13px] tabular-nums text-blekk-svak">
            Gruppe på {elever.length}
            {tidTekst ? ` · ${tidTekst}` : ""}
          </div>
        </div>
        <span className="flex-1" />
        <button
          onClick={onNeste}
          className="flex h-[30px] shrink-0 items-center gap-1.5 rounded-full bg-aksent px-3.5 text-[13px] font-medium text-ark hover:bg-aksent-mork"
        >
          Neste gruppe
          <span className="text-[11px] opacity-60">{visTast("⌘↵")}</span>
        </button>
      </div>
      <div className="mb-[18px] mt-3.5 h-1.5 overflow-hidden rounded-[3px] bg-flate">
        <span
          className="block h-full rounded-[3px] bg-aksent/70 transition-[width] duration-1000 ease-linear"
          style={{
            width: `${alleFerdig ? 100 : Math.round((p ?? 0) * 100)}%`,
          }}
        />
      </div>

      <Overskrift>Trukket oppgave</Overskrift>
      <div className="flex items-baseline gap-1.5 text-[15px] font-medium">
        {tema ? `🎲 ${tema}` : "Ingen oppgave trukket ennå"}
        {data.kort.some((k) => k.tittel.trim()) && forste && (
          <button
            onClick={() => void trekk()}
            className="ml-1.5 text-[13px] font-normal text-aksent hover:underline"
          >
            {tema ? "Trekk ny" : "Trekk oppgave"}
          </button>
        )}
      </div>
      {kort?.beskrivelse && (
        <p className="mx-0.5 mb-1 mt-1.5 text-liten text-blekk-dempet">
          {kort.beskrivelse}
        </p>
      )}
      {sporsmal.map((q, i) => {
        const pa = stilte.includes(i);
        return (
          <button
            key={i}
            onClick={() =>
              void lagreStilte(
                pa ? stilte.filter((x) => x !== i) : [...stilte, i],
              )
            }
            className={`flex w-full items-start gap-2.5 py-[5px] text-left text-[13.5px] leading-snug transition-colors duration-200 ${
              pa ? "text-blekk-svak" : ""
            }`}
          >
            <span
              className={`mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] text-ark ${
                pa
                  ? "bg-aksent/50"
                  : "shadow-[inset_0_0_0_1.5px_var(--color-linje-sterk)]"
              }`}
            >
              {pa ? "✓" : ""}
            </span>
            {q}
          </button>
        );
      })}

      <div
        className="mt-[18px] grid gap-3"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))" }}
      >
        {elever.map((e) => {
          const id = e.elevId;
          const s = data.samtale.get(id);
          const res = data.resultater.get(id);
          const erBorte = borte(id);
          const erAktiv = aktiv === id;
          return (
            <section
              key={id}
              onPointerDown={() => setAktiv(id)}
              className={`min-w-0 rounded-[14px] p-3.5 transition-shadow duration-200 ${
                erAktiv
                  ? "bg-ark shadow-[inset_0_0_0_1.5px_var(--color-aksent),0_4px_14px_rgba(36,70,138,.1)]"
                  : "bg-flate-svak shadow-[inset_0_0_0_1px_var(--color-linje-svak)]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => onApneElev(id)}
                  title="Åpne elevkortet"
                  className="shrink-0"
                >
                  <Elevfoto
                    elevId={id}
                    storrelse={34}
                    navn={`${e.fornavn} ${e.etternavn}`}
                  />
                </button>
                <span
                  className={`min-w-0 flex-1 truncate text-[15px] font-medium ${
                    erBorte ? "text-blekk-svakest line-through" : ""
                  }`}
                >
                  {e.fornavn} {e.etternavn}
                </span>
                {s && (
                  <button
                    onClick={async () => {
                      await settMotte(s.id, erBorte);
                      varsleVurderinger();
                      await last();
                    }}
                    className="shrink-0 text-liten text-blekk-svak hover:text-blekk hover:underline"
                  >
                    {erBorte ? "Møtte likevel" : "Møtte ikke"}
                  </button>
                )}
              </div>

              {!erBorte && (
                <>
                  <div
                    className={`mt-3 ${
                      ordskala
                        ? "flex flex-col gap-1.5"
                        : "flex flex-wrap gap-1.5"
                    }`}
                  >
                    {data.verdier
                      .filter((x) => x.teller_ikke === 0)
                      .map((x) => {
                        const pa = karakter.get(id) === x.id;
                        const t = tastekart.get(x.id);
                        return (
                          <button
                            key={x.id}
                            onClick={() =>
                              void settKarakter(id, pa ? null : x.id)
                            }
                            title={
                              (x.etikett ?? x.kode) +
                              (t && erAktiv ? ` · tast ${t}` : "")
                            }
                            className={`rounded-[10px] font-semibold transition-colors duration-200 ${
                              pa
                                ? "bg-aksent text-ark"
                                : erAktiv
                                  ? "bg-flate hover:bg-valgt"
                                  : "bg-ark hover:bg-valgt"
                            } ${
                              ordskala
                                ? "flex h-8 items-center px-3 text-left text-[calc(13px*var(--tekst-skala))]"
                                : "grid h-[34px] w-[34px] place-items-center text-[15px]"
                            }`}
                          >
                            {x.kode}
                          </button>
                        );
                      })}
                  </div>
                  {harKriterier && (
                    <Kriterier
                      data={data}
                      elevId={id}
                      start={res?.rubrikkvalg ?? {}}
                      form={form}
                      onForm={(ny) => {
                        setForm(ny);
                        void settMuntlig(v.id, { form: ny });
                      }}
                      onBruk={(k) => void settKarakter(id, k)}
                    />
                  )}
                  <div className="mt-3 text-[calc(14px*var(--tekst-skala))]">
                    <Markdownfelt
                      verdi={res?.kommentar ?? null}
                      plassholder={`Notat om ${e.fornavn} …`}
                      minRader={4}
                      onLagre={(t) =>
                        oppdaterResultat(v.id, id, { kommentar: t })
                      }
                    />
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
      {tastekart.size > 0 && (
        <p className="mt-2.5 text-liten text-blekk-svak">
          Tastene gjelder eleven som er markert, og markeringen går videre når
          karakteren er satt. Klikk et kort for å velge en annen.
        </p>
      )}
    </div>
  );
}

/** Kriteriene eller rubrikken for én elev, foldet sammen til de trengs. */
function Kriterier({
  data,
  elevId,
  start,
  form,
  onForm,
  onBruk,
}: {
  data: Muntligdata;
  elevId: string;
  start: Rubrikkvalg;
  form: Vurderingsform;
  onForm: (f: Vurderingsform) => void;
  onBruk: (skalaverdiId: string) => void;
}) {
  const [apen, setApen] = useState(false);
  const [valg, setValg] = useState<Rubrikkvalg>(start);
  const antall = Object.keys(valg).length;
  return (
    <div className="mt-2.5">
      <button
        onClick={() => setApen((a) => !a)}
        aria-expanded={apen}
        className="text-liten text-blekk-dempet hover:text-blekk"
      >
        {apen ? "▾" : "▸"} {form === "rubrikk" ? "Rubrikk" : "Kriterier"}
        {antall > 0 ? ` · ${antall} vurdert` : ""}
      </button>
      {apen && (
        <div className="mt-2">
          <Rubrikkvelger
            rubrikk={data.oppsett.rubrikk}
            form={form}
            onForm={onForm}
            valg={valg}
            onValg={(ny) => {
              setValg(ny);
              void oppdaterResultat(data.vurdering.id, elevId, {
                rubrikkvalg: ny,
              });
            }}
            verdier={data.verdier}
            onBruk={onBruk}
          />
        </div>
      )}
    </div>
  );
}

function Overskrift({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 text-[calc(13px*var(--tekst-skala))] font-semibold text-blekk">
      {children}
    </div>
  );
}
