import type { HeatmapRute } from "./elevportal";

/**
 * Det smale elevkortet i økta (ARBEIDSLISTE §40): innsatsen i faget måned
 * for måned så langt i året, tellingen under, og hva eleven fikk sist.
 * Rene funksjoner, så reglene kan testes.
 */

/** Skåremerket for én økt: grønn, gul, rød, ikke i økta, eller ikke sett. */
export type Merke = "g" | "y" | "r" | "o" | "t";

/** Merket for en avholdt økt; null når økta ikke er holdt ennå. */
export function merkeFor(r: HeatmapRute): Merke | null {
  if (r.avholdt === 0) return null;
  if (r.tellerIkke === 1) return "o";
  if (r.verdiFarge === "gronn") return "g";
  if (r.verdiFarge === "gul") return "y";
  if (r.verdiFarge === "rod") return "r";
  return "t";
}

export type Maned = { maned: string; navn: string; merker: Merke[] };

/**
 * Månedene så langt (40.5): fra den første holdte økta til og med
 * `idag`s måned, ikke måneder som ikke har kommet. Økter etter `idag`
 * tas ikke med.
 */
export function innsatsPerManed(ruter: HeatmapRute[], idag: string): Maned[] {
  const holdt = ruter
    .filter((r) => r.dato <= idag)
    .map((r) => ({ r, m: merkeFor(r) }))
    .filter((x): x is { r: HeatmapRute; m: Merke } => x.m !== null)
    .sort((a, b) => a.r.dato.localeCompare(b.r.dato));
  const ut: Maned[] = [];
  for (const { r, m } of holdt) {
    const maned = r.dato.slice(0, 7);
    let siste = ut[ut.length - 1];
    if (!siste || siste.maned !== maned) {
      siste = { maned, navn: manednavn(maned), merker: [] };
      ut.push(siste);
    }
    siste.merker.push(m);
  }
  return ut;
}

const MANEDER = [
  "jan",
  "feb",
  "mar",
  "apr",
  "mai",
  "jun",
  "jul",
  "aug",
  "sep",
  "okt",
  "nov",
  "des",
];
function manednavn(maned: string): string {
  return MANEDER[Number(maned.slice(5, 7)) - 1] ?? maned;
}

/** «8 grønn, 5 gul, 2 rød, 1 ikke i økta», uten de som er null. */
export function telling(maneder: Maned[]): string {
  const n = { g: 0, y: 0, r: 0, o: 0, t: 0 };
  for (const m of maneder) for (const x of m.merker) n[x]++;
  return [
    [n.g, "grønn"],
    [n.y, "gul"],
    [n.r, "rød"],
    [n.o, "ikke i økta"],
  ]
    .filter(([a]) => (a as number) > 0)
    .map(([a, t]) => `${a} ${t}`)
    .join(", ");
}

const SIST: Record<Merke, string> = {
  g: "grønn",
  y: "gul",
  r: "rød",
  o: "ikke i økta",
  t: "ikke sett",
};

/** Hva eleven fikk i forrige holdte økt før `dato` («sist: rød»), eller null. */
export function sist(ruter: HeatmapRute[], dato: string): string | null {
  const forrige = ruter
    .filter((r) => r.dato < dato && merkeFor(r) !== null)
    .sort((a, b) => b.dato.localeCompare(a.dato))[0];
  return forrige ? SIST[merkeFor(forrige)!] : null;
}

/**
 * «0 av 21 økter, 0 %», og om det er på grensen (10 %) eller over den.
 * «På grensen» om 13 % ville sagt for lite.
 */
export function fravaerstekst(
  borte: number,
  okter: number,
  andel: number | null,
): { tekst: string; grensen: boolean } {
  const pst = andel === null ? (okter ? borte / okter : 0) : andel;
  const grensen = pst >= 0.1;
  const hele = Math.round(pst * 100);
  const merke = !grensen ? "" : hele > 10 ? ", over grensen" : ", på grensen";
  return { tekst: `${borte} av ${okter} økter, ${hele} %${merke}`, grensen };
}
