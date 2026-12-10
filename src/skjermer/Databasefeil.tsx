import { useEffect, useState } from "react";
import { open, confirm as bekreft } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { forklarDatabasefeil } from "../data/databasefeil";
import {
  gjenopprettUtenTilkobling,
  hentArbeidsfilsti,
  hentKopier,
  hentKopimappe,
  startTomBase,
  type Kopi,
} from "../data/sikkerhetskopi";
import { Knapp } from "../ui/felles";
import { filbehandler } from "../ui/plattformord";

/**
 * Når databasen ikke kan åpnes (ARBEIDSLISTE §0). Før var dette en
 * feiltekst uten knapp, meny eller vei ut. Nå: prøv igjen, åpne en
 * sikkerhetskopi, velg en annen database, start med en tom base, eller vis
 * fila i Finder.
 *
 * Fila som feilet, røres ikke før du velger noe. Velger du en kopi, en
 * annen base eller en tom base, legges den først i backup-mappa
 * (`for-gjenoppretting-…`), og kan hentes tilbake derfra.
 */
export function Databasefeil({ feil }: { feil: string }) {
  const forklart = forklarDatabasefeil(feil);
  const [kopier, setKopier] = useState<Kopi[]>([]);
  const [kopimappe, setKopimappe] = useState("");
  const [alle, setAlle] = useState(false);
  const [melding, setMelding] = useState<string | null>(null);

  useEffect(() => {
    // Kopiene og mappa hentes av Rust, uten databasen.
    void hentKopier()
      .then(setKopier)
      .catch(() => {});
    void hentKopimappe()
      .then(setKopimappe)
      .catch(() => {});
  }, []);

  const sikret =
    "Basen som ikke ville åpnes, legges i backup-mappa først, så du kan gå tilbake. Appen starter på nytt.";

  async function apne(sti: string, navn: string) {
    if (!(await bekreft(`Åpne ${navn}?\n\n${sikret}`))) return;
    try {
      await gjenopprettUtenTilkobling(sti);
    } catch (e) {
      setMelding(`Det gikk ikke: ${String(e)}`);
    }
  }

  async function velgAnnen() {
    const valgt = await open({
      multiple: false,
      directory: false,
      filters: [{ name: "SQLite-database", extensions: ["sqlite", "db"] }],
    });
    if (typeof valgt === "string")
      await apne(valgt, valgt.split(/[\\/]/).pop() ?? valgt);
  }

  async function tom() {
    if (
      !(await bekreft(
        `Starte med en tom base?\n\nØkta starter som ny, med oppsettet. ${sikret}`,
      ))
    )
      return;
    try {
      await startTomBase();
    } catch (e) {
      setMelding(`Det gikk ikke: ${String(e)}`);
    }
  }

  async function visFila() {
    try {
      await revealItemInDir(await hentArbeidsfilsti());
    } catch (e) {
      setMelding(`Fant ikke fila: ${String(e)}`);
    }
  }

  const synlige = alle ? kopier : kopier.slice(0, 5);

  return (
    <main className="h-full overflow-auto bg-bord px-6 py-14 text-blekk">
      <div className="mx-auto max-w-xl rounded-ark bg-ark px-10 py-9 shadow-[var(--shadow-panel)]">
        <h1 className="text-[calc(22px*var(--tekst-skala))] font-medium leading-snug">
          {forklart.tittel}
        </h1>
        <p className="mt-2 text-brod text-blekk-dempet">
          {forklart.forklaring}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Knapp variant="primar" onClick={() => window.location.reload()}>
            Prøv igjen
          </Knapp>
          <Knapp onClick={() => void visFila()}>Vis i {filbehandler()}</Knapp>
        </div>

        <h2 className="mt-8 text-[13px] font-semibold">
          Åpne en sikkerhetskopi
        </h2>
        {kopier.length === 0 ? (
          <p className="mt-1.5 text-liten text-blekk-svak">
            Ingen kopier på denne maskinen.
          </p>
        ) : (
          <ul className="mt-1.5">
            {synlige.map((k) => (
              <li
                key={k.navn}
                className="flex min-h-[36px] items-center gap-3 border-b border-linje-svak text-[13px]"
              >
                <span className="min-w-0 flex-1 truncate font-mono text-etikett">
                  {k.navn}
                  {!k.daglig && (
                    <span className="ml-2 font-sans text-blekk-svak">
                      før gjenoppretting
                    </span>
                  )}
                </span>
                <span className="tabular-nums text-blekk-dempet">
                  {(k.bytes / 1024).toFixed(0)} kB
                </span>
                <button
                  onClick={() => void apne(`${kopimappe}/${k.navn}`, k.navn)}
                  className="text-etikett text-aksent hover:underline"
                >
                  Åpne …
                </button>
              </li>
            ))}
          </ul>
        )}
        {kopier.length > 5 && (
          <button
            onClick={() => setAlle(!alle)}
            className="mt-2 text-liten text-aksent"
          >
            {alle ? "Vis færre" : `Vis alle ${kopier.length}`}
          </button>
        )}

        <h2 className="mt-8 text-[13px] font-semibold">Eller</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <Knapp onClick={() => void velgAnnen()}>
            Velg en annen database …
          </Knapp>
          <Knapp onClick={() => void tom()}>Start med en tom base …</Knapp>
        </div>

        {melding && (
          <p className="mt-4 text-liten text-feil" role="alert">
            {melding}
          </p>
        )}

        <details className="mt-8 text-liten text-blekk-svak">
          <summary className="cursor-pointer">Detaljer</summary>
          <pre className="mt-2 whitespace-pre-wrap font-mono text-etikett">
            {feil}
          </pre>
        </details>
      </div>
    </main>
  );
}
