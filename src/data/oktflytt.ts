import { hent, oppdater } from "../db";
import { varsle } from "./endringer";
import type { Okt } from "./okter";
import { omfordel } from "./tavle";

/**
 * Høyreklikk på en økt i Økter-lista (ARBEIDSLISTE 33.5): avlys økta, og
 * dupliser innholdet til en tom økt. «Flytt innholdet til …» er et bytte
 * (`byttInnhold` i tavle.ts), så det står ikke her.
 *
 * Alt gjelder innholdet, ikke datoene: dato, tid, rom og perioden står.
 */

type Rekkeokt = Pick<Okt, "id" | "dato" | "skaret">;

/** Feltene som kopieres når innholdet dupliseres. Perioden står. */
const INNHOLD = [
  "tema",
  "agenda",
  "plan",
  "lekse",
  "kompetansemal",
  "kladd",
] as const;

/**
 * Øktene blant `ider` som er tomme: uten tema, agenda, lekse, kladd,
 * kompetansemål og vurdering, og ikke skåret. Planen teller ikke: nye
 * økter får fagets standardplan med pause (17.5), og den er ikke innhold.
 */
export async function tommeOkter(ider: string[]): Promise<Set<string>> {
  if (ider.length === 0) return new Set();
  const plass = ider.map((_, i) => `$${i + 1}`).join(", ");
  const tomt = (f: string) => `COALESCE(TRIM(o.${f}), '') = ''`;
  const rader = await hent<{ id: string }>(
    `SELECT o.id FROM okt o
      WHERE o.id IN (${plass}) AND o.slettet IS NULL
        AND ${["tema", "agenda", "lekse", "kladd", "kompetansemal"].map(tomt).join(" AND ")}
        AND NOT EXISTS (SELECT 1 FROM okt_kompetansemal m
                         WHERE m.okt_id = o.id AND m.slettet IS NULL)
        AND NOT EXISTS (SELECT 1 FROM vurdering_okt v
                         WHERE v.okt_id = o.id AND v.slettet IS NULL)
        AND NOT EXISTS (SELECT 1 FROM skaring s
                         WHERE s.okt_id = o.id AND s.slettet IS NULL)`,
    ider,
  );
  return new Set(rader.map((r) => r.id));
}

/**
 * Plassene innholdet går gjennom når økta på `fra` avlyses: økta selv, og
 * øktene etter den fram til og med den første tomme. Skårede økter ligger
 * fast og hoppes over. Null når økta er skåret eller tom, eller når det
 * ikke finnes noen tom økt å skyve inn i.
 */
export function avlyskjede(
  rekke: Rekkeokt[],
  fra: number,
  tomme: Set<string>,
): number[] | null {
  const okt = rekke[fra];
  if (!okt || okt.skaret > 0 || tomme.has(okt.id)) return null;
  const kjede = [fra];
  for (let i = fra + 1; i < rekke.length; i++) {
    if (rekke[i].skaret > 0) continue;
    kjede.push(i);
    if (tomme.has(rekke[i].id)) return kjede;
  }
  return null;
}

/**
 * Kartet til `omfordel`: hver plass i kjeden får innholdet fra plassen
 * før, og den avlyste økta får det tomme fra den siste.
 */
export function avlyskart(kjede: number[]): Map<number, number> {
  const kart = new Map<number, number>();
  for (let k = 1; k < kjede.length; k++) kart.set(kjede[k], kjede[k - 1]);
  kart.set(kjede[0], kjede[kjede.length - 1]);
  return kart;
}

/** Kartet som flytter alt tilbake dit det var. */
export function snu(kart: Map<number, number>): Map<number, number> {
  return new Map([...kart].map(([til, fra]) => [fra, til]));
}

export type Avlysning =
  | { ok: true; til: string; angre: () => Promise<void> }
  | { ok: false; grunn: "skaret" | "tom" | "fullt" };

/**
 * Avlyser økta på plass `fra` i rekka (øktene i faget, i rekkefølge):
 * datoen står, og innholdet rykker én økt fram, til og med den første
 * tomme. Svaret sier hvor kjeden endte (`til`, en økt-id), og har en
 * angrefunksjon som flytter alt tilbake.
 */
export async function avlysOkt(
  rekke: Rekkeokt[],
  fra: number,
): Promise<Avlysning> {
  const okt = rekke[fra];
  if (!okt) return { ok: false, grunn: "tom" };
  if (okt.skaret > 0) return { ok: false, grunn: "skaret" };
  const tomme = await tommeOkter(rekke.map((o) => o.id));
  if (tomme.has(okt.id)) return { ok: false, grunn: "tom" };
  const kjede = avlyskjede(rekke, fra, tomme);
  if (!kjede) return { ok: false, grunn: "fullt" };

  const kart = avlyskart(kjede);
  if (!(await omfordel(rekke, kart))) return { ok: false, grunn: "skaret" };
  const ider = rekke.map((o) => o.id);
  return {
    ok: true,
    til: rekke[kjede[kjede.length - 1]].id,
    angre: async () => {
      await omfordel(await hentRekke(ider), snu(kart));
    },
  };
}

/** Øktene med de samme id-ene, i samme rekkefølge, slik de står nå. */
async function hentRekke(ider: string[]): Promise<Rekkeokt[]> {
  const plass = ider.map((_, i) => `$${i + 1}`).join(", ");
  const rader = await hent<Rekkeokt>(
    `SELECT o.id, o.dato,
            (SELECT COUNT(*) FROM skaring s
              WHERE s.okt_id = o.id AND s.slettet IS NULL) AS skaret
       FROM okt o WHERE o.id IN (${plass})`,
    ider,
  );
  const per = new Map(rader.map((r) => [r.id, r]));
  return ider.map((id) => per.get(id)!);
}

/**
 * Kopierer innholdet i økta `fra` til økta `til`: tema, agenda, plan,
 * lekse, kladd og kompetansemål. Perioden, vurderingene, skåringene og
 * loggen følger ikke med. Svaret er en angrefunksjon som setter `til`
 * tilbake slik den var.
 */
export async function kopierInnhold(
  fra: string,
  til: string,
): Promise<() => Promise<void>> {
  const felt = INNHOLD.join(", ");
  const [kilde] = await hent<Record<string, unknown>>(
    `SELECT ${felt} FROM okt WHERE id = $1`,
    [fra],
  );
  const [for_] = await hent<Record<string, unknown>>(
    `SELECT ${felt} FROM okt WHERE id = $1`,
    [til],
  );
  const mal = async (id: string) =>
    (
      await hent<{ kode: string }>(
        "SELECT kode FROM okt_kompetansemal WHERE okt_id = $1 AND slettet IS NULL",
        [id],
      )
    ).map((r) => r.kode);
  const [malFra, malFor] = await Promise.all([mal(fra), mal(til)]);
  const verdier = (r: Record<string, unknown> | undefined) =>
    Object.fromEntries(INNHOLD.map((f) => [f, r?.[f] ?? null]));

  const { settOktmal } = await import("./perioder");
  await oppdater("okt", til, verdier(kilde));
  for (const k of malFor.filter((k) => !malFra.includes(k)))
    await settOktmal(til, k, false);
  for (const k of malFra.filter((k) => !malFor.includes(k)))
    await settOktmal(til, k, true);
  varsle();

  return async () => {
    await oppdater("okt", til, verdier(for_));
    for (const k of malFra.filter((k) => !malFor.includes(k)))
      await settOktmal(til, k, false);
    for (const k of malFor.filter((k) => !malFra.includes(k)))
      await settOktmal(til, k, true);
    varsle();
  };
}
