import { beforeEach, describe, expect, it, vi } from "vitest";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const r = await import("./samtalerunde");
const { opprettElev } = await import("./elever");

describe("mål fra samtalen: Nådd / Pågår / Ikke nådd (migrasjon 042)", () => {
  let tony = "";
  beforeEach(async () => {
    base.nullstill();
    tony = await opprettElev("Tony", "Soprano");
  });

  it("husker statusen, og et mål som ikke er nådd står åpent", async () => {
    const id = await r.leggTilMal(tony, null, "Levere før fristen");
    const les = async () => (await r.hentMal(tony))[0];

    expect(r.malstatus(await les())).toBeNull();

    await r.settMalstatus(id, "pagar");
    expect(r.malstatus(await les())).toBe("pagar");
    expect((await r.hentApneMal()).map((m) => m.id)).toContain(id);

    await r.settMalstatus(id, "ikke");
    expect(r.malstatus(await les())).toBe("ikke");
    expect((await r.hentApneMal()).map((m) => m.id)).toContain(id);

    await r.settMalstatus(id, "nadd");
    expect(r.malstatus(await les())).toBe("nadd");
    expect((await les()).nadd).not.toBeNull();
    expect((await r.hentApneMal()).map((m) => m.id)).not.toContain(id);

    await r.settMalstatus(id, null);
    expect(r.malstatus(await les())).toBeNull();
  });
});
