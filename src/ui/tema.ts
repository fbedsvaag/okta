import { getCurrentWindow } from "@tauri-apps/api/window";
import { hentInnstilling, settInnstilling } from "../data/skolear";

/**
 * Lys eller mørk modus (DESIGN.md §4).
 *
 * Valget — System, Lys eller Mørk — lagres i `innstilling`, så det følger
 * basen. En kopi ligger i localStorage, og den leses før appen tegnes
 * (main.tsx): ellers ville appen blinke lyst i det den åpnes i mørk modus,
 * mens databasen lastes.
 *
 * Fargene selv står i index.css; her settes bare data-tema på <html>.
 */

/**
 * Tokenene (ARBEIDSLISTE 38.1, lerretet UnslopRetning): ett sett roller som
 * hele appen og alle palettene bygger på. Verdiene står som CSS-variabler i
 * index.css (`@theme`); her er de samme fargekodene for koden som trenger
 * dem i JavaScript — tester og bilder som tegnes utenfor CSS.
 *
 * Endres en verdi her, må den endres i index.css også.
 */
export const TOKENS = {
  flate: "#ffffff",
  sidemeny: "#f3f3f1",
  hevet: "#f4f4f2",
  papir: "#fafaf8",
  linje: "rgba(28, 28, 26, 0.08)",
  tekst1: "#1c1c1a",
  tekst2: "#55534e",
  tekst3: "#6f6c66",
  aksent: "#24468a",
  valgt: "#edf1f8",
  gronn: "#2f8a43",
  gul: "#b98a12",
  rod: "#c0392b",
  borte: "#3a3833",
} as const;

/** Radius: 6 på kontroller, 8 på flater. */
export const RADIUS = { kontroll: 6, flate: 8 } as const;

/**
 * Trafikklysfargene som fargekoder: de som brukes nå, og de fra før 38.1.
 * Ingen eksport, ingen gruppefarge og ingen fagfarge skal ligne noen av dem.
 */
export const TRAFIKKLYS_HEX = [TOKENS.gronn, TOKENS.gul, TOKENS.rod] as const;
export const TRAFIKKLYS_ALLE = [
  ...TRAFIKKLYS_HEX,
  "#3f9d49",
  "#d9a92f",
  "#c04a3d",
] as const;

export type Tema = "system" | "lys" | "mork";

export const TEMA = "tema";
const KOPI = "okta-tema";

const morkMedie = () => window.matchMedia("(prefers-color-scheme: dark)");

let lytter: (() => void) | null = null;

/** Setter modusen på dokumentet, og følger macOS når valget er System. */
export function settTema(tema: Tema): void {
  const bruk = () => {
    const mork = tema === "mork" || (tema === "system" && morkMedie().matches);
    document.documentElement.dataset.tema = mork ? "mork" : "lys";
  };
  bruk();

  if (lytter) morkMedie().removeEventListener("change", lytter);
  lytter = tema === "system" ? bruk : null;
  if (lytter) morkMedie().addEventListener("change", lytter);

  try {
    localStorage.setItem(KOPI, tema);
  } catch {
    // Uten localStorage blinker det bare litt ved oppstart.
  }

  // Tittellinja til vinduet er macOS sin. null = følg systemet. Utenfor
  // Tauri (testsider i nettleser) finnes ikke vinduet, og da hoppes det over.
  try {
    void getCurrentWindow()
      .setTheme(tema === "system" ? null : tema === "mork" ? "dark" : "light")
      .catch(() => {});
  } catch {
    // ikke i Tauri
  }
}

/** Før første tegning: kopien i localStorage, uten å vente på basen. */
export function temaFraKopi(): void {
  let tema: Tema = "system";
  try {
    const v = localStorage.getItem(KOPI);
    if (v === "lys" || v === "mork" || v === "system") tema = v;
  } catch {
    // Standard: følg systemet.
  }
  settTema(tema);
}

/** Ved oppstart, når basen er lastet: valget som faktisk er lagret. */
export async function brukTema(): Promise<Tema> {
  const v = await hentInnstilling(TEMA);
  const tema: Tema = v === "lys" || v === "mork" ? v : "system";
  settTema(tema);
  return tema;
}

export async function lagreTema(tema: Tema): Promise<void> {
  settTema(tema);
  await settInnstilling(TEMA, tema);
}
