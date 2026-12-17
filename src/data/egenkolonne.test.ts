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
const { lagKolonne, hentKolonnehendelser, settCelle } =
  await import("./egenkolonne");
const { hentVurderingsvalg, opprettVurdering } = await import("./vurderinger");
const { opprettElev } = await import("./elever");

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

  it("står ikke blant vurderingene en økt kan knyttes til", async () => {
    await lagKolonne({
      skolearFagId: fag,
      tittel: "Midttermin",
      dato: "2026-12-01",
      innforing: "karakter",
      skalaId: KARAKTER,
      vekt: 1,
      visIKalender: false,
    });
    await opprettVurdering(fag, KARAKTER, "Essay", "skriftlig", null);
    expect((await hentVurderingsvalg(fag)).map((v) => v.tittel)).toEqual([
      "Essay",
    ]);
  });

  it("en karakter som ikke finnes på skalaen, lagres ikke", async () => {
    const kol = await lagKolonne({
      skolearFagId: fag,
      tittel: "Midttermin",
      dato: null,
      innforing: "karakter",
      skalaId: KARAKTER,
      vekt: 1,
      visIKalender: false,
    });
    const elev = await opprettElev("Tony", "Soprano");
    expect(await settCelle(kol, elev, { kode: "5" })).toBe(true);
    expect(await settCelle(kol, elev, { kode: "9" })).toBe(false);
    const [r] = await base.select<{ kode: string }[]>(
      `SELECT sv.kode FROM vurderingsresultat r
         JOIN skalaverdi sv ON sv.id = r.skalaverdi_id
        WHERE r.vurdering_id = $1 AND r.elev_id = $2`,
      [kol, elev],
    );
    expect(r.kode).toBe("5");
  });

  it("går aldri ut: kalenderstrømmen og CalDAV leser ikke vurderinger", () => {
    for (const fil of ["caldav.ts", "ical.ts"]) {
      const kode = readFileSync(join(import.meta.dirname, fil), "utf8");
      expect(kode).not.toMatch(/FROM vurdering|egenkolonne|hentVurdering/);
    }
  });
});
