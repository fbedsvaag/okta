import { hent, idag, settInn } from "../db";
import { lagreTrekning } from "./samtale";
import { varsleElever, varsleVurderinger } from "./endringer";
import { opprettElevnotat } from "./elevnotat";
import type { Samtalemal, Samtalerunde } from "./samtalerunde";

/**
 * Notatene fra mentorsamtalene samlet (ARBEIDSLISTE §37): alle samtalene i
 * en runde under hverandre, én elev over hele året, og en tabell elev ×
 * runde. Bare til lesing her; notatet skrives i Gjennomfør.
 *
 * **Bare for læreren** (37.5). Det som hentes her, leses ikke av eksport,
 * arkiv, kalender, karakterer eller oppsettfila; personvern.test.ts holder
 * det slik.
 */

/** Én samtale med en mentorelev, med notatet og målene satt i den. */
export type Mentorsamtale = {
  samtaleId: string;
  elevId: string;
  /** runden; null for en ekstra samtale utenfor rundene */
  rundeId: string | null;
  dato: string;
  klokkeslett: string;
  varighetMin: number;
  motte: boolean;
  medForesatt: boolean;
  notat: string | null;
  notatId: string | null;
  folgesOpp: boolean;
};

export type Mentornotater = {
  samtaler: Mentorsamtale[];
  /** alle målene til elevene, med samtalen de ble satt i */
  mal: Samtalemal[];
};

/**
 * Alle mentorsamtalene i året: dagene uten fag og uten vurdering (det er
 * det som skiller dem fra fagsamtaler, som `IKKE_MENTORNOTAT`).
 */
export async function hentMentornotater(
  skolearId: string,
): Promise<Mentornotater> {
  const samtaler = await hent<
    Omit<Mentorsamtale, "motte" | "medForesatt" | "folgesOpp"> & {
      motte: number;
      medForesatt: number;
      folgesOpp: number | null;
    }
  >(
    `SELECT s.id AS samtaleId, s.elev_id AS elevId,
            d.samtalerunde_id AS rundeId, d.dato, s.klokkeslett,
            s.varighet_min AS varighetMin, s.motte,
            s.med_foresatt AS medForesatt,
            n.tekst AS notat, n.id AS notatId,
            n.skal_folges_opp AS folgesOpp
       FROM samtale s
       JOIN samtaledag d ON d.id = s.samtaledag_id AND d.slettet IS NULL
       JOIN elev e ON e.id = s.elev_id AND e.slettet IS NULL
       LEFT JOIN elevnotat n ON n.id = (
            SELECT id FROM elevnotat
             WHERE samtale_id = s.id AND slettet IS NULL
             ORDER BY opprettet DESC LIMIT 1)
      WHERE s.slettet IS NULL AND d.skolear_id = $1
        AND d.skolear_fag_id IS NULL AND d.vurdering_id IS NULL
      ORDER BY d.dato, s.klokkeslett`,
    [skolearId],
  );
  const mal = await hent<Samtalemal>(
    `SELECT m.id, m.elev_id AS elevId, m.samtale_id AS samtaleId, m.tekst,
            m.nadd, d.dato
       FROM samtalemal m
       JOIN elev e ON e.id = m.elev_id AND e.slettet IS NULL
       LEFT JOIN samtale s ON s.id = m.samtale_id
       LEFT JOIN samtaledag d ON d.id = s.samtaledag_id
      WHERE m.slettet IS NULL
      ORDER BY m.opprettet`,
  );
  return {
    samtaler: samtaler.map((s) => ({
      ...s,
      motte: s.motte === 1,
      medForesatt: s.medForesatt === 1,
      folgesOpp: s.folgesOpp === 1,
    })),
    mal,
  };
}

export type Samtalestatus = "holdt" | "motteIkke" | "planlagt" | "ikke";

/** Raden for én elev i én runde. */
export type Rundeelev = {
  elevId: string;
  status: Samtalestatus;
  /** samtalen som gjelder: den eleven møtte til, ellers den siste */
  samtale: Mentorsamtale | null;
  /** målene som ble satt i samtalen, til neste gang */
  tilNeste: Samtalemal[];
  /** målene fra forrige samtale med eleven, nådd eller ikke */
  fraForrige: Samtalemal[];
};

/**
 * Status for hver elev i en runde. `naa` er «YYYY-MM-DD HH:MM»: en samtale
 * er holdt når eleven møtte og tida er ute.
 */
export function rundeoversikt(
  rundeId: string,
  elever: string[],
  data: Mentornotater,
  naa: string,
): Rundeelev[] {
  return elever.map((elevId) => {
    const mine = data.samtaler.filter((s) => s.elevId === elevId);
    const her = mine.filter((s) => s.rundeId === rundeId);
    const samtale = her.find((s) => s.motte) ?? her[her.length - 1] ?? null;
    const status: Samtalestatus = !samtale
      ? "ikke"
      : !samtale.motte
        ? "motteIkke"
        : erHoldt(samtale, naa)
          ? "holdt"
          : "planlagt";
    // Forrige samtale: den siste eleven møtte til før denne.
    const forrige = samtale
      ? [...mine]
          .filter(
            (s) =>
              s.motte &&
              s.samtaleId !== samtale.samtaleId &&
              `${s.dato} ${s.klokkeslett}` <
                `${samtale.dato} ${samtale.klokkeslett}`,
          )
          .pop()
      : undefined;
    return {
      elevId,
      status,
      samtale,
      tilNeste: samtale
        ? data.mal.filter((m) => m.samtaleId === samtale.samtaleId)
        : [],
      fraForrige: forrige
        ? data.mal.filter((m) => m.samtaleId === forrige.samtaleId)
        : [],
    };
  });
}

export function erHoldt(s: Mentorsamtale, naa: string): boolean {
  if (!s.motte || !s.dato) return false;
  const [h, m] = s.klokkeslett.split(":").map(Number);
  const slutt = h * 60 + m + s.varighetMin;
  const kl = `${String(Math.floor(slutt / 60)).padStart(2, "0")}:${String(slutt % 60).padStart(2, "0")}`;
  return `${s.dato} ${kl}` <= naa;
}

/** Tallene øverst i en runde. */
export function rundetall(rader: Rundeelev[]) {
  const holdt = rader.filter((r) => r.status === "holdt");
  return {
    holdt: holdt.length,
    motteIkke: rader.filter((r) => r.status === "motteIkke").length,
    igjen: rader.filter((r) => r.status === "planlagt" || r.status === "ikke")
      .length,
    malSatt: holdt.reduce((n, r) => n + r.tilNeste.length, 0),
    folgesOpp: holdt.filter((r) => r.samtale?.folgesOpp).length,
  };
}

/** Treffer søket navnet, notatet eller målene? Store bokstaver teller ikke. */
export function treffer(r: Rundeelev, navn: string, sok: string): boolean {
  const q = sok.trim().toLocaleLowerCase("nb-NO");
  if (!q) return true;
  return [navn, r.samtale?.notat ?? "", ...r.tilNeste.map((m) => m.tekst)]
    .join(" ")
    .toLocaleLowerCase("nb-NO")
    .includes(q);
}

/**
 * En ekstra samtale utenfor rundene (37.3): en dag uten fag og runde, med
 * én samtale nå, og et tomt notat. Dagen uten fag gjør at notatet holdes
 * unna eksport som alle andre mentornotater.
 */
export async function nyEkstraSamtale(
  skolearId: string,
  elevId: string,
  klokkeslett: string,
): Promise<string> {
  const dato = idag();
  const dagId = await settInn("samtaledag", {
    skolear_id: skolearId,
    skolear_fag_id: null,
    vurdering_id: null,
    samtalerunde_id: null,
    okt_id: null,
    dato,
    fra: klokkeslett,
    til: klokkeslett,
    lunsj_fra: null,
    lunsj_min: null,
  });
  await lagreTrekning(dagId, [
    { elevId, klokkeslett, varighetMin: 20, tema: null },
  ]);
  const [s] = await hent<{ id: string }>(
    `SELECT id FROM samtale WHERE samtaledag_id = $1 AND slettet IS NULL`,
    [dagId],
  );
  if (s)
    await opprettElevnotat(elevId, skolearId, {
      dato,
      tekst: "",
      samtaleId: s.id,
    });
  varsleElever();
  varsleVurderinger();
  return s?.id ?? "";
}

export type { Samtalerunde };
