import { describe, expect, it } from "vitest";
import {
  erHoldt,
  rundeoversikt,
  rundetall,
  treffer,
  type Mentornotater,
  type Mentorsamtale,
} from "./mentornotater";

const samtale = (
  f: Partial<Mentorsamtale> & Pick<Mentorsamtale, "samtaleId" | "elevId">,
): Mentorsamtale => ({
  rundeId: "host",
  dato: "2026-11-10",
  klokkeslett: "08:30",
  varighetMin: 20,
  motte: true,
  medForesatt: false,
  notat: null,
  notatId: null,
  folgesOpp: false,
  ...f,
});

const data: Mentornotater = {
  samtaler: [
    samtale({
      samtaleId: "a1",
      elevId: "a",
      rundeId: "opp",
      dato: "2026-08-26",
    }),
    samtale({
      samtaleId: "a2",
      elevId: "a",
      notat: "Trives godt, men MFL2 går fort.",
      folgesOpp: true,
    }),
    samtale({ samtaleId: "b2", elevId: "b", motte: false }),
    samtale({ samtaleId: "c2", elevId: "c", dato: "2026-12-04" }),
  ],
  mal: [
    {
      id: "m1",
      elevId: "a",
      samtaleId: "a1",
      tekst: "Leseplan",
      nadd: "2026-10-01",
      dato: "2026-08-26",
    },
    {
      id: "m2",
      elevId: "a",
      samtaleId: "a2",
      tekst: "Lesesal tirsdager",
      nadd: null,
      dato: "2026-11-10",
    },
  ],
};
const naa = "2026-11-30 13:20";

describe("rundeoversikt", () => {
  const rader = rundeoversikt("host", ["a", "b", "c", "d"], data, naa);

  it("gir hver elev en status i runden", () => {
    expect(rader.map((r) => r.status)).toEqual([
      "holdt",
      "motteIkke",
      "planlagt",
      "ikke",
    ]);
  });

  it("mål til neste gang er de som ble satt i samtalen", () => {
    expect(rader[0].tilNeste.map((m) => m.tekst)).toEqual([
      "Lesesal tirsdager",
    ]);
  });

  it("mål fra forrige samtale kommer fra runden før, med nådd", () => {
    expect(rader[0].fraForrige).toMatchObject([
      { tekst: "Leseplan", nadd: "2026-10-01" },
    ]);
  });

  it("teller holdt, møtte ikke, igjen, mål og følges opp", () => {
    expect(rundetall(rader)).toEqual({
      holdt: 1,
      motteIkke: 1,
      igjen: 2,
      malSatt: 1,
      folgesOpp: 1,
    });
  });
});

describe("erHoldt", () => {
  it("er holdt først når tida er ute", () => {
    const s = samtale({
      samtaleId: "x",
      elevId: "x",
      dato: "2026-11-30",
      klokkeslett: "13:00",
    });
    expect(erHoldt(s, "2026-11-30 13:19")).toBe(false);
    expect(erHoldt(s, "2026-11-30 13:20")).toBe(true);
  });

  it("en som ikke møtte, er aldri holdt", () => {
    expect(
      erHoldt(samtale({ samtaleId: "x", elevId: "x", motte: false }), naa),
    ).toBe(false);
  });
});

describe("treffer", () => {
  const [a] = rundeoversikt("host", ["a"], data, naa);
  it("søker i navn, notat og mål, uansett store bokstaver", () => {
    expect(treffer(a, "Amalie Berg", "mfl2")).toBe(true);
    expect(treffer(a, "Amalie Berg", "LESESAL")).toBe(true);
    expect(treffer(a, "Amalie Berg", "amalie")).toBe(true);
    expect(treffer(a, "Amalie Berg", "fotball")).toBe(false);
  });
});
