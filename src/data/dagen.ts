import type { Okt } from "./okter";

/**
 * Setningen øverst på forsiden: hva dagen har av økter, og hva du skrev
 * forrige gang i hvert fag.
 *
 * Skriver du «husk å dele ut oppgavearket» i øktloggen på torsdag, står det
 * her neste torsdag — den dagen du faktisk trenger det.
 */

type Oktlik = Pick<
  Okt,
  "id" | "skolearFagId" | "dato" | "klokkeslett" | "fagKode" | "logg"
>;

/** Økta rett før i samme fag. Ikke den siste med notat — den rett før. */
export function forrigeOkt<T extends Oktlik>(okt: Oktlik, alle: T[]): T | null {
  const nokkel = (o: Oktlik) => `${o.dato} ${o.klokkeslett ?? ""}`;
  return (
    alle
      .filter(
        (o) =>
          o.skolearFagId === okt.skolearFagId &&
          o.id !== okt.id &&
          nokkel(o) < nokkel(okt),
      )
      .sort((a, b) => nokkel(b).localeCompare(nokkel(a)))[0] ?? null
  );
}

const TALLORD = ["Ingen", "Én", "To", "Tre", "Fire", "Fem", "Seks"];

export type Dagslinje = {
  /** økta i dag linja gjelder */
  okt: Oktlik;
  /** forrige økt i faget; null når dette er første gang */
  forrige: Oktlik | null;
  /** notatet fra forrige gang, eller null når det ikke ble skrevet noe */
  notat: string | null;
};

export type Dagen = {
  /** «Én økt i dag: MFL1 kl. 09:15.» */
  setning: string;
  linjer: Dagslinje[];
};

export function dagen<T extends Oktlik>(alle: T[], idag: string): Dagen {
  const dagens = alle
    .filter((o) => o.dato === idag)
    .sort((a, b) => (a.klokkeslett ?? "").localeCompare(b.klokkeslett ?? ""));

  if (dagens.length === 0) return { setning: "Ingen økter i dag.", linjer: [] };

  const antall = TALLORD[dagens.length] ?? String(dagens.length);
  const hvilke = dagens.map(
    (o) => `${o.fagKode}${o.klokkeslett ? ` kl. ${o.klokkeslett}` : ""}`,
  );
  const liste =
    hvilke.length === 1
      ? hvilke[0]
      : `${hvilke.slice(0, -1).join(", ")} og ${hvilke[hvilke.length - 1]}`;

  return {
    setning: `${antall} ${dagens.length === 1 ? "økt" : "økter"} i dag: ${liste}.`,
    linjer: dagens.map((o) => {
      const forrige = forrigeOkt(o, alle);
      const notat = forrige?.logg ? enLinje(forrige.logg) : null;
      return { okt: o, forrige, notat };
    }),
  };
}

/**
 * Notatet på én linje: listetegn, overskriftsmerker og avkrysningsbokser
 * tas bort, og linjene skilles med «·». Hele teksten står i øktkortet.
 */
export function enLinje(tekst: string): string | null {
  const linjer = tekst
    .split(/\n+/)
    .map((l) =>
      l
        .replace(/^\s*#{1,3}\s+/, "")
        .replace(/^\s*([-*+]|\d+[.)])\s+/, "")
        .replace(/^\[( |x|X)\]\s+/, "")
        .trim(),
    )
    .filter(Boolean);
  return linjer.length > 0 ? linjer.join(" · ") : null;
}

/**
 * Økta som gjelder nå (ARBEIDSLISTE 38.6): den som pågår, ellers den neste
 * i dag. Med linja fra `dagen` (forrige økt i faget) og økta etter den i
 * dag. Null når dagens økter er over, eller det ikke er noen. En økt uten
 * klokkeslett regnes som ikke begynt.
 */
export function nesteIDag<T extends Oktlik & { varighetMin: number }>(
  okter: T[],
  idag: string,
  na: Date,
): { okt: T; linje: Dagslinje; neste: T | null } | null {
  const d = dagen(okter, idag);
  const naMin = na.getHours() * 60 + na.getMinutes();
  const finn = (id: string) => okter.find((x) => x.id === id);
  const i = d.linjer.findIndex((l) => {
    const o = finn(l.okt.id);
    if (!o) return false;
    if (!o.klokkeslett) return true;
    const [t, m] = o.klokkeslett.split(":").map(Number);
    return t * 60 + m + o.varighetMin > naMin;
  });
  if (i < 0) return null;
  const etter = d.linjer[i + 1];
  return {
    okt: finn(d.linjer[i].okt.id)!,
    linje: d.linjer[i],
    neste: etter ? (finn(etter.okt.id) ?? null) : null,
  };
}
