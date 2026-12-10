import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Migrasjon 044 (egne kolonner i Karakterer, ARBEIDSLISTE 43.1–43.2) legger
 * bare til felt på vurderingen. En base med vurderinger og resultater skal
 * stå nøyaktig som før, og de nye feltene skal ha standardverdiene.
 */
const MAPPE = join(import.meta.dirname, "..", "..", "src-tauri", "migrations");
const NAVN = "044_egne_kolonner.sql";
const T = "2026-09-01T08:00:00";
const KARAKTER = "5ca1a000-0000-4000-8000-000000000004";

function migrasjoner() {
  return readdirSync(MAPPE)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((navn) => ({ navn, sql: readFileSync(join(MAPPE, navn), "utf8") }));
}

describe("migrasjon 044: egne kolonner", () => {
  it("legger bare til felt, og alt som fantes står urørt", () => {
    const d = new DatabaseSync(":memory:");
    d.exec("PRAGMA foreign_keys = ON");
    const alle = migrasjoner();
    expect(alle.some((m) => m.navn === NAVN)).toBe(true);
    for (const m of alle) {
      if (m.navn === NAVN) break;
      d.exec(m.sql);
    }
    const [{ v: verdi }] = d
      .prepare(
        "SELECT id AS v FROM skalaverdi WHERE skala_id = ? AND kode = '4'",
      )
      .all(KARAKTER) as { v: string }[];
    d.exec(`
      INSERT INTO skolear (id, navn, start, slutt, opprettet, endret)
      VALUES ('ar', '2026/27', '2026-08-17', '2027-06-20', '${T}', '${T}');
      INSERT INTO fag (id, kode, navn, opprettet, endret)
      VALUES ('f', 'HIS3', 'Historie', '${T}', '${T}');
      INSERT INTO skolear_fag (id, skolear_id, fag_id, opprettet, endret)
      VALUES ('sf', 'ar', 'f', '${T}', '${T}');
      INSERT INTO elev (id, fornavn, etternavn, opprettet, endret)
      VALUES ('e', 'Tony', 'Soprano', '${T}', '${T}');
      INSERT INTO vurdering (id, skolear_fag_id, skala_id, tittel, type, frist,
                             vekt, opprettet, endret)
      VALUES ('v', 'sf', '${KARAKTER}', 'Kildeanalyse', 'skriftlig',
              '2026-09-25', 2, '${T}', '${T}');
      INSERT INTO vurderingsresultat (id, vurdering_id, elev_id, skalaverdi_id,
                                      kommentar, opprettet, endret)
      VALUES ('r', 'v', 'e', '${verdi}', 'Godt', '${T}', '${T}');
    `);
    const tabeller = [
      "skolear",
      "fag",
      "skolear_fag",
      "elev",
      "vurdering",
      "vurderingsresultat",
    ];
    const for_ = Object.fromEntries(
      tabeller.map((t) => [t, d.prepare(`SELECT * FROM ${t}`).all()]),
    );

    d.exec(alle.find((m) => m.navn === NAVN)!.sql);

    for (const t of tabeller) {
      const etter = d.prepare(`SELECT * FROM ${t}`).all() as Record<
        string,
        unknown
      >[];
      // De gamle feltene har de samme verdiene; bare nye felt er kommet til.
      expect(
        etter.map((r) =>
          Object.fromEntries(
            Object.keys((for_[t] as Record<string, unknown>[])[0] ?? {}).map(
              (k) => [k, r[k]],
            ),
          ),
        ),
      ).toEqual(for_[t]);
    }
    const [v] = d
      .prepare("SELECT fort_inn, innforing, vis_i_kalender FROM vurdering")
      .all();
    expect(v).toEqual({ fort_inn: 0, innforing: null, vis_i_kalender: 0 });
    d.exec("PRAGMA foreign_key_check");
  });
});
