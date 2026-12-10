import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { invoke } from "@tauri-apps/api/core";
import { kriterierMedTekst } from "../../data/muntlig";
import type { Muntligdata } from "./MuntligArk";
import { kopierKarakterliste, renTekst, type Resultatrad } from "./eksport";

/**
 * Resultater (28.5, 44.2): tabellen over hele bredden med elev, dag,
 * oppgave, kriterier, karakter og notat, og over den hvor mange som har fått
 * karakter, snittet og fordelingen 1–6. Klikk en rad for å åpne samtalen.
 * «Skriv ut tilbakemeldinger» gir ett ark per elev med oppgaven, de valgte
 * nivåene i rubrikken, karakteren og notatet.
 */
export function Resultater({
  data,
  onApne,
}: {
  data: Muntligdata;
  /** åpner samtalen med eleven under Gjennomfør */
  onApne?: (elevId: string) => void;
}) {
  const [kopiert, setKopiert] = useState(false);
  const [skriver, setSkriver] = useState(false);
  const verdi = new Map(data.verdier.map((v) => [v.id, v]));
  const elever = [...data.elever].sort((a, b) =>
    a.fornavn.localeCompare(b.fornavn, "nb"),
  );
  const rader: (Resultatrad & { elevId: string })[] = elever.map((e) => {
    const r = data.resultater.get(e.elevId);
    const s = data.samtale.get(e.elevId);
    return {
      elevId: e.elevId,
      navn: `${e.fornavn} ${e.etternavn}`,
      oppgave: s?.motte === false ? "møtte ikke" : (s?.tema ?? ""),
      karakter: r?.skalaverdiId ? (verdi.get(r.skalaverdiId)?.kode ?? "") : "",
      notat: renTekst(r?.kommentar ?? null),
    };
  });

  // Utskriften: arket legges i body, og resten av appen skjules på papiret.
  useEffect(() => {
    if (!skriver) return;
    document.body.classList.add("skriver-eget");
    const t = window.setTimeout(() => void invoke("skriv_ut"), 50);
    return () => {
      window.clearTimeout(t);
      document.body.classList.remove("skriver-eget");
    };
  }, [skriver]);
  useEffect(() => {
    const ferdig = () => setSkriver(false);
    window.addEventListener("afterprint", ferdig);
    return () => window.removeEventListener("afterprint", ferdig);
  }, []);

  const r = data.oppsett.rubrikk;
  const krit = kriterierMedTekst(r);

  // Oppsummeringen over tabellen (44.2).
  const dagFor = new Map(data.dager.map((d) => [d.id, d.dato]));
  const fort = rader.filter((x) => x.karakter).length;
  const ikke = rader.filter((x) => x.oppgave === "møtte ikke").length;
  const tall = rader
    .map((x) => Number.parseInt(x.karakter, 10))
    .filter((n) => n >= 1 && n <= 6);
  const snitt = tall.length
    ? (tall.reduce((a, b) => a + b, 0) / tall.length)
        .toFixed(1)
        .replace(".", ",")
    : null;
  const fordeling = [1, 2, 3, 4, 5, 6].map(
    (k) => tall.filter((n) => n === k).length,
  );
  const hoyest = Math.max(1, ...fordeling);
  const kriterier = (elevId: string) => {
    if (krit.length === 0) return "";
    const valg = data.resultater.get(elevId)?.rubrikkvalg ?? {};
    const n = krit.filter((k) => valg[k.id]).length;
    return n ? `${n} av ${krit.length}` : "–";
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-6">
        <div className="text-brod">
          <b className="font-semibold">
            {fort} av {rader.length} har fått karakter.
          </b>{" "}
          <span className="text-blekk-dempet">
            {ikke > 0 && `${ikke} møtte ikke, `}
            {rader.length - fort - ikke} gjenstår.
          </span>
        </div>
        {snitt && (
          <div className="text-brod">
            <b className="text-[20px] font-medium tabular-nums">{snitt}</b>{" "}
            <span className="text-blekk-dempet">snitt så langt</span>
          </div>
        )}
        {tall.length > 0 && (
          <div className="flex items-end gap-1.5" aria-label="Fordeling 1–6">
            {fordeling.map((n, i) => (
              <div key={i} className="flex flex-col items-center gap-0.5">
                <span className="text-[10.5px] tabular-nums text-blekk-svak">
                  {n}
                </span>
                <span
                  className="block w-4 rounded-[2px] bg-aksent/60"
                  style={{ height: Math.max(2, (n / hoyest) * 28) }}
                />
                <span className="text-[11px] tabular-nums text-blekk-dempet">
                  {i + 1}
                </span>
              </div>
            ))}
          </div>
        )}
        <span className="flex-1" />
        <button
          onClick={() => setSkriver(true)}
          className="h-[30px] rounded-vanlig px-3 text-[13px] text-blekk-dempet hover:bg-flate hover:text-blekk"
        >
          Skriv ut tilbakemeldinger
        </button>
        <button
          onClick={async () => {
            await kopierKarakterliste(data.vurdering.tittel, rader, true);
            setKopiert(true);
            window.setTimeout(() => setKopiert(false), 1500);
          }}
          className="h-[30px] rounded-vanlig border border-linje-sterk bg-ark px-3 text-[13px] hover:bg-flate"
        >
          {kopiert ? "Kopiert ✓" : "Kopier tabell"}
        </button>
      </div>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="text-left text-[12px] text-blekk-svak">
            <th className="py-1.5 pr-3 font-medium">Elev</th>
            <th className="py-1.5 pr-3 font-medium">Dag</th>
            <th className="py-1.5 pr-3 font-medium">Oppgave</th>
            {krit.length > 0 && (
              <th className="py-1.5 pr-3 font-medium">Kriterier</th>
            )}
            <th className="py-1.5 pr-3 font-medium">Karakter</th>
            <th className="py-1.5 font-medium">Notat</th>
          </tr>
        </thead>
        <tbody>
          {rader.map((x) => {
            // Som i tegningen: «–» for oppgaven og «møtte ikke» under
            // karakter; «…» der karakteren ikke er satt ennå.
            const mott = x.oppgave !== "møtte ikke";
            return (
              <tr
                key={x.elevId}
                onClick={() => onApne?.(x.elevId)}
                className={`border-t border-linje-svak align-top ${
                  onApne ? "cursor-pointer hover:bg-flate-svak" : ""
                }`}
              >
                <td className="whitespace-nowrap py-2 pr-3">{x.navn}</td>
                <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-blekk-dempet">
                  {(() => {
                    const s = data.samtale.get(x.elevId);
                    const dato = s ? dagFor.get(s.samtaledagId) : undefined;
                    return dato ? kortdag(dato) : "–";
                  })()}
                </td>
                <td className="py-2 pr-3 text-blekk-dempet">
                  {mott ? x.oppgave || "–" : "–"}
                </td>
                {krit.length > 0 && (
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-blekk-dempet">
                    {mott ? kriterier(x.elevId) : ""}
                  </td>
                )}
                <td className="py-2 pr-3 font-medium tabular-nums">
                  {!mott ? (
                    <span className="font-normal text-feil">møtte ikke</span>
                  ) : x.karakter ? (
                    x.karakter
                  ) : (
                    <span className="font-normal text-blekk-svak">–</span>
                  )}
                </td>
                <td className="py-2 text-blekk-dempet">{x.notat}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-liten text-blekk-svak">
        Karakterene står også i Karakterer for {data.vurdering.fagKode}. Klikk
        en rad for å åpne samtalen.
      </p>

      {skriver &&
        createPortal(
          <div className="kunutskrift text-[11pt] text-black">
            {rader.map((x) => {
              const res = data.resultater.get(x.elevId);
              return (
                <section key={x.elevId} className="break-after-page">
                  <h1 className="text-[16pt] font-semibold">{x.navn}</h1>
                  <p className="mb-4">
                    {data.vurdering.fagKode} · {data.vurdering.tittel}
                  </p>
                  {x.oppgave && (
                    <p>
                      <b>Oppgave:</b> {x.oppgave}
                    </p>
                  )}
                  {data.oppsett.form === "rubrikk" && krit.length > 0 && (
                    <table className="my-3 w-full border-collapse">
                      <tbody>
                        {krit.map((k) => {
                          const n = r.nivaer.find(
                            (n) => n.id === res?.rubrikkvalg[k.id],
                          );
                          return (
                            <tr key={k.id} className="border-b border-gray-300">
                              <td className="py-1 pr-3 font-medium">
                                {k.tekst}
                              </td>
                              <td className="py-1 pr-3">{n?.navn ?? "–"}</td>
                              <td className="py-1">
                                {n ? (k.celler[n.id] ?? "") : ""}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                  {x.karakter && (
                    <p>
                      <b>Karakter:</b> {x.karakter}
                    </p>
                  )}
                  {x.notat && <p className="mt-3">{x.notat}</p>}
                </section>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** «tor 22.4» */
function kortdag(dato: string): string {
  const d = new Date(`${dato}T12:00:00`);
  const dag = d
    .toLocaleDateString("nb-NO", { weekday: "short" })
    .replace(/\.$/, "");
  return `${dag} ${d.getDate()}.${d.getMonth() + 1}`;
}
