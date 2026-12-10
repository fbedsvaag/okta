import { describe, expect, it, vi } from "vitest";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const { leggFagIAr } = await import("./fag");
const { opprettSkolear } = await import("./skolear");
const { opprettOkt, settSkaring } = await import("./okter");
const { opprettElev, koblePaFag } = await import("./elever");
const { settInn } = await import("../db");
const d = await import("./delinnsats");

const rad = (
  dato: string,
  farge: import("./delinnsats").Innsatsfarge,
  periodeId: string | null = null,
) => ({ dato, uke: 0, farge, periodeId });

describe("del innsatsen med eleven (43.4)", () => {
  it("bare den ene elevens skårede økter i faget, aldri notater", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T12:00:00"));
    const ar = await opprettSkolear("2026/27", "2026-08-17", "2027-06-20");
    const his = await leggFagIAr(ar, "HIS3", "Historie", null);
    const nor = await leggFagIAr(ar, "NOR3", "Norsk", null);
    const tony = await opprettElev("Tony", "Soprano");
    const meadow = await opprettElev("Meadow", "Soprano");
    for (const e of [tony, meadow]) {
      await koblePaFag(e, his);
      await koblePaFag(e, nor);
    }
    const verdi = async (f: string | null) =>
      (
        await base.select<{ id: string }[]>(
          f
            ? "SELECT id FROM skalaverdi WHERE farge = $1 LIMIT 1"
            : "SELECT id FROM skalaverdi WHERE teller_ikke = 1 LIMIT 1",
          f ? [f] : [],
        )
      )[0].id;
    const o1 = await opprettOkt(his, "HIS3", "2026-11-23", "08:30", 90);
    const o2 = await opprettOkt(his, "HIS3", "2026-11-25", "08:30", 90);
    const o3 = await opprettOkt(his, "HIS3", "2026-11-27", "08:30", 90);
    const fram = await opprettOkt(his, "HIS3", "2026-12-04", "08:30", 90);
    const norsk = await opprettOkt(nor, "NOR3", "2026-11-24", "08:30", 90);
    await settSkaring(tony, o1, await verdi("gronn"));
    await settSkaring(tony, o2, await verdi(null));
    // o3 er ikke skåret for Tony, og står ikke med.
    await settSkaring(meadow, o3, await verdi("rod"));
    await settSkaring(tony, norsk, await verdi("rod"));
    await settSkaring(tony, fram, await verdi("gul"));
    await settInn("oktnotat", { elev_id: tony, okt_id: o1, tekst: "Hemmelig" });

    const rader = await d.hentDelinnsats(tony, his);
    expect(rader.map((r) => [r.dato, r.farge])).toEqual([
      ["2026-11-23", "gronn"],
      ["2026-11-25", "ikke"],
    ]);
    const tekst = d.somTekst({
      hilsen: "Hei Tony!",
      rader,
      avslutning: "",
      medDato: true,
    });
    expect(tekst).not.toMatch(/Hemmelig|Meadow/);
    vi.useRealTimers();
  });

  it("periodene: fire uker, perioden den siste økta står i, hele året", () => {
    const r = [
      rad("2026-09-01", "gronn", "p1"),
      rad("2026-11-10", "gul", "p2"),
      rad("2026-11-25", "rod", "p2"),
    ];
    expect(d.iPerioden(r, "fire", "2026-11-30").map((x) => x.dato)).toEqual([
      "2026-11-10",
      "2026-11-25",
    ]);
    expect(d.iPerioden(r, "periode", "2026-11-30")).toHaveLength(2);
    expect(d.iPerioden(r, "aar", "2026-11-30")).toHaveLength(3);
  });

  it("oppsummering med entall og flertall", () => {
    expect(
      d.oppsummering([
        rad("a", "gronn"),
        rad("b", "gronn"),
        rad("c", "rod"),
        rad("d", "ikke"),
      ]),
    ).toBe("Til sammen 4 økter: 2 grønne, 0 gule, 1 rød og 1 ikke i økta.");
  });

  it("tabell som HTML og ren tekst, og tekst per uke", () => {
    const rader = [
      { dato: "2026-11-23", uke: 48, farge: "gronn" as const, periodeId: null },
      { dato: "2026-11-25", uke: 48, farge: "gul" as const, periodeId: null },
    ];
    const del = {
      hilsen: "Hei <Tony>!",
      rader,
      avslutning: "Stå på",
      medDato: true,
    };
    const html = d.somTabellHtml(del);
    expect(html).toContain("<th");
    expect(html).toContain("🟩 Grønn");
    expect(html).toContain("Hei &lt;Tony&gt;!");
    expect(d.somTabelltekst(del)).toContain("48\t23.11\t🟩 Grønn");
    expect(d.somTekst(del)).toContain("Uke 48: 🟩 23.11  🟨 25.11");
    expect(d.somTekst({ ...del, medDato: false })).toContain("Uke 48: 🟩  🟨");
    expect(d.somTekst(del).endsWith("Stå på")).toBe(true);
  });
});
