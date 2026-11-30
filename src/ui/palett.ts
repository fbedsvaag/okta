import { hentInnstilling, settInnstilling } from "../data/skolear";

/**
 * Fargepaletten (DESIGN.md §4, ARBEIDSLISTE 38.2).
 *
 * Alle palettene fyller de samme rollene i tokenene (38.1): aksent, valgt,
 * sidemeny og flate. Tekst, linjer, trafikklys og fagfarger er like i alle.
 * Blekk er standard og står i `@theme` i index.css; de andre overstyrer
 * rollene under `:root[data-palett="…"]`.
 *
 * «Egen» er lærerens egne to farger: en aksent og en tone på sidemenyen.
 * De ligger i `innstilling` (palett_egen) og settes som CSS-variabler på
 * <html>; valgt-fargen og mørk modus regnes ut fra dem i index.css.
 *
 * Som temaet: valget lagres i `innstilling`, en kopi ligger i localStorage
 * til første tegning.
 */

export const PALETTER = [
  {
    id: "blekk",
    navn: "Blekk",
    aksent: "#24468a",
    valgt: "#edf1f8",
    sidemeny: "#f3f3f1",
  },
  {
    id: "fiolett",
    navn: "Fiolett",
    aksent: "#4a3d7d",
    valgt: "#e3ddf0",
    sidemeny: "#eceaf1",
  },
  {
    id: "skifer",
    navn: "Skifer",
    aksent: "#3d5a80",
    valgt: "#dde5f0",
    sidemeny: "#e8ecf2",
  },
  {
    id: "mose",
    navn: "Mose",
    aksent: "#4d6b3c",
    valgt: "#e1ead8",
    sidemeny: "#eaede5",
  },
  {
    id: "rust",
    navn: "Rust",
    aksent: "#8a4a2a",
    valgt: "#f0e0d6",
    sidemeny: "#f1ebe6",
  },
  {
    id: "fjord",
    navn: "Fjord",
    aksent: "#2f6b6b",
    valgt: "#d8ebe9",
    sidemeny: "#e6eeed",
  },
  {
    id: "grafitt",
    navn: "Grafitt",
    aksent: "#3a3a40",
    valgt: "#e2e2e6",
    sidemeny: "#ececee",
  },
] as const;

export type Palett = (typeof PALETTER)[number]["id"] | "egen";

/** Egen palett: en aksent og en tone på sidemenyen, som #rrggbb. */
export type Egenpalett = { aksent: string; flate: string };

export const PALETT = "palett";
export const PALETT_EGEN = "palett_egen";
/** Satt når fiolett (den gamle standarden) er byttet til Blekk én gang. */
const BLEKK_STANDARD = "palett_blekk_standard";
const KOPI = "okta-palett";
const KOPI_EGEN = "okta-palett-egen";

export const STANDARD_EGEN: Egenpalett = {
  aksent: "#24468a",
  flate: "#f3f3f1",
};

const HEX = /^#[0-9a-f]{6}$/i;

export function gyldigPalett(v: string | null): Palett {
  if (v === "egen") return "egen";
  return PALETTER.some((p) => p.id === v) ? (v as Palett) : "blekk";
}

/** Leser en egen palett; ugyldige verdier gir null. */
export function lesEgen(v: string | null): Egenpalett | null {
  if (!v) return null;
  try {
    const o = JSON.parse(v) as Partial<Egenpalett>;
    if (typeof o.aksent === "string" && HEX.test(o.aksent))
      return {
        aksent: o.aksent,
        flate:
          typeof o.flate === "string" && HEX.test(o.flate)
            ? o.flate
            : STANDARD_EGEN.flate,
      };
  } catch {
    // Ikke lesbar: som om den ikke fantes.
  }
  return null;
}

export function settPalett(palett: Palett, egen?: Egenpalett | null): void {
  const rot = document.documentElement;
  rot.dataset.palett = palett;
  const e = palett === "egen" ? (egen ?? STANDARD_EGEN) : null;
  if (e) {
    rot.style.setProperty("--egen-aksent", e.aksent);
    rot.style.setProperty("--egen-flate", e.flate);
  } else {
    rot.style.removeProperty("--egen-aksent");
    rot.style.removeProperty("--egen-flate");
  }
  try {
    localStorage.setItem(KOPI, palett);
    if (e) localStorage.setItem(KOPI_EGEN, JSON.stringify(e));
  } catch {
    // Uten localStorage blinker det bare litt ved oppstart.
  }
}

/** Før første tegning: kopien i localStorage, uten å vente på basen. */
export function palettFraKopi(): void {
  let v: string | null = null;
  let e: string | null = null;
  try {
    v = localStorage.getItem(KOPI);
    e = localStorage.getItem(KOPI_EGEN);
  } catch {
    // Standard: Blekk.
  }
  settPalett(gyldigPalett(v), lesEgen(e));
}

/**
 * Ved oppstart, når basen er lastet: valget som faktisk er lagret.
 *
 * Fiolett var standard før 38.2. Den som hadde den, får Blekk én gang;
 * Fiolett står fortsatt i lista og kan velges igjen.
 */
export async function brukPalett(): Promise<Palett> {
  let palett = gyldigPalett(await hentInnstilling(PALETT));
  if (!(await hentInnstilling(BLEKK_STANDARD))) {
    if (palett === "fiolett") {
      palett = "blekk";
      await settInnstilling(PALETT, palett);
    }
    await settInnstilling(BLEKK_STANDARD, "1");
  }
  const egen = lesEgen(await hentInnstilling(PALETT_EGEN));
  settPalett(palett, egen);
  return palett;
}

export async function hentEgenpalett(): Promise<Egenpalett> {
  return lesEgen(await hentInnstilling(PALETT_EGEN)) ?? STANDARD_EGEN;
}

export async function lagrePalett(
  palett: Palett,
  egen?: Egenpalett,
): Promise<void> {
  if (egen) await settInnstilling(PALETT_EGEN, JSON.stringify(egen));
  settPalett(
    palett,
    egen ?? (palett === "egen" ? await hentEgenpalett() : null),
  );
  await settInnstilling(PALETT, palett);
}
