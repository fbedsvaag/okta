import { beforeEach, describe, expect, it, vi } from "vitest";
import { lagTestbase } from "../db/testbase";

const base = lagTestbase();
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: { load: async () => base },
}));

const { angreSkriving, tomSkrivelogg } = await import("../db");
const { leggFagIAr } = await import("./fag");
const { opprettSkolear } = await import("./skolear");
const { opprettElev, koblePaFag } = await import("./elever");
const { opprettVurdering, hentVurderinger, hentSkalaverdier, settResultat } =
  await import("./vurderinger");
const { opprettSamtaledag, lagreTrekning, hentSamtaledager } =
  await import("./samtale");
const { hvaSlettes, harInnhold, slettesporsmal, slettVurderingHelt } =
  await import("./slettvurdering");

let skolearId = "";
let fagId = "";
let skalaId = "";

beforeEach(async () => {
  base.nullstill();
  skolearId = await opprettSkolear("2026/27", "2026-08-17", "2027-06-20");
  fagId = await leggFagIAr(skolearId, "MFL1", "Markedsføring", null);
  const [s] = await base.select<{ id: string }[]>(
    "SELECT id FROM skala WHERE bruksomrade = 'vurdering' LIMIT 1",
  );
  skalaId = s.id;
});

/** En muntlig vurdering med én dag, to samtaler og ett resultat. */
async function muntlig() {
  const a = await opprettElev("Tony", "Soprano");
  const b = await opprettElev("Carmela", "Soprano");
  await koblePaFag(a, fagId);
  await koblePaFag(b, fagId);
  const v = await opprettVurdering(
    fagId,
    skalaId,
    "Muntlig: SWOT",
    "muntlig",
    null,
  );
  const dag = await opprettSamtaledag(skolearId, {
    skolearFagId: fagId,
    vurderingId: v,
    dato: "2026-10-15",
    fra: "08:30",
    til: "10:00",
    lunsjFra: null,
    lunsjMin: null,
  });
  await lagreTrekning(dag, [
    { elevId: a, klokkeslett: "08:30", varighetMin: 12, tema: null },
    { elevId: b, klokkeslett: "08:45", varighetMin: 12, tema: null },
  ]);
  const verdier = await hentSkalaverdier(skalaId);
  await settResultat(v, a, verdier[verdier.length - 1]);
  return v;
}

describe("slette en vurdering", () => {
  it("teller det som følger med", async () => {
    const v = await muntlig();
    const tall = await hvaSlettes(v);
    expect(tall).toEqual({ resultater: 1, samtaler: 2, dager: 1 });
    expect(harInnhold(tall)).toBe(true);
    expect(slettesporsmal("Muntlig: SWOT", tall)).toBe(
      "Slette «Muntlig: SWOT»? Tidsplanen med 2 samtaler og 1 resultat forsvinner. Du kan angre med en gang etterpå.",
    );
  });

  it("spør ikke om mer enn navnet når vurderingen er tom", async () => {
    const v = await opprettVurdering(
      fagId,
      skalaId,
      "Prøve",
      "skriftlig",
      null,
    );
    const tall = await hvaSlettes(v);
    expect(harInnhold(tall)).toBe(false);
    expect(slettesporsmal("Prøve", tall)).toBe("Slette «Prøve»?");
  });

  it("tar tidsplanen med, og angring henter alt tilbake", async () => {
    const v = await muntlig();
    tomSkrivelogg();
    await slettVurderingHelt(v);
    expect((await hentVurderinger(skolearId)).map((x) => x.id)).not.toContain(
      v,
    );
    expect(await hentSamtaledager(skolearId)).toHaveLength(0);

    await angreSkriving();
    expect((await hentVurderinger(skolearId)).map((x) => x.id)).toContain(v);
    expect(await hentSamtaledager(skolearId)).toHaveLength(1);
    expect(await hvaSlettes(v)).toEqual({
      resultater: 1,
      samtaler: 2,
      dager: 1,
    });
  });
});
