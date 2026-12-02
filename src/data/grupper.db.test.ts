import { beforeEach, describe, expect, it, vi } from "vitest";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const g = await import("./grupper");
const { opprettSkolear } = await import("./skolear");
const { leggFagIAr, hentFagIAr } = await import("./fag");
const { opprettOkt, endreOkt, hentOkter } = await import("./okter");
const { opprettPeriode } = await import("./perioder");
const { opprettElev, koblePaFag, finnEllerOpprettKlasse } =
  await import("./elever");
const { hent } = await import("../db");

describe("flere grupper i samme fag (SPEC §3.2.1)", () => {
  let ar = "";
  let mfl = "";
  beforeEach(async () => {
    base.nullstill();
    ar = await opprettSkolear("2026/27", "2026-08-17", "2027-06-20");
    mfl = await leggFagIAr(ar, "MFL2", "Markedsføring og ledelse 2", null);
  });

  it("et fag med én gruppe heter som før; med to vises gruppa", async () => {
    expect((await hentFagIAr(ar))[0].kode).toBe("MFL2");
    const ny = await g.leggTilGruppe(mfl);
    const fag = await hentFagIAr(ar);
    expect(fag.map((f) => f.kode)).toEqual(["MFL2 Gruppe 1", "MFL2 Gruppe 2"]);
    expect(fag.map((f) => f.kortkode)).toEqual(["MFL2 G1", "MFL2 G2"]);
    expect(fag.find((f) => f.id === ny)?.grunnkode).toBe("MFL2");
  });

  it("et fag i en klasse viser alltid klassen", async () => {
    const k = await finnEllerOpprettKlasse(ar, "1STA");
    const eng = await leggFagIAr(ar, "ENG", "Engelsk", null);
    await g.endreGruppe(eng, { gruppe: "1STA", klasse_id: k });
    expect((await hentFagIAr(ar)).find((f) => f.id === eng)?.kode).toBe(
      "ENG 1STA",
    );
  });

  it("ingen kjeder i felles årsplan", async () => {
    const g2 = await g.leggTilGruppe(mfl);
    const g3 = await g.leggTilGruppe(mfl);
    await g.settFellesPlan(g2, mfl);
    await expect(g.settFellesPlan(g3, g2)).rejects.toThrow();
    await expect(g.settFellesPlan(mfl, g3)).rejects.toThrow();
    await g.settFellesPlan(g2, null);
    await g.settFellesPlan(g3, g2);
  });

  it("kopierer planen plass for plass, men aldri det som er skåret", async () => {
    const g2 = await g.leggTilGruppe(mfl);
    const p = await opprettPeriode(mfl, "Markedsanalyse", null, null, 1);
    const a1 = await opprettOkt(mfl, "MFL2", "2026-09-01", "08:30", 90);
    const a2 = await opprettOkt(mfl, "MFL2", "2026-09-03", "08:30", 90);
    const a3 = await opprettOkt(mfl, "MFL2", "2026-09-08", "08:30", 90);
    await endreOkt(a1, { tema: "Oppstart", agenda: "Bli kjent" });
    await endreOkt(a2, { tema: "Analyse", lekse: "Les kap. 1" });
    await endreOkt(a3, { tema: "Prøve" });
    await base.execute("UPDATE okt SET periode_id = $1 WHERE id IN ($2, $3)", [
      p,
      a1,
      a2,
    ]);
    const b1 = await opprettOkt(g2, "MFL2", "2026-09-02", "10:15", 90);
    const b2 = await opprettOkt(g2, "MFL2", "2026-09-04", "10:15", 90);

    const r = await g.kopierPlan(mfl, g2);
    expect(r).toMatchObject({ perioder: 1, okter: 2, igjen: 1 });
    const b = (await hentOkter(ar)).filter((o) => o.skolearFagId === g2);
    expect(b.map((o) => [o.id, o.tema, o.dato])).toEqual([
      [b1, "Oppstart", "2026-09-02"],
      [b2, "Analyse", "2026-09-04"],
    ]);
    expect(b[1].lekse).toBe("Les kap. 1");
    const [per] = await hent<{ navn: string; sf: string }>(
      "SELECT navn, skolear_fag_id AS sf FROM periode WHERE id = (SELECT periode_id FROM okt WHERE id = $1)",
      [b1],
    );
    expect(per).toEqual({ navn: "Markedsanalyse", sf: g2 });
  });

  it("finner gruppa eleven alt står i", async () => {
    const g2 = await g.leggTilGruppe(mfl);
    const tony = await opprettElev("Tony", "Soprano");
    await koblePaFag(tony, mfl);
    expect(await g.annenGruppe(tony, g2)).toMatchObject({
      id: mfl,
      navn: "MFL2 Gruppe 1",
    });
    expect(await g.annenGruppe(tony, mfl)).toBeNull();
  });
});
