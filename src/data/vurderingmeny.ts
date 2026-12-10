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

/**
 * Karakter og kommentar per elev for én vurdering, til «Kopier til Teams»
 * fra raden i Vurderinger og samtaler (33.6). Samme innhold som Føring og
 * Karakterer kopierer: navn, karakter (eller levert / ikke levert) og
 * kommentar. Aldri innsats eller notater.
 */
export async function karakterraderFor(
  vurderingId: string,
): Promise<
  { navn: string; oppgave: string; karakter: string; notat: string }[]
> {
  const rader = await hent<{
    fornavn: string;
    etternavn: string;
    kode: string | null;
    leveranse: string | null;
    kommentar: string | null;
  }>(
    `SELECT e.fornavn, e.etternavn, sv.kode, r.leveranse, r.kommentar
       FROM vurdering v
       JOIN elev_fag ef ON ef.skolear_fag_id = v.skolear_fag_id
                       AND ef.slettet IS NULL
       JOIN elev e ON e.id = ef.elev_id AND e.slettet IS NULL
       LEFT JOIN vurderingsresultat r ON r.vurdering_id = v.id
                                     AND r.elev_id = e.id AND r.slettet IS NULL
       LEFT JOIN skalaverdi sv ON sv.id = r.skalaverdi_id
      WHERE v.id = $1
      ORDER BY e.fornavn, e.etternavn`,
    [vurderingId],
  );
  return rader.map((r) => ({
    navn: `${r.fornavn} ${r.etternavn}`,
    oppgave: "",
    karakter:
      r.kode ??
      (r.leveranse === "levert"
        ? "levert"
        : r.leveranse === "ikke"
          ? "ikke levert"
          : ""),
    notat: r.kommentar?.replace(/\s+/g, " ").trim() ?? "",
  }));
}
