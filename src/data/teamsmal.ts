import { ukenummer } from "./kalender";
import { hent } from "../db";
import { hentInnstilling, settInnstilling } from "./skolear";

/**
 * «Kopier til Teams» på en økt (ARBEIDSLISTE 41.8, lerretet UnslopKopimal).
 *
 * Læreren lager malen selv under Innstillinger › Kopiering, så den kan være
 * ulik fra lærer til lærer. Feltene er bare det som står under «Til
 * elevene» og når økta er: aldri plan, kladd, logg eller noe om elevene —
 * samme grense som kalenderen (SPEC §8.1).
 *
 * `{neste}` er dag og dato for neste økt i samme fag, `{nestetema}` temaet
 * der (43.6). Finnes ingen neste økt, faller linja bort som andre tomme felt.
 *
 * `#` foran en linje gir overskrift, `**…**` gir fet skrift. En linje der et
 * felt er tomt, tas ikke med. Det kopieres som HTML med ren tekst som
 * reserve.
 */

export const MALFELT = [
  "uke",
  "dag",
  "dato",
  "tid",
  "rom",
  "fag",
  "tema",
  "agenda",
  "lekse",
  "neste",
  "nestetema",
] as const;
export type Malfelt = (typeof MALFELT)[number];

export const STANDARDMAL = [
  "# Uke {uke}",
  "# {dag} {dato}, kl. {tid}",
  "**Agenda:** {agenda}",
  "",
  "**Lekse til {neste}:** {lekse}",
].join("\n");

const NOKKEL = "teamsmal";

export async function hentTeamsmal(): Promise<string> {
  return (await hentInnstilling(NOKKEL)) ?? STANDARDMAL;
}

export async function settTeamsmal(mal: string): Promise<void> {
  await settInnstilling(NOKKEL, mal);
}

/** Det fra økta som kan gå ut. Ingenting annet tas imot. */
export type Teamsokt = {
  fagKode: string;
  dato: string;
  klokkeslett: string | null;
  sted?: string | null;
  tema: string | null;
  agenda: string | null;
  lekse?: string | null;
  /** neste økt i samme fag, til {neste} og {nestetema} (43.6) */
  neste?: { dato: string; tema: string | null } | null;
  /** til å slå opp neste økt når `neste` ikke er gitt */
  id?: string;
  skolearFagId?: string;
};

export function feltverdier(okt: Teamsokt): Record<Malfelt, string> {
  const d = new Date(`${okt.dato}T12:00:00`);
  return {
    uke: String(ukenummer(okt.dato)),
    dag: d.toLocaleDateString("nb-NO", { weekday: "long" }),
    dato: `${d.getDate()}.${d.getMonth() + 1}`,
    tid: okt.klokkeslett ?? "",
    rom: okt.sted?.trim() ?? "",
    fag: okt.fagKode,
    tema: okt.tema?.trim() ?? "",
    agenda: okt.agenda?.trim() ?? "",
    lekse: okt.lekse?.trim() ?? "",
    neste: okt.neste ? dagOgDato(okt.neste.dato) : "",
    nestetema: okt.neste?.tema?.trim() ?? "",
  };
}

/** «tirsdag 15.12» */
function dagOgDato(dato: string): string {
  const d = new Date(`${dato}T12:00:00`);
  return `${d.toLocaleDateString("nb-NO", { weekday: "long" })} ${d.getDate()}.${d.getMonth() + 1}`;
}

/** Neste økt i samme fag etter denne (dato, så klokkeslett), eller null. */
export async function nesteOkt(okt: {
  id: string;
  skolearFagId: string;
  dato: string;
  klokkeslett: string | null;
}): Promise<{ dato: string; tema: string | null } | null> {
  const [neste] = await hent<{ dato: string; tema: string | null }>(
    `SELECT dato, tema FROM okt
      WHERE skolear_fag_id = $1 AND slettet IS NULL AND id <> $2
        AND (dato > $3 OR (dato = $3 AND COALESCE(klokkeslett, '') > $4))
      ORDER BY dato, klokkeslett LIMIT 1`,
    [okt.skolearFagId, okt.id, okt.dato, okt.klokkeslett ?? ""],
  );
  return neste ?? null;
}

/**
 * Malen fylt ut, linje for linje. En linje med et tomt felt faller bort. Har
 * et felt flere linjer (agenda), står den første der feltet står og resten
 * under. Tomme linjer i malen beholdes, men aldri to etter hverandre eller
 * først og sist.
 */
export function fyllMal(mal: string, okt: Teamsokt): string[] {
  const v = feltverdier(okt);
  const ut: string[] = [];
  for (const linje of mal.split("\n")) {
    const felt = [...linje.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    if (
      felt.some(
        (f) => (MALFELT as readonly string[]).includes(f) && !v[f as Malfelt],
      )
    )
      continue;
    const ekstra: string[] = [];
    const fylt = linje.replace(/\{(\w+)\}/g, (hele, f: string) => {
      if (!(MALFELT as readonly string[]).includes(f)) return hele;
      const [forste, ...rest] = v[f as Malfelt].split("\n");
      ekstra.push(...rest);
      return forste;
    });
    ut.push(fylt, ...ekstra);
  }
  const rene: string[] = [];
  for (const l of ut)
    if (
      l.trim() !== "" ||
      (rene.length > 0 && rene[rene.length - 1].trim() !== "")
    )
      rene.push(l);
  while (rene.length && rene[rene.length - 1].trim() === "") rene.pop();
  return rene;
}

/** Ren tekst: uten # og **, som når det limes inn der HTML ikke tas imot. */
export function somTekst(linjer: string[]): string {
  return linjer
    .map((l) => l.replace(/^#+\s*/, "").replace(/\*\*(.+?)\*\*/g, "$1"))
    .join("\n");
}

function vask(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** HTML for Teams: # blir overskrift, ** fet, «- » punkter. */
export function somHtml(linjer: string[]): string {
  const ut: string[] = [];
  let liste = false;
  for (const l of linjer) {
    const punkt = /^\s*[-•]\s+/.test(l);
    if (liste && !punkt) {
      ut.push("</ul>");
      liste = false;
    }
    const inn = vask(
      l.replace(/^\s*[-•]\s+/, "").replace(/^#+\s*/, ""),
    ).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    if (punkt) {
      if (!liste) ut.push("<ul>");
      liste = true;
      ut.push(`<li>${inn}</li>`);
    } else if (/^#/.test(l)) ut.push(`<h3>${inn}</h3>`);
    else if (l.trim() === "") ut.push("<br>");
    else ut.push(`<p>${inn}</p>`);
  }
  if (liste) ut.push("</ul>");
  return ut.join("");
}

/** Kopierer økta etter malen: HTML, med ren tekst som reserve. */
export async function kopierTilTeams(okt: Teamsokt): Promise<void> {
  if (okt.neste === undefined && okt.id && okt.skolearFagId)
    okt = {
      ...okt,
      neste: await nesteOkt({
        id: okt.id,
        skolearFagId: okt.skolearFagId,
        dato: okt.dato,
        klokkeslett: okt.klokkeslett,
      }),
    };
  const linjer = fyllMal(await hentTeamsmal(), okt);
  const tekst = somTekst(linjer);
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([somHtml(linjer)], { type: "text/html" }),
        "text/plain": new Blob([tekst], { type: "text/plain" }),
      }),
    ]);
  } catch {
    await navigator.clipboard.writeText(tekst);
  }
}
