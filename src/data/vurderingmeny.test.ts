import { beforeEach, describe, expect, it, vi } from "vitest";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const { leggFagIAr } = await import("./fag");
const { opprettSkolear } = await import("./skolear");
const { opprettOkt, endreOkt } = await import("./okter");
const { opprettVurdering, endreVurdering, knyttOkt } =
  await import("./vurderinger");
const { dupliserVurdering, fristvalg } = await import("./vurderingmeny");
const { hent, settInn } = await import("../db");

const KARAKTER = "5ca1a000-0000-4000-8000-000000000004";
let ar = "";
let his = "";
let nor = "";

beforeEach(async () => {
  base.nullstill();
  ar = await opprettSkolear("2026/27", "2026-08-17", "2027-06-20");
  his = await leggFagIAr(ar, "HIS3", "Historie", null);
  nor = await leggFagIAr(ar, "NOR3", "Norsk", null);
});

describe("dupliser til et annet fag (33.6)", () => {
  it("tar med oppsettet og oppgavekortene, men ikke frist, økt eller resultater", async () => {
    const okt = await opprettOkt(his, "HIS3", "2026-10-01", "08:30", 90);
    const v = await opprettVurdering(
      his,
      KARAKTER,
      "Fagsamtale",
      "muntlig",
      null,
    );
    await endreVurdering(v, { beskrivelse: "Om revolusjonene" });
    await knyttOkt(v, okt);
    await settInn("oppgavekort", {
      vurdering_id: v,
      nr: 1,
      tittel: "Den franske",
      sporsmal: '["Hvorfor 1789?"]',
    });
    const { opprettElev } = await import("./elever");
    await settInn("vurderingsresultat", {
      vurdering_id: v,
      elev_id: await opprettElev("Tony", "Soprano"),
      levert: 1,
    });

    const ny = await dupliserVurdering(v, nor);
    const [kopi] = await hent<Record<string, unknown>>(
      "SELECT * FROM vurdering WHERE id = $1",
      [ny],
    );
    expect(kopi).toMatchObject({
      skolear_fag_id: nor,
      tittel: "Fagsamtale",
      type: "muntlig",
      skala_id: KARAKTER,
      beskrivelse: "Om revolusjonene",
      frist: null,
      utkast: 0,
    });
    const kort = await hent<{ tittel: string; sporsmal: string }>(
      "SELECT tittel, sporsmal FROM oppgavekort WHERE vurdering_id = $1",
      [ny],
    );
    expect(kort).toEqual([
      { tittel: "Den franske", sporsmal: '["Hvorfor 1789?"]' },
    ]);
    const [{ n }] = await hent<{ n: number }>(
      `SELECT (SELECT COUNT(*) FROM vurdering_okt WHERE vurdering_id = $1)
            + (SELECT COUNT(*) FROM vurderingsresultat WHERE vurdering_id = $1) AS n`,
      [ny],
    );
    expect(n).toBe(0);
  });
});

describe("forslag til ny frist", () => {
  it("fagets økter fra i dag, i rekkefølge", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-02T12:00:00"));
    for (const d of ["2026-10-07", "2026-09-30", "2026-10-02", "2026-10-05"]) {
      const id = await opprettOkt(his, "HIS3", d, "08:30", 90);
      await endreOkt(id, { tema: d.slice(8) });
    }
    await opprettOkt(nor, "NOR3", "2026-10-03", "08:30", 90);
    expect((await fristvalg(his, 2)).map((o) => o.dato)).toEqual([
      "2026-10-02",
      "2026-10-05",
    ]);
    vi.useRealTimers();
  });
});

describe("Kopier til Teams fra raden (33.6)", () => {
  it("én rad per elev i faget, med karakter og kommentar", async () => {
    const { opprettElev, koblePaFag } = await import("./elever");
    const { settCelle } = await import("./egenkolonne");
    const { karakterraderFor } = await import("./vurderingmeny");
    const tony = await opprettElev("Tony", "Soprano");
    const ada = await opprettElev("Ada", "Ås");
    await koblePaFag(tony, his);
    await koblePaFag(ada, his);
    const v = await opprettVurdering(his, KARAKTER, "Prøve", "skriftlig", null);
    await settCelle(v, tony, { kode: "5", kommentar: "Godt\nforklart" });
    expect(await karakterraderFor(v)).toEqual([
      { navn: "Ada Ås", oppgave: "", karakter: "", notat: "" },
      {
        navn: "Tony Soprano",
        oppgave: "",
        karakter: "5",
        notat: "Godt forklart",
      },
    ]);
  });
});
