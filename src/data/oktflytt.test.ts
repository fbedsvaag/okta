import { beforeEach, describe, expect, it, vi } from "vitest";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const { leggFagIAr } = await import("./fag");
const { opprettSkolear } = await import("./skolear");
const { opprettOkt, endreOkt, hentOkter, settSkaring } =
  await import("./okter");
const { settOktmal, opprettPeriode, fargelegg } = await import("./perioder");
const { opprettVurdering, knyttOkt } = await import("./vurderinger");
const { avlyskjede, avlyskart, snu, avlysOkt, kopierInnhold, tommeOkter } =
  await import("./oktflytt");
const { hent } = await import("../db");

const KARAKTER = "5ca1a000-0000-4000-8000-000000000004";
let ar = "";
let fag = "";

beforeEach(async () => {
  base.nullstill();
  ar = await opprettSkolear("2026/27", "2026-08-17", "2027-06-20");
  fag = await leggFagIAr(ar, "HIS3", "Historie", null);
});

async function rekke() {
  return (await hentOkter(ar))
    .filter((o) => o.skolearFagId === fag)
    .sort((a, b) => a.dato.localeCompare(b.dato));
}

/** Økter 1.–5.9 med temaene, `null` = tom økt. */
async function okter(temaer: (string | null)[]): Promise<string[]> {
  const ider: string[] = [];
  for (const [i, t] of temaer.entries()) {
    const id = await opprettOkt(fag, "HIS3", `2026-09-0${i + 1}`, "08:30", 90);
    if (t) await endreOkt(id, { tema: t });
    ider.push(id);
  }
  return ider;
}

async function skar(okt: string) {
  const { opprettElev, koblePaFag } = await import("./elever");
  const elev = await opprettElev("Tony", "Soprano");
  await koblePaFag(elev, fag);
  await settSkaring(elev, okt, "5ca1ade1-0001-4000-8000-000000000004");
}

describe("kjeden når en økt avlyses (33.5)", () => {
  const o = (id: string, skaret = 0) => ({ id, dato: "", skaret });

  it("går til og med den første tomme økta etter", () => {
    const r = [o("a"), o("b"), o("c"), o("d")];
    expect(avlyskjede(r, 0, new Set(["c", "d"]))).toEqual([0, 1, 2]);
  });

  it("hopper over skårede økter", () => {
    const r = [o("a"), o("b", 3), o("c"), o("d")];
    expect(avlyskjede(r, 0, new Set(["d"]))).toEqual([0, 2, 3]);
  });

  it("gir null når økta er skåret eller tom, eller ingen er tom etter", () => {
    const r = [o("a"), o("b")];
    expect(avlyskjede([o("a", 1), o("b")], 0, new Set(["b"]))).toBeNull();
    expect(avlyskjede(r, 0, new Set(["a", "b"]))).toBeNull();
    expect(avlyskjede(r, 0, new Set())).toBeNull();
  });

  it("kartet rykker alt én plass fram, og snudd tilbake", () => {
    const kart = avlyskart([0, 2, 3]);
    expect([...kart].sort()).toEqual([
      [0, 3],
      [2, 0],
      [3, 2],
    ]);
    expect([...snu(kart)].sort()).toEqual([
      [0, 2],
      [2, 3],
      [3, 0],
    ]);
  });
});

describe("tomme økter", () => {
  it("planen teller ikke, men tema, mål og vurdering gjør", async () => {
    const [a, b, c, d] = await okter([null, "B", null, null]);
    await endreOkt(a, { plan: "- [ ] Del 1 · 45 min\n- Pause · 10 min" });
    await settOktmal(c, "KM1", true);
    const v = await opprettVurdering(fag, KARAKTER, "Prøve", "skriftlig", null);
    await knyttOkt(v, d);
    expect(await tommeOkter([a, b, c, d])).toEqual(new Set([a]));
  });
});

describe("avlys økta (33.5)", () => {
  it("datoen står, innholdet rykker fram til første tomme, og angre tar det tilbake", async () => {
    const ider = await okter(["A", "B", null, "D"]);
    const svar = await avlysOkt(await rekke(), 0);
    expect(svar.ok).toBe(true);
    if (!svar.ok) return;
    expect(svar.til).toBe(ider[2]);
    const etter = await rekke();
    expect(etter.map((o) => o.tema)).toEqual([null, "A", "B", "D"]);
    expect(etter.map((o) => o.dato)).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-09-03",
      "2026-09-04",
    ]);

    await svar.angre();
    expect((await rekke()).map((o) => o.tema)).toEqual(["A", "B", null, "D"]);
  });

  it("skårede økter ligger fast og hoppes over", async () => {
    const [, b] = await okter(["A", "B", "C", null]);
    await skar(b);
    const svar = await avlysOkt(await rekke(), 0);
    expect(svar.ok).toBe(true);
    expect((await rekke()).map((o) => o.tema)).toEqual([null, "B", "A", "C"]);
  });

  it("perioden står, men vurderingen følger temaet, med fristen", async () => {
    const [a, b, c] = await okter(["A", "B", null]);
    const p = await opprettPeriode(fag, "Revolusjoner", null, null, 1);
    await fargelegg([a], p);
    const v = await opprettVurdering(fag, KARAKTER, "Prøve", "skriftlig", null);
    await knyttOkt(v, a); // frist blir 1.9

    await avlysOkt(await rekke(), 0);
    const etter = await rekke();
    expect(etter.map((o) => o.periodeId)).toEqual([p, null, null]);
    const kobling = await hent<{ okt: string; frist: string }>(
      `SELECT vo.okt_id AS okt, vu.frist FROM vurdering_okt vo
         JOIN vurdering vu ON vu.id = vo.vurdering_id
        WHERE vo.slettet IS NULL`,
    );
    expect(kobling).toEqual([{ okt: b, frist: "2026-09-02" }]);
    expect(c).toBeTruthy();
  });

  it("sier hvorfor når det ikke går", async () => {
    const [a] = await okter(["A", "B"]);
    expect(await avlysOkt(await rekke(), 0)).toEqual({
      ok: false,
      grunn: "fullt",
    });
    await skar(a);
    expect(await avlysOkt(await rekke(), 0)).toEqual({
      ok: false,
      grunn: "skaret",
    });
    expect(await avlysOkt(await rekke(), 1)).toEqual({
      ok: false,
      grunn: "fullt",
    });
  });
});

describe("dupliser innholdet (33.5)", () => {
  it("kopierer tema, plan og mål, ikke perioden, og angre tømmer igjen", async () => {
    const [a, , c] = await okter(["A", "B", null]);
    await endreOkt(a, { agenda: "Les kap. 4", plan: "- [ ] Film · 15 min" });
    await settOktmal(a, "KM2", true);
    const p = await opprettPeriode(fag, "Revolusjoner", null, null, 1);
    await fargelegg([a], p);

    const angre = await kopierInnhold(a, c);
    const etter = (await rekke())[2];
    expect([etter.tema, etter.agenda, etter.plan, etter.periodeId]).toEqual([
      "A",
      "Les kap. 4",
      "- [ ] Film · 15 min",
      null,
    ]);
    const mal = async () =>
      (
        await hent<{ kode: string }>(
          "SELECT kode FROM okt_kompetansemal WHERE okt_id = $1 AND slettet IS NULL",
          [c],
        )
      ).map((r) => r.kode);
    expect(await mal()).toEqual(["KM2"]);

    await angre();
    const tilbake = (await rekke())[2];
    expect([tilbake.tema, tilbake.agenda, tilbake.plan]).toEqual([
      null,
      null,
      null,
    ]);
    expect(await mal()).toEqual([]);
  });
});
