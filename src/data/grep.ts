/**
 * Fagene fra Udirs Grep-database, SPEC §10.
 *
 * Fila er hentet på **byggetidspunktet** av `scripts/hent_grep.py` og pakkes med
 * appen. Appen gjør ingen nettverkskall for å lese den — det er hele
 * poenget: Udir krever API-nøkkel fra 1. september 2026, og ingen kollega
 * skal trenge en for å slå opp et fag.
 *
 * Oppslaget er på **fag**, ikke på læreplan. Læreren tenker i «Markedsføring
 * og ledelse 1» med sin egen fagkode, ikke i læreplanen MFL01-04 som er
 * paraplyen over både MFL1 og MFL2. Kompetansemålene er unike per fag.
 *
 * Lisens: NLOD. Dataene kan kopieres, endres og videreformidles.
 */

export type Kompetansemaal = {
  kode: string;
  tekst: string;
};

export type Bolk = {
  tittel: string;
  beskrivelse: string | null;
};

export type GrepFag = {
  /** fagkoden på vitnemålet, f.eks. SAM3045 */
  fagkode: string | null;
  /** Udirs interne kode for opplæringsfaget, f.eks. MFL1Z03 */
  opplaeringsfag: string;
  navn: string;
  laereplan: string;
  laereplannavn: string;
  beskrivelse: string | null;
  /** årstimetall fra Udirs `omfang-totalt`, f.eks. 140 */
  timer: number | null;
  kjerneelementer: string[];
  tverrfaglige: Bolk[];
  ferdigheter: Bolk[];
  kompetansemaal: Kompetansemaal[];
};

type Fil = {
  hentet: string;
  kilde: string;
  antall_fag: number;
  fag: GrepFag[];
};

let lastet: Promise<GrepFag[]> | null = null;

/**
 * Leser fagfila. Lastes først når noen faktisk søker etter et fag, ikke ved
 * oppstart — den er på noen megabyte, og de fleste øktene i appen trenger
 * den aldri.
 */
export function hentGrepFag(): Promise<GrepFag[]> {
  if (!lastet) {
    lastet = import("../assets/grep-fag.json")
      // Gjennom unknown: formen kommer fra en fil som genereres utenfor
      // prosjektet, så typen her er en påstand, ikke noe kompilatoren kan
      // utlede. Formen sjekkes av grep.test.ts mot `GrepFag`.
      .then((m) => {
        const fag = (m.default as unknown as Fil).fag ?? [];
        // Fila genereres utenfor prosjektet. Har den feil form — en eldre
        // versjon av hent_grep.py, en halvskrevet fil — skal søket si fra,
        // ikke kaste midt i en tastetrykkhåndterer.
        const gyldig = fag.filter(
          (x) =>
            typeof x?.navn === "string" &&
            typeof x?.opplaeringsfag === "string",
        );
        if (gyldig.length !== fag.length) {
          console.error(
            `grep-fag.json: ${fag.length - gyldig.length} av ${fag.length} rader ` +
              "har feil form. Kjør scripts/hent_grep.py på nytt.",
          );
        }
        return gyldig;
      })
      .catch((e) => {
        // Fila mangler hvis noen har bygget uten å kjøre scripts/hent_grep.py.
        // Da skal fagvelgeren si det, ikke krasje.
        console.error("grep-fag.json mangler eller er ugyldig:", e);
        return [];
      });
  }
  return lastet;
}

/**
 * Fag i videregående: tre bokstaver og fire sifre som ikke begynner på 0
 * (NOR1267, SAM3045). Grunnskolens koder begynner på 0 (NOR0201), og
 * voksenopplæringens har en bokstav til (NORV014).
 */
const videregaende = (f: GrepFag) =>
  /^[A-Z]{3}[1-9]\d{3}$/.test(f.fagkode ?? "");

/**
 * Søker i fagnavn og fagkode. Alle ordene må finnes, i hvilken som helst
 * rekkefølge: «norsk vg3» og «vg3 norsk» gir det samme.
 *
 * Rangeringen (ARBEIDSLISTE 17.7): en fagkode skrevet helt ut kommer først,
 * så fagene i videregående, så treff på starten av navnet — skriver du
 * «mark», er «Markedsføring og ledelse 1» mer sannsynlig enn «Kunst og
 * håndverk med markedsføring» — så de korteste navnene, og til slutt
 * alfabetisk. Før sto «Norsk 1. årstrinn» og tjuefire andre foran alle
 * norskfagene i videregående, som dermed aldri kom med blant treffene.
 */
export async function sokFag(sok: string, grense = 25): Promise<GrepFag[]> {
  const q = sok.trim().toLocaleLowerCase("nb-NO");
  if (q.length < 2) return [];
  const ord = q.split(/\s+/);

  const alle = await hentGrepFag();
  const lav = (t: string | null) => (t ?? "").toLocaleLowerCase("nb-NO");
  const treff = alle.filter((f) => {
    const tekst = `${lav(f.navn)} ${lav(f.fagkode)} ${lav(f.opplaeringsfag)}`;
    return ord.every((o) => tekst.includes(o));
  });

  const rang = (f: GrepFag) =>
    [
      lav(f.fagkode) === q || lav(f.opplaeringsfag) === q ? 0 : 1,
      videregaende(f) ? 0 : 1,
      lav(f.navn).startsWith(ord[0]) ? 0 : 1,
      f.navn.length,
    ] as const;
  return treff
    .sort((a, b) => {
      const ra = rang(a);
      const rb = rang(b);
      for (let i = 0; i < ra.length; i++)
        if (ra[i] !== rb[i]) return ra[i] - rb[i];
      return a.navn.localeCompare(b.navn, "nb-NO");
    })
    .slice(0, grense);
}

/** Faget bak en lagret fagkode, til å vise kompetansemålene igjen senere. */
export async function finnFag(fagkode: string | null): Promise<GrepFag | null> {
  if (!fagkode) return null;
  const alle = await hentGrepFag();
  return (
    alle.find((f) => f.fagkode === fagkode) ??
    alle.find((f) => f.opplaeringsfag === fagkode) ??
    null
  );
}
