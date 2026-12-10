import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const { leggFagIAr } = await import("./fag");
const { opprettSkolear } = await import("./skolear");
const { lagKolonne, hentKolonnehendelser } = await import("./egenkolonne");

const KARAKTER = "5ca1a000-0000-4000-8000-000000000004";

describe("egne kolonner i kalenderen (43.2)", () => {
  let ar = "";
  let fag = "";
  beforeEach(async () => {
    base.nullstill();
    ar = await opprettSkolear("2026/27", "2026-08-17", "2027-06-20");
    fag = await leggFagIAr(ar, "HIS3", "Historie", null);
  });

  it("bare kolonnene med «Vis i kalenderen» og en dato", async () => {
    const ny = (tittel: string, dato: string | null, vis: boolean) =>
      lagKolonne({
        skolearFagId: fag,
        tittel,
        dato,
        innforing: "karakter",
        skalaId: KARAKTER,
        vekt: 1,
        visIKalender: vis,
      });
    await ny("Midttermin", "2026-12-01", true);
    await ny("Skjult", "2026-12-02", false);
    await ny("Uten dato", null, true);
    expect(
      (await hentKolonnehendelser(ar)).map((h) => [h.tittel, h.fagKode]),
    ).toEqual([["Midttermin", "HIS3"]]);
  });

  it("går aldri ut: kalenderstrømmen og CalDAV leser ikke vurderinger", () => {
    for (const fil of ["caldav.ts", "ical.ts"]) {
      const kode = readFileSync(join(import.meta.dirname, fil), "utf8");
      expect(kode).not.toMatch(/FROM vurdering|egenkolonne|hentVurdering/);
    }
  });
});
