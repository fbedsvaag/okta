import { hent } from "../db";
import { fjernDagFraOkt, slettSamtaledag } from "./samtale";
import { slettVurdering } from "./vurderinger";

/**
 * Å slette en vurdering (ARBEIDSLISTE 34.1): hva som forsvinner med den, og
 * slettingen selv. Samtaledagene som hører til vurderingen går med, så en
 * muntlig vurdering ikke legger igjen en tidsplan uten eier.
 *
 * Soft delete hele veien (§9), så ⌘Z henter alt tilbake.
 */

export type Slettetall = {
  /** elever som har fått karakter eller kommentar */
  resultater: number;
  /** samtaler i tidsplanen */
  samtaler: number;
  dager: number;
};

async function dagene(
  vurderingId: string,
): Promise<{ id: string; oktId: string | null }[]> {
  return hent<{ id: string; oktId: string | null }>(
    `SELECT id, okt_id AS oktId FROM samtaledag
      WHERE vurdering_id = $1 AND slettet IS NULL`,
    [vurderingId],
  );
}

export async function hvaSlettes(vurderingId: string): Promise<Slettetall> {
  const [r] = await hent<{ n: number }>(
    `SELECT COUNT(*) AS n
       FROM vurderingsresultat r
       JOIN elev e ON e.id = r.elev_id AND e.slettet IS NULL
      WHERE r.vurdering_id = $1 AND r.slettet IS NULL
        AND (r.skalaverdi_id IS NOT NULL OR TRIM(COALESCE(r.kommentar, '')) <> '')`,
    [vurderingId],
  );
  const [s] = await hent<{ n: number }>(
    `SELECT COUNT(*) AS n
       FROM samtale s
       JOIN samtaledag d ON d.id = s.samtaledag_id AND d.slettet IS NULL
      WHERE d.vurdering_id = $1 AND s.slettet IS NULL`,
    [vurderingId],
  );
  return {
    resultater: r?.n ?? 0,
    samtaler: s?.n ?? 0,
    dager: (await dagene(vurderingId)).length,
  };
}

/** Følger det noe med som er verdt å spørre om? */
export function harInnhold(t: Slettetall): boolean {
  return t.resultater > 0 || t.samtaler > 0;
}

/** «Slette «Muntlig: SWOT»? Tidsplanen med 26 samtaler og 4 resultater forsvinner.» */
export function slettesporsmal(tittel: string, t: Slettetall): string {
  const deler = [
    t.samtaler > 0
      ? `tidsplanen med ${t.samtaler} ${t.samtaler === 1 ? "samtale" : "samtaler"}`
      : null,
    t.resultater > 0
      ? `${t.resultater} ${t.resultater === 1 ? "resultat" : "resultater"}`
      : null,
  ].filter((x): x is string => !!x);
  if (deler.length === 0) return `Slette «${tittel}»?`;
  const hva = deler.join(" og ");
  return `Slette «${tittel}»? ${hva[0].toUpperCase()}${hva.slice(1)} forsvinner. Du kan angre med en gang etterpå.`;
}

/** Vurderingen og tidsplanen. Dager i en økt tas ut av økta. */
export async function slettVurderingHelt(vurderingId: string): Promise<void> {
  for (const d of await dagene(vurderingId)) {
    if (d.oktId) await fjernDagFraOkt(d.id);
    else await slettSamtaledag(d.id);
  }
  await slettVurdering(vurderingId);
}
