import { describe, expect, it } from "vitest";
import { STANDARDMAL, fyllMal, somHtml, somTekst } from "./teamsmal";

const okt = {
  fagKode: "HIS3",
  dato: "2026-11-30",
  klokkeslett: "12:30",
  sted: "118",
  tema: "Kildeoppgave",
  agenda: "Repetisjon, kilde fra Manchester",
  lekse: "Les s. 112–118",
  neste: { dato: "2026-12-02", tema: "Industrialiseringen" },
};

describe("Teams-malen (41.8)", () => {
  it("standardmalen fyller uke, dag, dato, tid, agenda og lekse", () => {
    expect(fyllMal(STANDARDMAL, okt)).toEqual([
      "# Uke 49",
      "# mandag 30.11, kl. 12:30",
      "**Agenda:** Repetisjon, kilde fra Manchester",
      "",
      "**Lekse til onsdag 2.12:** Les s. 112–118",
    ]);
  });

  it("{neste} og {nestetema}, og uten neste økt faller linja bort (43.6)", () => {
    const mal = "Neste gang: {nestetema}\n**Lekse til {neste}:** {lekse}";
    expect(fyllMal(mal, okt)).toEqual([
      "Neste gang: Industrialiseringen",
      "**Lekse til onsdag 2.12:** Les s. 112–118",
    ]);
    expect(fyllMal(mal, { ...okt, neste: null })).toEqual([]);
    expect(fyllMal(STANDARDMAL, { ...okt, neste: null })).toEqual([
      "# Uke 49",
      "# mandag 30.11, kl. 12:30",
      "**Agenda:** Repetisjon, kilde fra Manchester",
    ]);
  });

  it("en linje med et tomt felt tas ikke med, og ingen tom linje blir hengende", () => {
    expect(fyllMal(STANDARDMAL, { ...okt, lekse: null })).toEqual([
      "# Uke 49",
      "# mandag 30.11, kl. 12:30",
      "**Agenda:** Repetisjon, kilde fra Manchester",
    ]);
  });

  it("en agenda over flere linjer står under feltet", () => {
    expect(
      fyllMal("**Agenda:** {agenda}", { ...okt, agenda: "Først\n- to\n- tre" }),
    ).toEqual(["**Agenda:** Først", "- to", "- tre"]);
  });

  it("felt som ikke finnes, står som de er", () => {
    expect(fyllMal("{plan} {fag}", okt)).toEqual(["{plan} HIS3"]);
  });

  it("ren tekst er uten # og **", () => {
    expect(somTekst(["# Uke 49", "**Agenda:** x"])).toBe("Uke 49\nAgenda: x");
  });

  it("HTML: overskrift, fet, punkter, og tegn som ikke tolkes", () => {
    expect(somHtml(["# Uke 49", "**A:** <b>", "- en", "- to", "slutt"])).toBe(
      "<h3>Uke 49</h3><p><b>A:</b> &lt;b&gt;</p><ul><li>en</li><li>to</li></ul><p>slutt</p>",
    );
  });
});
