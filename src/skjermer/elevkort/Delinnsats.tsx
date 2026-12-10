import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  EMOJI,
  ORD,
  PERIODETEKST,
  hentDelinnsats,
  iPerioden,
  kortDato,
  oppsummering,
  perUke,
  somTabellHtml,
  somTabelltekst,
  somTekst,
  type Delperiode,
  type Delrad,
  type Innsatsfarge,
} from "../../data/delinnsats";
import { svgSomPng } from "../../data/karttegning";
import { idag } from "../../db";
import { Bryter, Knapp } from "../../ui/felles";
import { TOKENS } from "../../ui/tema";
import { visToast } from "../../ui/Toast";

/**
 * «Del innsatsen med <fornavn>» (ARBEIDSLISTE 43.4, lerretet UnslopElevkort):
 * periode, form (tabell, tekst, bilde), hilsen og avslutning læreren skriver
 * selv, forhåndsvisning og Kopier. Bare elevens egen innsats i faget.
 */

type Form = "tabell" | "tekst" | "bilde";

const FARGE: Record<Innsatsfarge, string> = {
  gronn: TOKENS.gronn,
  gul: TOKENS.gul,
  rod: TOKENS.rod,
  ikke: "#3a3936",
};

export function Delinnsats({
  elevId,
  fornavn,
  skolearFagId,
  fagKode,
  onLukk,
}: {
  elevId: string;
  fornavn: string;
  skolearFagId: string;
  fagKode: string;
  onLukk: () => void;
}) {
  const [alle, setAlle] = useState<Delrad[]>([]);
  const [periode, setPeriode] = useState<Delperiode>("fire");
  const [form, setForm] = useState<Form>("tabell");
  const [medDato, setMedDato] = useState(true);
  const [hilsen, setHilsen] = useState<string | null>(null);
  const [avslutning, setAvslutning] = useState("");
  const [kopiert, setKopiert] = useState(false);

  useEffect(() => {
    void hentDelinnsats(elevId, skolearFagId).then(setAlle);
  }, [elevId, skolearFagId]);
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onLukk();
    };
    window.addEventListener("keydown", tast, true);
    return () => window.removeEventListener("keydown", tast, true);
  }, [onLukk]);

  const rader = useMemo(
    () => iPerioden(alle, periode, idag()),
    [alle, periode],
  );
  const standardhilsen = `Hei ${fornavn}! Her er innsatsen din i ${fagKode} ${PERIODETEKST[periode]}, økt for økt.`;
  const del = {
    hilsen: hilsen ?? standardhilsen,
    rader,
    avslutning,
    medDato,
  };

  async function kopier() {
    try {
      if (form === "bilde") {
        const png = await svgSomPng(somSvg(fagKode, periode, rader, medDato));
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": png }),
        ]);
      } else if (form === "tabell") {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([somTabellHtml(del)], { type: "text/html" }),
            "text/plain": new Blob([somTabelltekst(del)], {
              type: "text/plain",
            }),
          }),
        ]);
      } else await navigator.clipboard.writeText(somTekst(del));
      setKopiert(true);
      window.setTimeout(() => setKopiert(false), 1500);
    } catch (e) {
      visToast(`Fikk ikke kopiert: ${String(e)}`);
    }
  }

  const felt =
    "felt w-full resize-none text-[calc(13.5px*var(--tekst-skala))] leading-normal";

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-blekk/20 p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onLukk()}
    >
      <div
        role="dialog"
        aria-label={`Del innsatsen med ${fornavn}`}
        data-esc-forst
        className="grid max-h-full w-[860px] max-w-full grid-cols-[340px_minmax(0,1fr)] gap-6 overflow-auto rounded-[12px] bg-ark p-6 shadow-[0_24px_60px_rgba(28,28,26,.25)]"
      >
        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <h2 className="text-[calc(18px*var(--tekst-skala))] font-medium">
              Del innsatsen med {fornavn}
            </h2>
            <p className="mt-1 text-liten text-blekk-dempet">
              Bare innsatsen til {fornavn} i {fagKode}. Notater og andre elever
              blir aldri med.
            </p>
          </div>
          <div>
            <p className="mb-1 text-etikettfelt text-blekk-dempet">Periode</p>
            <Bryter
              verdi={periode}
              settVerdi={(v) => setPeriode(v as Delperiode)}
              valg={[
                { id: "fire", navn: "Siste 4 uker" },
                { id: "periode", navn: "Denne perioden" },
                { id: "aar", navn: "Hele året" },
              ]}
            />
          </div>
          <div>
            <p className="mb-1 text-etikettfelt text-blekk-dempet">Som</p>
            <Bryter
              verdi={form}
              settVerdi={(v) => setForm(v as Form)}
              valg={[
                { id: "tabell", navn: "Tabell" },
                { id: "tekst", navn: "Tekst" },
                { id: "bilde", navn: "Bilde" },
              ]}
            />
          </div>
          <label className="flex items-center gap-2 text-brod">
            <input
              type="checkbox"
              checked={medDato}
              onChange={(e) => setMedDato(e.target.checked)}
              className="accent-[var(--color-aksent)]"
            />
            Ta med datoene
          </label>
          {form !== "bilde" && (
            <>
              <label className="block">
                <span className="mb-1 block text-etikettfelt text-blekk-dempet">
                  Hilsen
                </span>
                <textarea
                  rows={3}
                  value={del.hilsen}
                  onChange={(e) => setHilsen(e.target.value)}
                  className={felt}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-etikettfelt text-blekk-dempet">
                  Til slutt
                </span>
                <textarea
                  rows={2}
                  value={avslutning}
                  placeholder="Skriv noe til eleven, f.eks. hva du ønsker framover"
                  onChange={(e) => setAvslutning(e.target.value)}
                  className={felt}
                />
              </label>
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-col">
          <p className="mb-1 text-etikettfelt text-blekk-dempet">
            Slik ser det ut i Teams
          </p>
          <div className="min-h-[260px] flex-1 overflow-auto rounded-[8px] bg-flate-svak p-4 text-[calc(13.5px*var(--tekst-skala))]">
            {rader.length === 0 ? (
              <p className="text-blekk-svak">
                Ingen skårede økter for {fornavn} i perioden.
              </p>
            ) : form === "bilde" ? (
              <img
                alt={`Innsatsen til ${fornavn}`}
                className="max-w-full"
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(
                  somSvg(fagKode, periode, rader, medDato),
                )}`}
              />
            ) : form === "tekst" ? (
              <pre className="whitespace-pre-wrap font-sans">
                {somTekst(del)}
              </pre>
            ) : (
              <div>
                <p className="mb-2">{del.hilsen}</p>
                <table className="border-collapse">
                  <thead>
                    <tr className="text-left">
                      <th className="border border-linje px-2.5 py-1 font-medium">
                        Uke
                      </th>
                      {medDato && (
                        <th className="border border-linje px-2.5 py-1 font-medium">
                          Dato
                        </th>
                      )}
                      <th className="border border-linje px-2.5 py-1 font-medium">
                        Innsats
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rader.map((r) => (
                      <tr key={r.dato}>
                        <td className="border border-linje px-2.5 py-1 tabular-nums">
                          {r.uke}
                        </td>
                        {medDato && (
                          <td className="border border-linje px-2.5 py-1 tabular-nums">
                            {kortDato(r.dato)}
                          </td>
                        )}
                        <td className="border border-linje px-2.5 py-1">
                          {EMOJI[r.farge]} {ORD[r.farge]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2">{oppsummering(rader)}</p>
                {avslutning.trim() && <p className="mt-2">{avslutning}</p>}
              </div>
            )}
          </div>
          <p className="mt-2 text-liten text-blekk-svak">
            Sendes i Teams-chat til eleven. Kopier, åpne chatten og lim inn.
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <Knapp variant="stille" onClick={onLukk}>
              Avbryt
            </Knapp>
            <Knapp
              variant="primar"
              disabled={rader.length === 0}
              onClick={() => void kopier()}
            >
              {kopiert
                ? "Kopiert"
                : form === "bilde"
                  ? "Kopier bilde"
                  : form === "tabell"
                    ? "Kopier tabell"
                    : "Kopier tekst"}
            </Knapp>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Bildet (PNG via SVG): én rad per uke med en rute per økt i fargen, og
 * datoen under. Tegnes bare fra radene, aldri fra noe annet om eleven.
 */
function somSvg(
  fagKode: string,
  periode: Delperiode,
  rader: Delrad[],
  medDato: boolean,
): string {
  const uker = perUke(rader);
  const radhoyde = medDato ? 46 : 32;
  const bredde = 560;
  const hoyde = 70 + uker.length * radhoyde + 40;
  const vask = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const font = "font-family='Helvetica, Arial, sans-serif'";
  const deler = uker.map((u, i) => {
    const y = 64 + i * radhoyde;
    const ruter = u.rader
      .map((r, j) => {
        const x = 90 + j * 64;
        const kryss =
          r.farge === "ikke"
            ? `<path d='M${x + 6} ${y + 6}l10 10M${x + 16} ${y + 6}l-10 10' stroke='#fff' stroke-width='2'/>`
            : "";
        const dato = medDato
          ? `<text x='${x + 11}' y='${y + 38}' text-anchor='middle' font-size='11' fill='#6f6c66' ${font}>${kortDato(r.dato)}</text>`
          : "";
        return `<rect x='${x}' y='${y}' width='22' height='22' rx='4' fill='${FARGE[r.farge]}'/>${kryss}${dato}`;
      })
      .join("");
    return `<text x='24' y='${y + 16}' font-size='13' fill='#55534e' ${font}>Uke ${u.uke}</text>${ruter}`;
  });
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' width='${bredde}' height='${hoyde}' viewBox='0 0 ${bredde} ${hoyde}'>` +
    `<rect width='100%' height='100%' fill='#ffffff'/>` +
    `<text x='24' y='36' font-size='17' font-weight='600' fill='#1c1c1a' ${font}>${vask(
      `Innsats i ${fagKode}, ${PERIODETEKST[periode]}`,
    )}</text>` +
    deler.join("") +
    `<text x='24' y='${hoyde - 20}' font-size='12' fill='#55534e' ${font}>${vask(
      oppsummering(rader),
    )}</text></svg>`
  );
}
