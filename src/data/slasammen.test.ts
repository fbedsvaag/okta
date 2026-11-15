import { beforeEach, describe, expect, it, vi } from "vitest";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const { angreSkriving, tomSkrivelogg } = await import("../db");
const { leggFagIAr } = await import("./fag");
const { opprettSkolear } = await import("./skolear");
const { opprettElev, koblePaFag, frakobleFag, hentElevvalg } =
  await import("./elever");
const { opprettOkt, settSkaring, settSkaringsnotat } = await import("./okter");
const { opprettVurdering, hentSkalaverdier, settResultat } =
  await import("./vurderinger");
const { opprettElevnotat } = await import("./elevnotat");
const { settElevbilde } = await import("./elevbilde");
const { leggTilOnske } = await import("./onsker");
const { slaSammenElever } = await import("./slasammen");

let ar = "";
let mfl = "";
let eng = "";

const en = async <T>(sql: string, a: unknown[] = []) =>
  (await base.select<T[]>(sql, a))[0];
const tell = async (tabell: string, elev: string) =>
  (
    await en<{ n: number }>(
      `SELECT COUNT(*) AS n FROM ${tabell} WHERE elev_id = $1 AND slettet IS NULL`,
      [elev],
    )
  ).n;

async function trafikklys() {
  return base.select<{ id: string; kode: string }[]>(
    `SELECT sv.id, sv.kode FROM skalaverdi sv JOIN skala s ON s.id = sv.skala_id
      WHERE s.bruksomrade = 'skaring' ORDER BY sv.rang`,
  );
}

beforeEach(async () => {
  base.nullstill();
  ar = await opprettSkolear("2026/27", "2026-08-17", "2027-06-20");
  mfl = await leggFagIAr(ar, "MFL1", "Markedsføring", null);
  eng = await leggFagIAr(ar, "ENG1", "Engelsk", null);
});

describe("slå sammen to elever (§7.1)", () => {
  it("flytter fag, skåringer, resultater og notater over på hovedposten", async () => {
    const hoved = await opprettElev("Christopher", "Moltisanti");
    const tap = await opprettElev("Cristopher", "Moltisanti");
    await koblePaFag(hoved, mfl);
    await koblePaFag(tap, eng);
    const lys = await trafikklys();
    const oktM = await opprettOkt(mfl, "MFL1", "2026-09-01", "08:30", 90);
    const oktE = await opprettOkt(eng, "ENG1", "2026-09-02", "08:30", 90);
    await settSkaring(hoved, oktM, lys[3].id);
    await settSkaring(tap, oktE, lys[1].id);
    await settSkaringsnotat(tap, oktE, "Kom sent");
    const [skala] = await base.select<{ id: string }[]>(
      "SELECT id FROM skala WHERE bruksomrade = 'vurdering' AND navn LIKE 'Karakter%' LIMIT 1",
    );
    const v = await opprettVurdering(eng, skala.id, "Essay", "skriftlig", null);
    const verdier = await hentSkalaverdier(skala.id);
    await settResultat(v, tap, verdier[verdier.length - 1]);
    await opprettElevnotat(tap, ar, { dato: "2026-09-03", tekst: "Samtale" });

    const r = await slaSammenElever(hoved, tap);
    expect(r.kollisjoner).toBe(0);
    expect(await tell("elev_fag", hoved)).toBe(2);
    expect(await tell("skaring", hoved)).toBe(2);
    expect(await tell("oktnotat", hoved)).toBe(1);
    expect(await tell("vurderingsresultat", hoved)).toBe(1);
    expect(await tell("elevnotat", hoved)).toBe(1);
    // Den tapte er borte fra lista, og eier ingenting lenger.
    const navn = (await hentElevvalg(ar)).map((e) => e.id);
    expect(navn).toContain(hoved);
    expect(navn).not.toContain(tap);
    expect(await tell("skaring", tap)).toBe(0);
    expect(await tell("elev_fag", tap)).toBe(0);
  });

  it("hovedposten vinner der begge har en rad, og hullene fylles", async () => {
    const hoved = await opprettElev("Tony", "Soprano");
    const tap = await opprettElev("Anthony", "Soprano");
    await koblePaFag(hoved, mfl);
    await koblePaFag(tap, mfl);
    const lys = await trafikklys();
    const okt = await opprettOkt(mfl, "MFL1", "2026-09-01", "08:30", 90);
    await settSkaring(hoved, okt, lys[3].id);
    await settSkaring(tap, okt, lys[1].id);
    await settSkaringsnotat(hoved, okt, "Jobbet godt");
    await settSkaringsnotat(tap, okt, "Glemte PC");
    const [skala] = await base.select<{ id: string }[]>(
      "SELECT id FROM skala WHERE bruksomrade = 'vurdering' AND navn LIKE 'Karakter%' LIMIT 1",
    );
    const v = await opprettVurdering(mfl, skala.id, "Prøve", "skriftlig", null);
    const verdier = await hentSkalaverdier(skala.id);
    const femmer = verdier[verdier.length - 2];
    // Bare duplikaten har fått karakteren.
    await settResultat(v, tap, femmer);

    const r = await slaSammenElever(hoved, tap);
    expect(r.kollisjoner).toBe(3); // faget, skåringen og notatet
    expect(await tell("elev_fag", hoved)).toBe(1);
    const s = await en<{ skalaverdi_id: string }>(
      "SELECT skalaverdi_id FROM skaring WHERE elev_id = $1 AND slettet IS NULL",
      [hoved],
    );
    expect(s.skalaverdi_id).toBe(lys[3].id);
    const n = await en<{ tekst: string }>(
      "SELECT tekst FROM oktnotat WHERE elev_id = $1 AND slettet IS NULL",
      [hoved],
    );
    expect(n.tekst).toBe("Jobbet godt\n\nGlemte PC");
    const res = await en<{ skalaverdi_id: string }>(
      "SELECT skalaverdi_id FROM vurderingsresultat WHERE elev_id = $1 AND slettet IS NULL",
      [hoved],
    );
    expect(res.skalaverdi_id).toBe(femmer.id);
  });

  it("vekker en slettet rad hos hovedposten i stedet for å kollidere", async () => {
    const hoved = await opprettElev("Meadow", "Soprano");
    const tap = await opprettElev("Meadow", "Soprano");
    // Hovedposten sto i faget før, og ble tatt ut: raden finnes, slettet.
    await koblePaFag(hoved, mfl);
    await frakobleFag(hoved, mfl);
    await koblePaFag(tap, mfl);
    await slaSammenElever(hoved, tap);
    expect(await tell("elev_fag", hoved)).toBe(1);
    const rader = await base.select<{ id: string }[]>(
      "SELECT id FROM elev_fag WHERE elev_id = $1",
      [hoved],
    );
    expect(rader).toHaveLength(1);
  });

  it("tar bildet med, lar ikke bilder ligge i slettede rader, og rydder par", async () => {
    const hoved = await opprettElev("Carmela", "Soprano");
    const tap = await opprettElev("Carmela", "Soprano");
    const venn = await opprettElev("Rosalie", "Aprile");
    await settElevbilde(tap, "data:image/jpeg;base64,AAAA", "InSchool");
    await leggTilOnske(tap, venn, "eleven");
    await leggTilOnske(venn, tap, "eleven");
    // Et ønske mellom de to som slås sammen, gir ingen mening etterpå.
    await leggTilOnske(hoved, tap, "eleven");

    await slaSammenElever(hoved, tap);
    const bilde = await en<{ bilde: string }>(
      "SELECT bilde FROM elevbilde WHERE elev_id = $1 AND slettet IS NULL",
      [hoved],
    );
    expect(bilde.bilde).toContain("AAAA");
    const onsker = await base.select<{ a: string; b: string }[]>(
      "SELECT elev_id AS a, onsker_elev_id AS b FROM elevonske WHERE slettet IS NULL",
    );
    expect(onsker.map((o) => `${o.a}>${o.b}`).sort()).toEqual(
      [`${hoved}>${venn}`, `${venn}>${hoved}`].sort(),
    );

    // Begge har bilde: hovedpostens står, og den andres tømmes.
    const tap2 = await opprettElev("Carmela", "Soprano");
    await settElevbilde(tap2, "data:image/jpeg;base64,BBBB", "InSchool");
    await slaSammenElever(hoved, tap2);
    const alle = await base.select<
      { bilde: string | null; slettet: string | null }[]
    >("SELECT bilde, slettet FROM elevbilde");
    expect(alle.filter((b) => b.slettet).every((b) => b.bilde === null)).toBe(
      true,
    );
    expect(alle.find((b) => !b.slettet)?.bilde).toContain("AAAA");
  });

  it("kan angres: begge elevene er tilbake som de var", async () => {
    const hoved = await opprettElev("Janice", "Soprano");
    const tap = await opprettElev("Janice", "Soprano");
    await koblePaFag(tap, eng);
    const lys = await trafikklys();
    const okt = await opprettOkt(eng, "ENG1", "2026-09-02", "08:30", 90);
    await settSkaring(tap, okt, lys[2].id);
    tomSkrivelogg();
    await slaSammenElever(hoved, tap);
    expect(await tell("skaring", hoved)).toBe(1);

    await angreSkriving();
    expect(await tell("skaring", hoved)).toBe(0);
    expect(await tell("skaring", tap)).toBe(1);
    expect(await tell("elev_fag", tap)).toBe(1);
    expect((await hentElevvalg(ar)).map((e) => e.id)).toContain(tap);
  });

  it("nekter når en av elevene ikke finnes", async () => {
    const hoved = await opprettElev("Tony", "Soprano");
    await expect(slaSammenElever(hoved, "finnes-ikke")).rejects.toThrow();
  });
});
