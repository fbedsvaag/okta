import { hent } from "./db";

export type Skala = {
  id: string;
  navn: string;
  bruksomrade: "skaring" | "vurdering" | "begge";
  innebygd: number;
};

export type Skalaverdi = {
  id: string;
  skala_id: string;
  kode: string;
  etikett: string | null;
  rang: number;
  farge: "gronn" | "gul" | "rod" | null;
  bestatt: number | null;
  teller_ikke: number;
};

/**
 * Tastene utledes av rang, de er ikke hardkodet noe sted (SPEC §5).
 *
 *   ellers    ->  "1" og oppover, stigende etter rang.
 *   rang = 0  ->  verdien som betyr "ingenting her": ikke i økta, ikke
 *                 levert, ikke vurderingsgrunnlag.
 *                 - i skåringen: tasten etter de andre. Trafikklyset gir
 *                   1 rød, 2 gul, 3 grønn, 4 ikke i økta (ARBEIDSLISTE
 *                   38.7). 0 gjør ingenting der.
 *                 - i vurderinger: "0", som før («ikke levert»).
 *
 * En 1-6-skala får dermed tastene 1-6 uten at noe bygges om.
 * Skalaer med mer enn ni verdier (utenom rang 0) får ingen taster: der
 * skriver læreren koden, f.eks. «4+», og trykker Enter. I skåringen må
 * også «ingenting her» få plass innenfor 1–9.
 */
export function taster(
  verdier: Skalaverdi[],
  bruk: "skaring" | "vurdering" = "vurdering",
): Map<string, string> {
  const sortert = [...verdier].sort((a, b) => a.rang - b.rang);
  const kart = new Map<string, string>();
  const andre = sortert.filter((v) => v.rang !== 0);
  // Høyst ni verdier ved siden av 0 får taster (ARBEIDSLISTE 22.4). Over
  // det skriver læreren koden og trykker Enter.
  if (andre.length > 9) return kart;

  // I rang-rekkefølge, så kartet leses i samme rekkefølge som skalaen.
  let neste = 1;
  let nullnr = andre.length + 1;
  for (const v of sortert) {
    if (v.rang !== 0) kart.set(v.id, String(neste++));
    else if (bruk === "vurdering") kart.set(v.id, "0");
    else if (nullnr <= 9) kart.set(v.id, String(nullnr++));
  }
  return kart;
}

export async function hentSkalaer(): Promise<Skala[]> {
  return hent<Skala>(
    "SELECT id, navn, bruksomrade, innebygd FROM skala WHERE slettet IS NULL ORDER BY bruksomrade, navn",
  );
}

export async function hentVerdier(skalaId: string): Promise<Skalaverdi[]> {
  return hent<Skalaverdi>(
    "SELECT * FROM skalaverdi WHERE skala_id = $1 AND slettet IS NULL ORDER BY rang",
    [skalaId],
  );
}
