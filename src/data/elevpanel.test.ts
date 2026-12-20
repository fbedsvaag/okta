import { describe, expect, it } from "vitest";
import type { HeatmapRute } from "./elevportal";
import {
  fravaerstekst,
  innsatsPerManed,
  merkeFor,
  sist,
  telling,
} from "./elevpanel";

const rute = (
  dato: string,
  farge: HeatmapRute["verdiFarge"],
  f: Partial<HeatmapRute> = {},
): HeatmapRute => ({
  oktId: dato,
  dato,
  tema: null,
  verdiKode: farge,
  verdiFarge: farge,
  tellerIkke: 0,
  notat: null,
  avholdt: 1,
  ...f,
});

const ruter = [
  rute("2026-08-20", "gronn"),
  rute("2026-08-27", "rod"),
  rute("2026-09-03", "gul"),
  rute("2026-09-10", null, { tellerIkke: 1, verdiKode: "IV" }),
  rute("2026-09-17", null),
  rute("2026-12-01", null, { avholdt: 0 }),
];

describe("innsatsPerManed (40.5)", () => {
  const m = innsatsPerManed(ruter, "2026-11-30");

  it("bare månedene med holdte økter, ikke de som kommer", () => {
    expect(m.map((x) => x.navn)).toEqual(["aug", "sep"]);
  });

  it("de vanlige merkene, med ikke i økta og ikke sett", () => {
    expect(m[1].merker).toEqual(["y", "o", "t"]);
  });

  it("tellingen nevner bare det som finnes", () => {
    expect(telling(m)).toBe("1 grønn, 1 gul, 1 rød, 1 ikke i økta");
  });
});

describe("merkeFor", () => {
  it("en økt som ikke er holdt, har ikke noe merke", () => {
    expect(merkeFor(rute("2026-12-01", null, { avholdt: 0 }))).toBeNull();
  });
});

describe("sist (40.3)", () => {
  it("er den forrige holdte økta før denne", () => {
    expect(sist(ruter, "2026-09-03")).toBe("rød");
    expect(sist(ruter, "2026-11-30")).toBe("ikke sett");
    expect(sist(ruter, "2026-08-20")).toBeNull();
  });
});

describe("fravaerstekst (40.9)", () => {
  it("én verdi, og rød fra 10 %", () => {
    expect(fravaerstekst(0, 21, 0)).toEqual({
      tekst: "0 av 21 økter, 0 %",
      grensen: false,
    });
    expect(fravaerstekst(2, 21, 0.1)).toEqual({
      tekst: "2 av 21 økter, 10 %, på grensen",
      grensen: true,
    });
    expect(fravaerstekst(15, 48, 0.134).tekst).toBe(
      "15 av 48 økter, 13 %, over grensen",
    );
  });
});
