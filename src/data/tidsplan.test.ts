import { describe, expect, it } from "vitest";
import {
  dagrekkefolge,
  eleveneI,
  flytt,
  flyttMedlem,
  iGrupper,
  leggUtTidsplan,
  leggUtMedSlutt,
  oppsummering,
  rekkefolgeIDagene,
  type Tidsplandag,
} from "./tidsplan";

const dag = (id: string, dato: string): Tidsplandag =>
  ({
    id,
    dato,
    fra: "08:30",
    til: null,
    oktId: null,
    lunsjFra: null,
    lunsjMin: null,
  }) as unknown as Tidsplandag;

/** Det lagringen skriver, lest tilbake slik lesTidsplan gjør. */
function rundtur(rekke: string[], dager: Tidsplandag[]): string[] {
  const perDag = leggUtTidsplan(rekke, dager, 20, 5).map((d) =>
    d.rader.map((r) => ({ elevId: r.elevId, klokkeslett: r.fra })),
  );
  return rekkefolgeIDagene(perDag).map(({ x }) => x.elevId);
}

describe("rekkefølgen i tidsplanen", () => {
  const elever = ["a", "b", "c", "d", "e", "f", "g", "h"];

  it("står når to dager har samme dato", () => {
    const dager = [dag("1", "2026-10-28"), dag("2", "2026-10-28")];
    expect(rundtur(elever, dager)).toEqual(elever);
  });

  it("står når en dag mangler dato", () => {
    const dager = [dag("1", "2026-10-28"), dag("2", "")];
    expect(rundtur(elever, dager)).toEqual(elever);
  });

  it("flytter bare eleven som dras", () => {
    const dager = [dag("1", ""), dag("2", "")];
    const ny = flytt(elever, 1, 3);
    expect(ny).toEqual(["a", "c", "d", "b", "e", "f", "g", "h"]);
    expect(rundtur(ny, dager)).toEqual(ny);
  });

  it("har dagene i fast rekkefølge også ved lik dato", () => {
    const x = { dato: "2026-10-28", fra: "08:30", id: "b" };
    const y = { dato: "2026-10-28", fra: "08:30", id: "a" };
    const uten = { dato: "", fra: "08:30", id: "0" };
    expect([x, uten, y].sort(dagrekkefolge).map((d) => d.id)).toEqual([
      "a",
      "b",
      "0",
    ]);
  });
});

describe("gruppesamtaler (34.2)", () => {
  const elever = ["a", "b", "c", "d", "e", "f", "g"];

  it("deler i grupper i rekkefølgen som står, og ingen blir alene", () => {
    const g = iGrupper(elever, 3);
    expect(g).toEqual(["g:a+b+c", "g:d+e+f+g"]);
    expect(eleveneI(g)).toEqual(elever);
    // Ny størrelse deler de samme elevene på nytt; 1 løser opp.
    expect(iGrupper(g, 2)).toEqual(["g:a+b", "g:c+d", "g:e+f+g"]);
    expect(iGrupper(g, 1)).toEqual(elever);
  });

  it("en gruppe er én plass i tidsplanen", () => {
    const ut = leggUtTidsplan(
      iGrupper(elever, 3),
      [dag("1", "2026-10-28")],
      20,
      5,
    );
    expect(ut[0].rader.map((r) => [r.elevId, r.fra])).toEqual([
      ["g:a+b+c", "08:30"],
      ["g:d+e+f+g", "08:55"],
    ]);
    expect(oppsummering(ut)).toBe("2 grupper · 7 elever · ferdig 09:15");
  });

  it("flytter én elev til en annen gruppe, og tomme grupper forsvinner", () => {
    const g = ["g:a+b", "g:c+d", "e"];
    expect(flyttMedlem(g, "a", "g:c+d")).toEqual(["b", "g:c+d+a", "e"]);
    expect(flyttMedlem(g, "e", "g:a+b")).toEqual(["g:a+b+e", "g:c+d"]);
    // To enkeltelever blir et par.
    expect(flyttMedlem(["a", "b"], "a", "b")).toEqual(["g:b+a"]);
  });

  it("tar en elev ut til en egen plass rett etter gruppa", () => {
    expect(flyttMedlem(["g:a+b+c", "d"], "b", null)).toEqual([
      "g:a+c",
      "b",
      "d",
    ]);
    // En som alt står alene, blir stående.
    expect(flyttMedlem(["a", "b"], "a", null)).toEqual(["a", "b"]);
  });
});

describe("leggUtMedSlutt (41.6)", () => {
  const dag = (id: string, fra: string, til?: string) => ({
    id,
    dato: "2026-10-28",
    fra,
    til,
    lunsjFra: null,
    lunsjMin: null,
  });
  const elever = Array.from({ length: 16 }, (_, i) => `e${i + 1}`);

  it("fyller dagen til slutttida, og resten venter på en dag", () => {
    const r = leggUtMedSlutt(elever, [dag("d1", "08:30", "11:45")], 20, 5);
    expect(r.dager[0].rader).toHaveLength(8);
    expect(r.dager[0].rader[7]).toMatchObject({ fra: "11:25", til: "11:45" });
    expect(r.utenTid).toEqual(elever.slice(8));
  });

  it("en dag uten slutttid tar resten", () => {
    const r = leggUtMedSlutt(
      elever,
      [dag("d1", "08:30", "11:45"), dag("d2", "08:30", "08:30")],
      20,
      5,
    );
    expect(r.dager.map((d) => d.rader.length)).toEqual([8, 8]);
    expect(r.utenTid).toEqual([]);
  });
});
