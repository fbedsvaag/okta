import { confirm as bekreft } from "@tauri-apps/plugin-dialog";
import {
  harInnhold,
  hvaSlettes,
  slettesporsmal,
  slettVurderingHelt,
} from "../data/slettvurdering";
import { slettRunde } from "../data/samtalerunde";
import { slettTrekning, type Samtaledag } from "../data/samtale";
import { varsleVurderinger } from "../data/endringer";
import { leggTilAngring, sisteAngring } from "../ui/angre";
import { visToast } from "../ui/Toast";
import { Mermeny, type Merval } from "../ui/felles";

/**
 * Sletting som synes (ARBEIDSLISTE 34.1): «⋯» i arkhodet på vurderinger og
 * runder, og den samme handlingen på raden i Vurderinger og samtaler.
 */

/** Etter en sletting: navnet i angreloggen og «Angre» nederst i vinduet. */
export function meldSlettet(tittel: string): void {
  const tekst = `Slettet «${tittel}»`;
  leggTilAngring({ tekst, angre: () => undefined });
  visToast(tekst, { angring: sisteAngring() ?? undefined });
  varsleVurderinger();
}

/**
 * Sletter vurderingen med tidsplanen. Spør bare når noe følger med
 * (samtaler eller resultater); en tom vurdering slettes rett, med «Angre».
 */
export async function slettVurderingMedSporsmal(v: {
  id: string;
  tittel: string;
}): Promise<boolean> {
  const tall = await hvaSlettes(v.id);
  if (harInnhold(tall) && !(await bekreft(slettesporsmal(v.tittel, tall))))
    return false;
  await slettVurderingHelt(v.id);
  meldSlettet(v.tittel);
  return true;
}

/** En runde med mentorsamtaler: spør alltid, notatene blir stående. */
export async function slettRundeMedSporsmal(runde: {
  id: string;
  navn: string;
}): Promise<boolean> {
  if (
    !(await bekreft(
      `Slette «${runde.navn}»? Dagene og tidsplanen forsvinner. Notatene og målene blir stående på elevene.`,
    ))
  )
    return false;
  await slettRunde(runde.id);
  meldSlettet(runde.navn);
  return true;
}

/** En trekning fra samtaletrekkeren, uten vurdering eller runde. */
export async function slettTrekningMedSporsmal(
  tittel: string,
  dager: Samtaledag[],
): Promise<boolean> {
  if (dager.length === 0) return false;
  if (
    !(await bekreft(
      `Slette planen «${tittel}»? ${dager.length} ${dager.length === 1 ? "dag" : "dager"} med samtaler forsvinner.`,
    ))
  )
    return false;
  await slettTrekning(dager);
  meldSlettet(tittel);
  return true;
}

/** «⋯» ytterst i arkhodet, med «Slett …» i rødt (og evt. flere valg). */
export function Slettmeny({
  tekst,
  under,
  onSlett,
  valg = [],
}: {
  /** «Slett vurderingen…» */
  tekst: string;
  under?: string;
  onSlett: () => void;
  /** valgene over Slett: Markdown, Skriv ut … */
  valg?: Merval[];
}) {
  return (
    <Mermeny
      tittel={`Mer: ${tekst.replace(/…$/, "")}`}
      valg={[
        ...valg,
        ...(valg.length > 0 ? (["skille"] as const) : []),
        { tekst, hint: under, farlig: true, onKlikk: onSlett },
      ]}
    />
  );
}
