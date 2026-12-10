import { hent, idag, Transaksjon } from "../db";
import { varsleVurderinger } from "./endringer";

/**
 * Høyreklikk på en vurdering (ARBEIDSLISTE 33.6): ny frist blant fagets
 * neste økter, og en kopi i et annet fag.
 */

/** Kolonnene som følger med når vurderingen kopieres til et annet fag. */
const OPPSETT = [
  "skala_id",
  "tittel",
  "type",
  "beskrivelse",
  "fraser",
  "gruppe_storrelse",
  "vekt",
  "vurderingsform",
  "rubrikk",
  "samtale_min",
  "pause_min",
  "trekk_flere",
  "trekk_na",
] as const;

/**
 * Kopierer vurderingen til et annet fag (eller en annen gruppe i faget):
 * tittel, type, skala, beskrivelse, rubrikk, faste fraser, vekt, tidene og
 * oppgavekortene. Fristen, øktene, tidsplanen og resultatene følger ikke
 * med: de hører til faget den ble holdt i. Svaret er den nye id-en.
 */
export async function dupliserVurdering(
  id: string,
  skolearFagId: string,
): Promise<string> {
  const [v] = await hent<Record<string, unknown>>(
    `SELECT ${OPPSETT.join(", ")} FROM vurdering WHERE id = $1`,
    [id],
  );
  if (!v) throw new Error("Fant ikke vurderingen");
  const kort = await hent<Record<string, unknown>>(
    `SELECT nr, tittel, beskrivelse, sporsmal FROM oppgavekort
      WHERE vurdering_id = $1 AND slettet IS NULL ORDER BY nr`,
    [id],
  );

  const t = new Transaksjon();
  const ny = t.settInn("vurdering", {
    ...Object.fromEntries(OPPSETT.map((k) => [k, v[k] ?? null])),
    skolear_fag_id: skolearFagId,
    frist: null,
  });
  for (const k of kort) t.settInn("oppgavekort", { ...k, vurdering_id: ny });
  await t.kjor();
  varsleVurderinger();
  return ny;
}

export type Fristvalg = {
  dato: string;
  klokkeslett: string | null;
  tema: string | null;
};

/** Fagets økter fra i dag og framover, de første `antall`: forslag til ny frist. */
export async function fristvalg(
  skolearFagId: string,
  antall = 8,
): Promise<Fristvalg[]> {
  return hent<Fristvalg>(
    `SELECT dato, klokkeslett, tema FROM okt
      WHERE skolear_fag_id = $1 AND slettet IS NULL AND dato >= $2
      ORDER BY dato, klokkeslett LIMIT $3`,
    [skolearFagId, idag(), antall],
  );
}

/**
 * Ny frist fra menyen. Økta følger med etter de vanlige reglene
 * (`settFrist`). Svaret er en angrefunksjon som setter den gamle tilbake.
 */
export async function flyttFrist(
  id: string,
  frist: string | null,
): Promise<() => Promise<void>> {
  const [v] = await hent<{ frist: string | null }>(
    "SELECT frist FROM vurdering WHERE id = $1",
    [id],
  );
  const { settFrist } = await import("./vurderinger");
  await settFrist(id, frist);
  varsleVurderinger();
  return async () => {
    await settFrist(id, v?.frist ?? null);
    varsleVurderinger();
  };
}
