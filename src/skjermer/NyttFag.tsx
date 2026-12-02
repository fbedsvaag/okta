import { useState } from "react";
import { leggFagIAr, type FagIAr } from "../data/fag";
import { ledigFagfarge } from "../ui/farger";
import { bruktAv, Fargevelger } from "../ui/Fargevelger";
import { Felt, Knapp } from "../ui/felles";
import { Fagvelger } from "./Fagvelger";

/**
 * Legg til et fag i året (SPEC §4.8): søk i Udirs fagliste eller skriv kode
 * og navn selv. Står under Innstillinger › Fag (41.5); «Fag i dette
 * skoleåret» er slått sammen med fagsiden og den lista.
 */
export function NyttFag({
  skolearId,
  fag,
  onLagt,
}: {
  skolearId: string;
  fag: FagIAr[];
  onLagt: () => void;
}) {
  const [kode, setKode] = useState("");
  const [navn, setNavn] = useState("");
  const [grepKode, setGrepKode] = useState<string | null>(null);
  const [timer, setTimer] = useState<number | null>(null);
  // Søket i Udirs fagliste er standardvalget (17.7).
  const [soker, setSoker] = useState(true);
  // Fargen: den første ingen andre fag bruker, som kan byttes før det lagres.
  const [farge, setFarge] = useState<string | null>(null);
  const valgtFarge = farge ?? ledigFagfarge(fag.map((f) => f.farge));

  async function leggTil() {
    if (kode.trim() === "") return;
    await leggFagIAr(
      skolearId,
      kode.trim(),
      navn.trim() || kode.trim(),
      valgtFarge,
      grepKode,
      timer,
    );
    setKode("");
    setFarge(null);
    setNavn("");
    setGrepKode(null);
    setTimer(null);
    onLagt();
  }

  return (
    <div className="mt-5 border-t border-linje-medium pt-4">
      {soker && (
        <Fagvelger
          autoFocus={false}
          onLukk={() => setSoker(false)}
          onVelg={(f) => {
            // Udirs navn og kode er et forslag. Kaller du faget MFL1, skriver
            // du bare over — grep-koden følger med uansett, og det er den som
            // holder på kompetansemålene.
            setNavn(f.navn);
            setKode(f.fagkode ?? f.opplaeringsfag);
            setGrepKode(f.fagkode ?? f.opplaeringsfag);
            // Årstimetallet fra Udir. Det er tallet timeregnskapet måles
            // mot, og det slipper å slås opp for hånd.
            setTimer(f.timer);
            setSoker(false);
          }}
        />
      )}

      <div className="flex items-end gap-3">
        <span className="pb-1.5">
          <Fargevelger
            farge={valgtFarge}
            brukt={bruktAv(fag)}
            onVelg={setFarge}
          />
        </span>
        <Felt
          etikett="Kode"
          verdi={kode}
          settVerdi={setKode}
          plassholder="MFL1"
          bredde="w-32"
          onEnter={leggTil}
        />
        <Felt
          etikett="Navn"
          verdi={navn}
          settVerdi={setNavn}
          plassholder="Markedsføring og ledelse 1"
          bredde="w-80"
          onEnter={leggTil}
        />
        <Knapp onClick={leggTil}>Legg til fag</Knapp>
        {!soker && (
          <Knapp variant="stille" onClick={() => setSoker(true)}>
            Søk i Udirs fagliste
          </Knapp>
        )}
      </div>

      {grepKode && (
        <p className="mt-2 text-liten text-blekk-dempet">
          Knyttet til <span className="font-mono">{grepKode}</span> hos Udir, og
          kompetansemålene følger med
          {timer !== null && (
            <>
              , og årstimetallet er satt til{" "}
              <span className="tabular-nums">{timer}</span>
            </>
          )}
          . Kode og navn over er dine egne.
        </p>
      )}
    </div>
  );
}
