import { describe, expect, it } from "vitest";
import { forklarDatabasefeil } from "./databasefeil";

describe("feilskjermen for databasen (§0)", () => {
  it("kjenner igjen en base fra en nyere versjon av Økta", () => {
    const f = forklarDatabasefeil(
      "error returned from database: migration 41 was previously applied but is missing in the resolved migrations",
    );
    expect(f.nyere).toBe(true);
    expect(f.tittel).toBe(
      "Denne databasen er laget med en nyere versjon av Økta. Oppdater appen.",
    );
  });

  it("gir en vanlig forklaring på alt annet", () => {
    const f = forklarDatabasefeil("database is locked");
    expect(f.nyere).toBe(false);
    expect(f.tittel).toBe("Økta fikk ikke åpnet databasen.");
  });
});
