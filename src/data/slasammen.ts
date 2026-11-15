import { hent, Transaksjon } from "../db";
import { varsleElever, varsleKlassekart, varsleVurderinger } from "./endringer";

/**
 * Slå sammen to elever (SPEC §7.1, ARBEIDSLISTE 35.1): sikkerhetsnettet for
 * duplikater ved import. Alt som hører til `tapId`, flyttes over på
 * `hovedId`, og den tapte eleven soft-slettes. Hovedposten beholder navnet
 * sitt.
 *
 * Alt leses først og skrives i én transaksjon: enten er de to slått sammen,
 * eller ingenting er rørt (#2). Kan angres med ⌘Z.
 *
 * **Når begge har en rad på samme sted** (samme økt, samme vurdering, samme
 * skoleår), kan det bare stå én. Da vinner hovedposten, og det den mangler,
 * fylles inn fra den andre. To notater i samme økt settes etter hverandre.
 *
 * `UNIQUE` gjelder også soft-slettede rader (§12). Har hovedposten en
 * slettet rad på plassen, vekkes den til live med den andres innhold i
 * stedet for at raden flyttes.
 */

type Rad = Record<string, unknown> & { id: string; slettet: string | null };

/** Tabeller med én rad per elev per noe, og hva «noe» er. */
const UNIKE: { tabell: string; nokkel: string[] }[] = [
  { tabell: "elev_klasse", nokkel: ["skolear_id"] },
  { tabell: "elev_fag", nokkel: ["skolear_fag_id"] },
  { tabell: "skaring", nokkel: ["okt_id"] },
  { tabell: "oktnotat", nokkel: ["okt_id"] },
  { tabell: "vurderingsresultat", nokkel: ["vurdering_id"] },
  { tabell: "samtale", nokkel: ["samtaledag_id", "klokkeslett"] },
  { tabell: "elevbilde", nokkel: [] },
  { tabell: "fulgt_opp", nokkel: ["nokkel"] },
  { tabell: "halvarskarakter", nokkel: ["skolear_fag_id", "termin"] },
];

/** Tabeller der eleven kan ha så mange rader som helst: de flyttes bare. */
const FRIE = ["elevnotat", "samtalemal", "plassering"];

/** Par av elever: eleven kan stå i begge kolonnene. */
const PAR: { tabell: string; a: string; b: string }[] = [
  { tabell: "elevregel", a: "elev_a", b: "elev_b" },
  { tabell: "elevonske", a: "elev_id", b: "onsker_elev_id" },
  { tabell: "neste_sammen", a: "elev_id", b: "med_elev_id" },
];

const FASTE = new Set(["id", "elev_id", "opprettet", "endret", "slettet"]);
const tom = (v: unknown) => v === null || v === undefined || v === "";

/** Innholdet i raden, uten nøkler og stempler. */
function innhold(rad: Rad): Record<string, unknown> {
  return Object.fromEntries(Object.entries(rad).filter(([k]) => !FASTE.has(k)));
}

/** Det hovedraden mangler, hentet fra den andre. */
function fyllInn(
  tabell: string,
  hoved: Rad,
  tap: Rad,
): Record<string, unknown> {
  const ut: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(innhold(tap)))
    if (tom(hoved[k]) && !tom(v)) ut[k] = v;
  // To notater fra samme økt: begge blir stående, etter hverandre.
  if (
    tabell === "oktnotat" &&
    !tom(tap.tekst) &&
    !tom(hoved.tekst) &&
    tap.tekst !== hoved.tekst
  )
    ut.tekst = `${hoved.tekst as string}\n\n${tap.tekst as string}`;
  // Mentorelev hvis en av dem var det.
  if (tabell === "elev_klasse" && tap.mentor === 1 && hoved.mentor !== 1)
    ut.mentor = 1;
  // En karakter betyr levert, også når hovedraden sto som «ikke levert».
  if (tabell === "vurderingsresultat" && ut.skalaverdi_id !== undefined) {
    ut.levert = tap.levert;
    if (tap.leveranse !== undefined) ut.leveranse = tap.leveranse;
  }
  return ut;
}

export type Sammenslaing = {
  /** rader som flyttes over på hovedposten */
  flyttet: number;
  /** steder der begge hadde en rad, og hovedpostens ble stående */
  kollisjoner: number;
};

export async function slaSammenElever(
  hovedId: string,
  tapId: string,
): Promise<Sammenslaing> {
  if (hovedId === tapId) return { flyttet: 0, kollisjoner: 0 };
  const elever = await hent<Rad>(
    "SELECT * FROM elev WHERE id IN ($1, $2) AND slettet IS NULL",
    [hovedId, tapId],
  );
  const hoved = elever.find((e) => e.id === hovedId);
  const tap = elever.find((e) => e.id === tapId);
  if (!hoved || !tap) throw new Error("Fant ikke begge elevene.");

  const t = new Transaksjon();
  let flyttet = 0;
  let kollisjoner = 0;

  for (const { tabell, nokkel } of UNIKE) {
    const alle = await hent<Rad>(
      `SELECT * FROM ${tabell} WHERE elev_id IN ($1, $2)`,
      [hovedId, tapId],
    );
    const plass = (r: Rad) => nokkel.map((k) => String(r[k])).join("|");
    const hos = new Map(
      alle.filter((r) => r.elev_id === hovedId).map((r) => [plass(r), r]),
    );
    for (const r of alle) {
      if (r.elev_id !== tapId || r.slettet) continue;
      const h = hos.get(plass(r));
      if (!h) {
        t.oppdater(tabell, r.id, { elev_id: hovedId });
        flyttet++;
        continue;
      }
      if (h.slettet) {
        // Plassen er opptatt av en slettet rad: den tar over innholdet.
        t.oppdater(tabell, h.id, { ...innhold(r), slettet: null });
        flyttet++;
      } else {
        const mangler = fyllInn(tabell, h, r);
        if (Object.keys(mangler).length > 0) t.oppdater(tabell, h.id, mangler);
        kollisjoner++;
      }
      // Et bilde blir aldri liggende i en slettet rad (§7).
      if (tabell === "elevbilde") t.oppdater(tabell, r.id, { bilde: null });
      t.slett(tabell, r.id);
    }
  }

  for (const tabell of FRIE) {
    const rader = await hent<{ id: string }>(
      `SELECT id FROM ${tabell} WHERE elev_id = $1 AND slettet IS NULL`,
      [tapId],
    );
    for (const r of rader) t.oppdater(tabell, r.id, { elev_id: hovedId });
    flyttet += rader.length;
  }

  for (const { tabell, a, b } of PAR) {
    const rader = await hent<Rad>(
      `SELECT * FROM ${tabell}
        WHERE (${a} = $1 OR ${b} = $1) AND slettet IS NULL`,
      [tapId],
    );
    for (const r of rader) {
      const ny = {
        [a]: r[a] === tapId ? hovedId : r[a],
        [b]: r[b] === tapId ? hovedId : r[b],
      };
      // Et par med eleven selv gir ingen mening: det var de to som slås sammen.
      if (ny[a] === ny[b]) t.slett(tabell, r.id);
      else {
        t.oppdater(tabell, r.id, ny);
        flyttet++;
      }
    }
  }

  // Det hovedposten ikke vet om seg selv (kjønn, sitter foran), tas med.
  const om: Record<string, unknown> = {};
  if (tom(hoved.kjonn) && !tom(tap.kjonn)) {
    om.kjonn = tap.kjonn;
    om.kjonn_kilde = tap.kjonn_kilde ?? null;
  }
  if (tap.plass_foran === 1 && hoved.plass_foran !== 1) om.plass_foran = 1;
  if (Object.keys(om).length > 0) t.oppdater("elev", hovedId, om);

  t.slett("elev", tapId);
  await t.kjor();
  varsleElever();
  varsleVurderinger();
  varsleKlassekart();
  return { flyttet, kollisjoner };
}
