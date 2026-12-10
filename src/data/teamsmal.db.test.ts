import { describe, expect, it, vi } from "vitest";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const { leggFagIAr } = await import("./fag");
const { opprettSkolear } = await import("./skolear");
const { opprettOkt, endreOkt } = await import("./okter");
const { nesteOkt } = await import("./teamsmal");

describe("neste økt til kopimalen (43.6)", () => {
  it("samme fag, etter denne: senere samme dag, ellers neste dato", async () => {
    const ar = await opprettSkolear("2026/27", "2026-08-17", "2027-06-20");
    const his = await leggFagIAr(ar, "HIS3", "Historie", null);
    const nor = await leggFagIAr(ar, "NOR3", "Norsk", null);
    const ny = async (fag: string, dato: string, kl: string, tema: string) => {
      const id = await opprettOkt(fag, "X", dato, kl, 45);
      await endreOkt(id, { tema });
      return id;
    };
    const forste = await ny(his, "2026-11-30", "08:30", "A");
    await ny(his, "2026-11-30", "12:30", "B");
    await ny(his, "2026-12-02", "08:30", "C");
    await ny(nor, "2026-11-30", "10:00", "Norsk");
    const okt = (id: string, dato: string, klokkeslett: string) => ({
      id,
      skolearFagId: his,
      dato,
      klokkeslett,
    });
    expect(await nesteOkt(okt(forste, "2026-11-30", "08:30"))).toEqual({
      dato: "2026-11-30",
      tema: "B",
    });
    expect(await nesteOkt(okt("x", "2026-11-30", "12:30"))).toEqual({
      dato: "2026-12-02",
      tema: "C",
    });
    expect(await nesteOkt(okt("x", "2026-12-02", "08:30"))).toBeNull();
  });
});
