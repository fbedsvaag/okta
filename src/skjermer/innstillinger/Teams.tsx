import { useEffect, useRef, useState } from "react";
import {
  MALFELT,
  STANDARDMAL,
  fyllMal,
  hentTeamsmal,
  settTeamsmal,
  somHtml,
  type Teamsokt,
} from "../../data/teamsmal";
import { Side } from "./byggeklosser";

/** Eksempeløkta i forhåndsvisningen. Ikke ekte data, og ingen elever. */
const EKSEMPEL: Teamsokt = {
  fagKode: "HIS3",
  dato: "2026-11-30",
  klokkeslett: "12:30",
  sted: "118",
  tema: "Kildeoppgave: industribyen",
  agenda: "Repetisjon, kilde fra Manchester, gruppearbeid om kildekritikk",
  lekse: "Les s. 112–118 og noter to spørsmål til kilden",
};

/**
 * Innstillinger › Kopiering til Teams (ARBEIDSLISTE 41.8, lerretet
 * UnslopKopimal): malen til venstre, «Sett inn» for feltene, og hvordan det
 * blir seende ut i Teams til høyre. Lagres når feltet forlates.
 */
export function SideTeams() {
  const [mal, setMal] = useState<string | null>(null);
  const felt = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    void hentTeamsmal().then(setMal);
  }, []);
  if (mal === null) return null;

  function lagre(ny: string) {
    setMal(ny);
    void settTeamsmal(ny);
  }

  function settInn(f: string) {
    const el = felt.current;
    if (!el) return;
    const a = el.selectionStart ?? el.value.length;
    const b = el.selectionEnd ?? a;
    const ny = `${el.value.slice(0, a)}{${f}}${el.value.slice(b)}`;
    lagre(ny);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + f.length + 2, a + f.length + 2);
    });
  }

  return (
    <Side
      tittel="Kopiering til Teams"
      intro="Det som kopieres når du trykker «Kopier til Teams» på en økt. Bare det som står her blir med, aldri plan, kladd eller noe om elevene."
    >
      <div
        data-k="teamsmal"
        className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8"
      >
        <div>
          <label className="mb-1.5 block text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
            Mal
          </label>
          <textarea
            ref={felt}
            value={mal}
            onChange={(e) => setMal(e.target.value)}
            onBlur={(e) => void settTeamsmal(e.target.value)}
            rows={7}
            spellCheck={false}
            className="felt w-full resize-y font-mono text-[calc(13px*var(--tekst-skala))]"
          />
          <p className="mt-2 flex flex-wrap items-center gap-1 text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
            <span className="mr-1">Sett inn:</span>
            {MALFELT.map((f) => (
              <button
                key={f}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => settInn(f)}
                className="h-7 rounded-vanlig px-2 text-blekk hover:bg-flate"
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </p>
          <p className="mt-1 text-[calc(13px*var(--tekst-skala))] leading-normal text-blekk-svak">
            # gir overskrift og **to stjerner** gir fet skrift. Linjer der
            feltet er tomt, tas ikke med.
          </p>
          {mal !== STANDARDMAL && (
            <button
              onClick={() => lagre(STANDARDMAL)}
              className="mt-3 text-[calc(14px*var(--tekst-skala))] text-aksent hover:underline"
            >
              Tilbakestill til standard
            </button>
          )}
        </div>
        <div>
          <p className="mb-1.5 text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
            Slik ser det ut i Teams
            <span className="ml-2 text-blekk-svak">mandag 30.11, HIS3</span>
          </p>
          <div
            className="teams-forhand rounded-vanlig px-4 py-3 text-[calc(14px*var(--tekst-skala))] leading-normal shadow-[inset_0_0_0_1px_var(--color-linje)]"
            dangerouslySetInnerHTML={{
              __html: somHtml(fyllMal(mal, EKSEMPEL)),
            }}
          />
        </div>
      </div>
    </Side>
  );
}
