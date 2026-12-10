import { hent, oppdater, settInn } from "../db";
import { varsleVurderinger } from "./endringer";

/**
 * Kolonner du fører inn selv i Karakterer (ARBEIDSLISTE 43.1–43.3, lerretet
 * UnslopKarakterer): vurderinger holdt utenfor Økta, eller midttermin. En
 * slik kolonne er en vanlig vurdering med `fort_inn = 1` (migrasjon 044).
 *
 * - Karakter og Karakter og kommentar: en verdi på skalaen, og kommentaren.
 * - Tekst: står i resultatets kommentar.
 * - Avkrysning: `leveranse = 'levert'`, som Karakterer viser som «levert».
 * - «Teller i karaktergrunnlaget» er vekta: 0 = teller ikke (som 29.4).
 */

export type Innforing =
  "karakter" | "karakter_kommentar" | "tekst" | "avkrysning";

export const INNFORINGER: { id: Innforing; navn: string; hint: string }[] = [
  { id: "karakter", navn: "Karakter", hint: "på en skala" },
  {
    id: "karakter_kommentar",
    navn: "Karakter og kommentar",
    hint: "f.eks. midttermin",
  },
  { id: "tekst", navn: "Tekst", hint: "et kort notat" },
  { id: "avkrysning", navn: "Avkrysning", hint: "ja eller nei" },
];

/** Har kolonnen en karakter på en skala? */
export const harSkala = (i: Innforing | null) =>
  i === "karakter" || i === "karakter_kommentar";

export async function lagKolonne(k: {
  skolearFagId: string;
  tittel: string;
  /** ISO-dato, eller null */
  dato: string | null;
  innforing: Innforing;
  skalaId: string;
  /** teller i karaktergrunnlaget med denne vekta; 0 = teller ikke */
  vekt: number;
  visIKalender: boolean;
}): Promise<string> {
  const id = await settInn("vurdering", {
    skolear_fag_id: k.skolearFagId,
    skala_id: k.skalaId,
    tittel: k.tittel,
    type: null,
    frist: k.dato,
    vekt: k.vekt,
    fort_inn: 1,
    innforing: k.innforing,
    vis_i_kalender: k.visIKalender ? 1 : 0,
  });
  varsleVurderinger();
  return id;
}

/**
 * Setter det som står i én celle. `kode` er karakteren slik den skrives
 * (må finnes på skalaen; tom tekst fjerner den), `kommentar` er teksten,
 * `avkrysset` er avkrysningen. Feltene som ikke er med, står.
 * Svaret er false når koden ikke finnes på skalaen.
 */
export async function settCelle(
  vurderingId: string,
  elevId: string,
  endring: {
    kode?: string | null;
    kommentar?: string | null;
    avkrysset?: boolean;
  },
): Promise<boolean> {
  const felter: Record<string, unknown> = {};
  if (endring.kode !== undefined) {
    const kode = endring.kode?.trim() ?? "";
    if (kode === "") felter.skalaverdi_id = null;
    else {
      const [v] = await hent<{ id: string; rang: number }>(
        `SELECT sv.id, sv.rang FROM skalaverdi sv
           JOIN vurdering v ON v.skala_id = sv.skala_id
          WHERE v.id = $1 AND sv.slettet IS NULL
            AND LOWER(sv.kode) = LOWER($2)`,
        [vurderingId, kode],
      );
      if (!v) return false;
      felter.skalaverdi_id = v.id;
      felter.levert = v.rang > 0 ? 1 : 0;
    }
  }
  if (endring.kommentar !== undefined)
    felter.kommentar = endring.kommentar?.trim() || null;
  if (endring.avkrysset !== undefined)
    felter.leveranse = endring.avkrysset ? "levert" : null;

  const [rad] = await hent<{ id: string }>(
    "SELECT id FROM vurderingsresultat WHERE vurdering_id = $1 AND elev_id = $2",
    [vurderingId, elevId],
  );
  if (rad)
    await oppdater("vurderingsresultat", rad.id, { ...felter, slettet: null });
  else
    await settInn("vurderingsresultat", {
      vurdering_id: vurderingId,
      elev_id: elevId,
      ...felter,
    });
  varsleVurderinger();
  return true;
}

export type Kolonnehendelse = {
  id: string;
  tittel: string;
  dato: string;
  skolearFagId: string;
  fagKode: string;
};

/**
 * Kolonnene med «Vis i kalenderen» (43.2), til kalenderen i appen. Bare for
 * læreren: kalenderstrømmen og CalDAV leser bare økter og samtaler.
 */
export async function hentKolonnehendelser(
  skolearId: string,
): Promise<Kolonnehendelse[]> {
  return hent<Kolonnehendelse>(
    `SELECT v.id, v.tittel, v.frist AS dato, v.skolear_fag_id AS skolearFagId,
            (SELECT kode FROM fagvisning WHERE id = sf.id) AS fagKode
       FROM vurdering v
       JOIN skolear_fag sf ON sf.id = v.skolear_fag_id
                          AND sf.slettet IS NULL AND sf.skolear_id = $1
      WHERE v.slettet IS NULL AND v.fort_inn = 1 AND v.vis_i_kalender = 1
        AND v.frist IS NOT NULL
      ORDER BY v.frist`,
    [skolearId],
  );
}
