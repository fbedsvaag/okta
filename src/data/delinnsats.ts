import { hent, idag } from "../db";
import { ukenummer } from "./kalender";

/**
 * Del innsatsen med eleven (ARBEIDSLISTE 43.4, lerretet UnslopElevkort):
 * elevens egen innsats i ett fag, økt for økt, som tabell, tekst eller
 * bilde, til en Teams-chat med eleven.
 *
 * Bare én elev og ett fag: spørringen tar imot elev-id og fag, og leser
 * bare skåringene. Notater, andre elever og ikke skårede økter blir aldri
 * med. Læreren kan alltid ta ut sine egne data (43.5); grensen mot innsats
 * i Teams gjelder det som vises for flere elever samtidig.
 */

export type Innsatsfarge = "gronn" | "gul" | "rod" | "ikke";
export type Delrad = {
  dato: string;
  uke: number;
  farge: Innsatsfarge;
  periodeId: string | null;
};
export type Delperiode = "fire" | "periode" | "aar";

export const EMOJI: Record<Innsatsfarge, string> = {
  gronn: "🟩",
  gul: "🟨",
  rod: "🟥",
  ikke: "⬛",
};
export const ORD: Record<Innsatsfarge, string> = {
  gronn: "Grønn",
  gul: "Gul",
  rod: "Rød",
  ikke: "Ikke i økta",
};
export const PERIODETEKST: Record<Delperiode, string> = {
  fire: "de siste fire ukene",
  periode: "denne perioden",
  aar: "så langt i år",
};

/** Elevens skårede økter i faget, eldste først. */
export async function hentDelinnsats(
  elevId: string,
  skolearFagId: string,
): Promise<Delrad[]> {
  const rader = await hent<{
    dato: string;
    periodeId: string | null;
    farge: string | null;
    tellerIkke: number;
  }>(
    `SELECT o.dato, o.periode_id AS periodeId, sv.farge,
            sv.teller_ikke AS tellerIkke
       FROM skaring s
       JOIN okt o ON o.id = s.okt_id AND o.slettet IS NULL
       JOIN skalaverdi sv ON sv.id = s.skalaverdi_id
      WHERE s.elev_id = $1 AND o.skolear_fag_id = $2 AND s.slettet IS NULL
        AND o.dato <= $3
      ORDER BY o.dato, o.klokkeslett`,
    [elevId, skolearFagId, idag()],
  );
  return rader.flatMap((r): Delrad[] => {
    const farge: Innsatsfarge | null =
      r.tellerIkke === 1
        ? "ikke"
        : r.farge === "gronn" || r.farge === "gul" || r.farge === "rod"
          ? r.farge
          : null;
    return farge
      ? [
          {
            dato: r.dato,
            uke: ukenummer(r.dato),
            farge,
            periodeId: r.periodeId,
          },
        ]
      : [];
  });
}

/**
 * Radene i perioden: de siste 28 dagene, perioden den siste økta står i,
 * eller hele året.
 */
export function iPerioden(
  rader: Delrad[],
  periode: Delperiode,
  dag: string,
): Delrad[] {
  if (periode === "aar") return rader;
  if (periode === "periode") {
    const sist = rader[rader.length - 1]?.periodeId ?? null;
    return sist ? rader.filter((r) => r.periodeId === sist) : rader;
  }
  const fra = new Date(`${dag}T12:00:00`);
  fra.setDate(fra.getDate() - 28);
  const grense = fra.toLocaleDateString("sv-SE");
  return rader.filter((r) => r.dato > grense);
}

/** «18.11» */
export const kortDato = (dato: string) => {
  const d = new Date(`${dato}T12:00:00`);
  return `${d.getDate()}.${d.getMonth() + 1}`;
};

/** Øktene gruppert per uke, i rekkefølge. */
export function perUke(rader: Delrad[]): { uke: number; rader: Delrad[] }[] {
  const ut: { uke: number; rader: Delrad[] }[] = [];
  for (const r of rader) {
    const sist = ut[ut.length - 1];
    if (sist && sist.uke === r.uke) sist.rader.push(r);
    else ut.push({ uke: r.uke, rader: [r] });
  }
  return ut;
}

/** «Til sammen 8 økter: 5 grønne, 2 gule, 1 rød og 1 ikke i økta.» */
export function oppsummering(rader: Delrad[]): string {
  const n = (f: Innsatsfarge) => rader.filter((r) => r.farge === f).length;
  const flertall = (x: number, en: string, flere: string) =>
    `${x} ${x === 1 ? en : flere}`;
  const deler = [
    flertall(n("gronn"), "grønn", "grønne"),
    flertall(n("gul"), "gul", "gule"),
    flertall(n("rod"), "rød", "røde"),
  ];
  const ikke = n("ikke");
  return (
    `Til sammen ${flertall(rader.length, "økt", "økter")}: ${deler.join(", ")}` +
    (ikke ? ` og ${ikke} ikke i økta.` : ".")
  );
}

export type Deltekst = {
  hilsen: string;
  rader: Delrad[];
  avslutning: string;
  medDato: boolean;
};

/** Tekst: én linje per uke, med fargeforklaringen øverst. */
export function somTekst(d: Deltekst): string {
  const linjer = [
    d.hilsen.trim(),
    "",
    "🟩 grønn  🟨 gul  🟥 rød  ⬛ ikke i økta",
    ...perUke(d.rader).map(
      (u) =>
        `Uke ${u.uke}: ` +
        u.rader
          .map(
            (r) => EMOJI[r.farge] + (d.medDato ? ` ${kortDato(r.dato)}` : ""),
          )
          .join("  "),
    ),
    "",
    oppsummering(d.rader),
  ];
  if (d.avslutning.trim()) linjer.push("", d.avslutning.trim());
  return linjer.filter((l, i) => i > 0 || l !== "").join("\n");
}

/** Tabellen som ren tekst, reserven når HTML ikke tas imot. */
export function somTabelltekst(d: Deltekst): string {
  const linjer = [
    d.hilsen.trim(),
    "",
    d.medDato ? "Uke\tDato\tInnsats" : "Uke\tInnsats",
    ...d.rader.map(
      (r) =>
        `${r.uke}\t${d.medDato ? `${kortDato(r.dato)}\t` : ""}${EMOJI[r.farge]} ${ORD[r.farge]}`,
    ),
    "",
    oppsummering(d.rader),
  ];
  if (d.avslutning.trim()) linjer.push("", d.avslutning.trim());
  return linjer.filter((l, i) => i > 0 || l !== "").join("\n");
}

const vask = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Tabellen som HTML for Teams: Uke, Dato, Innsats med fargen og ordet. */
export function somTabellHtml(d: Deltekst): string {
  const celle = "border:1px solid #ddd;padding:4px 10px;text-align:left";
  const hode = ["Uke", ...(d.medDato ? ["Dato"] : []), "Innsats"]
    .map((h) => `<th style="${celle}">${h}</th>`)
    .join("");
  const rader = d.rader
    .map(
      (r) =>
        `<tr><td style="${celle}">${r.uke}</td>` +
        (d.medDato ? `<td style="${celle}">${kortDato(r.dato)}</td>` : "") +
        `<td style="${celle}">${EMOJI[r.farge]} ${ORD[r.farge]}</td></tr>`,
    )
    .join("");
  return (
    (d.hilsen.trim() ? `<p>${vask(d.hilsen.trim())}</p>` : "") +
    `<table style="border-collapse:collapse"><tr>${hode}</tr>${rader}</table>` +
    `<p>${vask(oppsummering(d.rader))}</p>` +
    (d.avslutning.trim() ? `<p>${vask(d.avslutning.trim())}</p>` : "")
  );
}
