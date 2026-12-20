import { describe, expect, it } from "vitest";
import {
  ALLE_FAGFARGER,
  FAGFARGER,
  FAGFARGER_TIL_NYE,
  ledigFagfarge,
  lignerTrafikklys,
  skalategn,
} from "./farger";

describe("skalategn", () => {
  it("gir sirkler til enkeltskåringer", () => {
    expect(skalategn("gronn", "sirkel")).toBe("🟢");
    expect(skalategn("gul", "sirkel")).toBe("🟡");
    expect(skalategn("rod", "sirkel")).toBe("🔴");
  });

  it("gir kvadrater til den sammenhengende stripa", () => {
    expect(skalategn("gronn", "kvadrat")).toBe("🟩");
    expect(skalategn("gul", "kvadrat")).toBe("🟨");
    expect(skalategn("rod", "kvadrat")).toBe("🟥");
  });

  it("gir eget tegn til verdier uten farge, altså «ikke i økta»", () => {
    expect(skalategn(null, "sirkel")).toBe("⚪");
    expect(skalategn(null, "kvadrat")).toBe("⬜");
    // Tom streng er samme sak — basen kan ha begge deler.
    expect(skalategn("", "sirkel")).toBe("⚪");
  });

  it("gir null for farger uten tegn, så kallstedet skriver ordet", () => {
    // Unicode har ingen grønngul sirkel, og to emoji ved siden av hverandre
    // ville lest som to skåringer.
    expect(skalategn("gronngul", "sirkel")).toBeNull();
    expect(skalategn("lilla", "kvadrat")).toBeNull();
  });

  it("holder de to settene adskilt", () => {
    for (const farge of ["gronn", "gul", "rod", null]) {
      expect(skalategn(farge, "sirkel")).not.toBe(skalategn(farge, "kvadrat"));
    }
  });
});

describe("fagfargene (17.3)", () => {
  it("er 36 ulike, i seks familier à seks", () => {
    expect(Object.keys(FAGFARGER)).toEqual([
      "Jord",
      "Bær",
      "Skog",
      "Hav",
      "Skumring",
      "Klar",
    ]);
    for (const f of Object.values(FAGFARGER)) expect(f).toHaveLength(6);
    expect(new Set(ALLE_FAGFARGER).size).toBe(36);
  });

  it("ingen ligner trafikklyset, og en egen farge som gjør det, fanges", () => {
    for (const f of ALLE_FAGFARGER) expect(lignerTrafikklys(f), f).toBeNull();
    expect(lignerTrafikklys("#2f8a43")).toBe("#2f8a43");
    expect(lignerTrafikklys("#c23b2d")).toBe("#c0392b");
    expect(lignerTrafikklys("#bb8c14")).toBe("#b98a12");
    // De gamle trafikklysfargene fra før 38.1 fanges fortsatt.
    expect(lignerTrafikklys("#3f9d49")).toBe("#3f9d49");
    expect(lignerTrafikklys("#1f8ae0")).toBeNull();
  });

  it("et nytt fag får den første ledige", () => {
    expect(ledigFagfarge([])).toBe("#2e6a8e");
    expect(ledigFagfarge(["#2e6a8e", null])).toBe("#9a5a2c");
  });

  it("de første fagene får hver sin fargefamilie, og alle 36 brukes", () => {
    const familie = (hex: string) =>
      Object.entries(FAGFARGER).find(([, f]) => f.includes(hex))?.[0];
    expect(new Set(FAGFARGER_TIL_NYE.slice(0, 5).map(familie)).size).toBe(5);
    expect([...FAGFARGER_TIL_NYE].sort()).toEqual([...ALLE_FAGFARGER].sort());
  });
});
