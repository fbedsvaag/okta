import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Migrasjon 043 (flere grupper i samme fag, SPEC §3.2.1) bygger skolear_fag
 * på nytt. Øktene, vurderingene og elevkoblingene som peker dit, skal stå
 * urørt, med de samme id-ene, og fremmednøklene skal holde.
 */
const MAPPE = join(import.meta.dirname, "..", "..", "src-tauri", "migrations");
const NAVN = "043_grupper_i_fag.sql";

function migrasjoner() {
  return readdirSync(MAPPE)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((navn) => ({ navn, sql: readFileSync(join(MAPPE, navn), "utf8") }));
}

const T = "2026-09-01T08:00:00";

describe("migrasjon 043: grupper i faget", () => {
  it("beholder fagene og alt som peker på dem", () => {
    const d = new DatabaseSync(":memory:");
    d.exec("PRAGMA foreign_keys = ON");
    const alle = migrasjoner();
    for (const m of alle) {
      if (m.navn === NAVN) break;
      d.exec(m.sql);
    }
    d.exec(`
      INSERT INTO skolear (id, navn, start, slutt, opprettet, endret)
      VALUES ('ar', '2026/27', '2026-08-17', '2027-06-20', '${T}', '${T}');
      INSERT INTO fag (id, kode, navn, opprettet, endret)
      VALUES ('f', 'ENG', 'Engelsk', '${T}', '${T}');
      INSERT INTO skolear_fag (id, skolear_id, fag_id, rom, opprettet, endret)
      VALUES ('sf', 'ar', 'f', '118', '${T}', '${T}');
      INSERT INTO okt (id, skolear_fag_id, dato, varighet_min, opprettet, endret)
      VALUES ('o', 'sf', '2026-09-01', 90, '${T}', '${T}');
    `);
    d.exec("BEGIN");
    d.exec(alle.find((m) => m.navn === NAVN)!.sql);
    d.exec("COMMIT");

    const rad = d
      .prepare(
        "SELECT id, rom, gruppe, klasse_id, felles_plan_id FROM skolear_fag",
      )
      .get() as Record<string, unknown>;
    expect(rad).toEqual({
      id: "sf",
      rom: "118",
      gruppe: "",
      klasse_id: null,
      felles_plan_id: null,
    });
    expect(d.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(
      (d.prepare("SELECT skolear_fag_id AS s FROM okt").get() as { s: string })
        .s,
    ).toBe("sf");

    // Nå kan faget ha en gruppe til, men ikke to med samme navn.
    d.exec(`INSERT INTO skolear_fag (id, skolear_id, fag_id, gruppe, opprettet, endret)
            VALUES ('sf2', 'ar', 'f', 'Gruppe 2', '${T}', '${T}')`);
    expect(() =>
      d.exec(`INSERT INTO skolear_fag (id, skolear_id, fag_id, gruppe, opprettet, endret)
              VALUES ('sf3', 'ar', 'f', 'Gruppe 2', '${T}', '${T}')`),
    ).toThrow();
  });
});
