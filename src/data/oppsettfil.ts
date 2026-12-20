import { hent, nyId, Transaksjon } from "../db";
import { hentFagIAr } from "./fag";
import {
  hentAktivtSkolear,
  hentAktivtSkolearId,
  hentFridager,
  hentInnstilling,
  settInnstillingI,
} from "./skolear";
import { LAERERNAVN } from "./arsplanark";
import { FAGFARGER_TIL_NYE } from "../ui/farger";
import { lesRubrikk } from "./muntlig";
import { lesEgen as lesEgenpalett } from "../ui/palett";

/**
 * Oppsettfila, SPEC §8.2 og docs/oppsettfil.md.
 *
 * En lærer lager fila, en kollega leser den inn og slipper å skrive inn
 * skoleåret, fridagene og faglista selv.
 *
 * **Personvern.** Fila bygges felt for felt fra en fast liste (hviteliste),
 * og leser bare fra `skolear`, `fridag`, `fag`, `skolear_fag`, `innstilling`
 * `skala`/`skalaverdi` og `rubrikkmal`. Ingen elevtabell leses. Importen avviser en fil
 * med nøkler som ikke står på lista.
 */

export const FORMAT = "okta-oppsett";
export const VERSJON = 1;

export type Oppsettfag = {
  kode: string;
  navn: string;
  alias: string | null;
  grep_kode: string | null;
  arstimetall: number | null;
  standard_varighet_min: number | null;
};

export type Oppsettskala = {
  navn: string;
  bruksomrade: "skaring" | "vurdering" | "begge";
  verdier: {
    kode: string;
    etikett: string | null;
    rang: number;
    farge: string | null;
    bestatt: number | null;
    teller_ikke: number;
  }[];
};

/** En rubrikkmal (28.3b), uten id-er: nivåene og cellene står i rekkefølge. */
export type Oppsettrubrikk = {
  navn: string;
  nivaer: string[];
  kriterier: { tekst: string; celler: string[] }[];
};

export type Oppsett = {
  format: typeof FORMAT;
  versjon: number;
  laget: string;
  laget_av: string | null;
  skole: string | null;
  skolear: { navn: string; start: string; slutt: string } | null;
  fridager: { navn: string; type: string; fra: string; til: string }[];
  fag: Oppsettfag[];
  innstillinger: {
    standard_varighet_min?: number;
    /** den egne fargepaletten (38.2), når læreren bruker den */
    palett_egen?: { aksent: string; flate: string };
  };
  skalaer: Oppsettskala[];
  /** med skalaene; mangler i filer fra før 0.6 */
  rubrikker: Oppsettrubrikk[];
};

/** Delene som kan krysses av i eksporten. */
export type Deler = {
  skolear: boolean;
  fag: boolean;
  oktlengde: boolean;
  skalaer: boolean;
};

// ------------------------------------------------------------------ eksport

/** Bygger oppsettet fra det aktive skoleåret. Ingenting om elever. */
export async function lagOppsett(valg: {
  skole: string | null;
  deler: Deler;
}): Promise<Oppsett> {
  const ar = await hentAktivtSkolear();
  const fridager = valg.deler.skolear && ar ? await hentFridager(ar.id) : [];
  const fag = valg.deler.fag && ar ? await hentFagIAr(ar.id) : [];
  const varighet = valg.deler.oktlengde
    ? await hentInnstilling("standard_varighet_min")
    : null;
  // Den egne paletten følger med når den er i bruk (38.2). Bare to farger.
  const egen =
    (await hentInnstilling("palett")) === "egen"
      ? lesEgenpalett(await hentInnstilling("palett_egen"))
      : null;

  const skalaer: Oppsettskala[] = [];
  if (valg.deler.skalaer) {
    const egne = await hent<{
      id: string;
      navn: string;
      bruksomrade: Oppsettskala["bruksomrade"];
    }>(
      "SELECT id, navn, bruksomrade FROM skala WHERE innebygd = 0 AND slettet IS NULL ORDER BY navn",
    );
    for (const s of egne) {
      const verdier = await hent<Oppsettskala["verdier"][number]>(
        `SELECT kode, etikett, rang, farge, bestatt, teller_ikke
           FROM skalaverdi WHERE skala_id = $1 AND slettet IS NULL ORDER BY rang`,
        [s.id],
      );
      skalaer.push({ navn: s.navn, bruksomrade: s.bruksomrade, verdier });
    }
  }
  // Rubrikkmalene følger skalaene (de står ved siden av dem i
  // Innstillinger). Bare tekstene: ingen id-er, ingen vurderinger.
  const rubrikker: Oppsettrubrikk[] = [];
  if (valg.deler.skalaer) {
    const maler = await hent<{ navn: string; innhold: string }>(
      "SELECT navn, innhold FROM rubrikkmal WHERE slettet IS NULL ORDER BY navn",
    );
    for (const m of maler) {
      const r = lesRubrikk(m.innhold);
      if (!r) continue;
      rubrikker.push({
        navn: m.navn,
        nivaer: r.nivaer.map((n) => n.navn),
        kriterier: r.kriterier.map((k) => ({
          tekst: k.tekst,
          celler: r.nivaer.map((n) => k.celler[n.id] ?? ""),
        })),
      });
    }
  }

  return {
    format: FORMAT,
    versjon: VERSJON,
    laget: lokalTid(),
    laget_av: (await hentInnstilling(LAERERNAVN))?.trim() || null,
    skole: valg.skole?.trim() || null,
    skolear:
      valg.deler.skolear && ar
        ? { navn: ar.navn, start: ar.start, slutt: ar.slutt }
        : null,
    fridager: fridager.map((f) => ({
      navn: f.navn,
      type: f.type,
      fra: f.fra,
      til: f.til,
    })),
    fag: fag.map((f) => ({
      kode: f.fagkode,
      navn: f.navn,
      alias: f.alias,
      grep_kode: f.grepKode,
      arstimetall: f.arstimetall,
      standard_varighet_min: f.standardVarighetMin,
    })),
    innstillinger: {
      ...(varighet && Number(varighet) > 0
        ? { standard_varighet_min: Number(varighet) }
        : {}),
      ...(egen ? { palett_egen: egen } : {}),
    },
    skalaer,
    rubrikker,
  };
}

/** «Eksempelskolen-oppsett 2026-27.okta» */
export function filnavn(o: Oppsett): string {
  const ar = (o.skolear?.navn ?? "").replace(/\//g, "-");
  const skole = o.skole ? `${o.skole}-` : "";
  return `${skole}oppsett${ar ? ` ${ar}` : ""}.okta`.replace(
    /[\\:*?"<>|]/g,
    "",
  );
}

// ------------------------------------------------------------------ lesing

const TOPPNOKLER = [
  "format",
  "versjon",
  "laget",
  "laget_av",
  "skole",
  "skolear",
  "fridager",
  "fag",
  "innstillinger",
  "skalaer",
  "rubrikker",
];
const FAGNOKLER = [
  "kode",
  "navn",
  "alias",
  "grep_kode",
  "arstimetall",
  "standard_varighet_min",
];
const FRIDAGTYPER = ["ferie", "planlegging", "annet", "hendelse", "helligdag"];
const VERDINOKLER = [
  "kode",
  "etikett",
  "rang",
  "farge",
  "bestatt",
  "teller_ikke",
];

const erDato = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) &&
  new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

const objekt = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * Leser og sjekker fila. Returnerer oppsettet, eller en liste med feil på
 * norsk som sier hva som er galt.
 */
export function lesOppsett(
  tekst: string,
): { ok: true; oppsett: Oppsett } | { ok: false; feil: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(tekst);
  } catch {
    return {
      ok: false,
      feil: [
        "Fila er ikke en oppsettfil fra Økta (den kan ikke leses som JSON).",
      ],
    };
  }
  if (!objekt(data) || data.format !== FORMAT)
    return { ok: false, feil: ["Fila er ikke en oppsettfil fra Økta."] };
  if (typeof data.versjon !== "number" || data.versjon > VERSJON)
    return {
      ok: false,
      feil: [
        `Fila er laget i en nyere versjon av Økta (format ${String(data.versjon)}). Oppdater appen og prøv igjen.`,
      ],
    };

  const feil: string[] = [];
  const ukjente = (o: Record<string, unknown>, lov: string[], hvor: string) => {
    for (const k of Object.keys(o))
      if (!lov.includes(k))
        feil.push(`Ukjent felt «${k}» ${hvor}. Fila godtas ikke.`);
  };
  ukjente(data, TOPPNOKLER, "øverst i fila");

  const ar = data.skolear;
  if (ar !== null && ar !== undefined) {
    if (!objekt(ar)) feil.push("Skoleåret er ikke lesbart.");
    else {
      ukjente(ar, ["navn", "start", "slutt"], "i skoleåret");
      if (typeof ar.navn !== "string" || !ar.navn.trim())
        feil.push("Skoleåret mangler navn.");
      if (!erDato(ar.start))
        feil.push("Skoleårets startdato er ikke en gyldig dato.");
      if (!erDato(ar.slutt))
        feil.push("Skoleårets sluttdato er ikke en gyldig dato.");
      if (erDato(ar.start) && erDato(ar.slutt) && ar.start >= ar.slutt)
        feil.push("Skoleåret slutter før det starter.");
    }
  }

  const fridager = Array.isArray(data.fridager) ? data.fridager : [];
  if (data.fridager !== undefined && !Array.isArray(data.fridager))
    feil.push("Fridagene er ikke en liste.");
  for (const [i, f] of fridager.entries()) {
    if (!objekt(f)) {
      feil.push(`Fridag nr. ${i + 1} er ikke lesbar.`);
      continue;
    }
    ukjente(f, ["navn", "type", "fra", "til"], `i fridag nr. ${i + 1}`);
    const hvem =
      typeof f.navn === "string" && f.navn ? `«${f.navn}»` : `nr. ${i + 1}`;
    if (typeof f.navn !== "string" || !f.navn.trim())
      feil.push(`Fridag nr. ${i + 1} mangler navn.`);
    if (!FRIDAGTYPER.includes(f.type as string))
      feil.push(`Fridagen ${hvem} har en ukjent type.`);
    if (!erDato(f.fra) || !erDato(f.til))
      feil.push(`Fridagen ${hvem} har en ugyldig dato.`);
    else if (f.fra > f.til)
      feil.push(`Fridagen ${hvem} slutter før den starter.`);
    else if (
      objekt(ar) &&
      erDato(ar.start) &&
      erDato(ar.slutt) &&
      (f.til < ar.start || f.fra > ar.slutt)
    )
      feil.push(`Fridagen ${hvem} ligger utenfor skoleåret.`);
  }

  const fag = Array.isArray(data.fag) ? data.fag : [];
  if (data.fag !== undefined && !Array.isArray(data.fag))
    feil.push("Fagene er ikke en liste.");
  const koder = new Set<string>();
  for (const [i, f] of fag.entries()) {
    if (!objekt(f)) {
      feil.push(`Fag nr. ${i + 1} er ikke lesbart.`);
      continue;
    }
    ukjente(f, FAGNOKLER, `i fag nr. ${i + 1}`);
    if (typeof f.kode !== "string" || !f.kode.trim()) {
      feil.push(`Fag nr. ${i + 1} mangler kode.`);
      continue;
    }
    if (typeof f.navn !== "string" || !f.navn.trim())
      feil.push(`Faget ${f.kode} mangler navn.`);
    const k = f.kode.trim().toLowerCase();
    if (koder.has(k)) feil.push(`Faget ${f.kode} står to ganger.`);
    koder.add(k);
    for (const tall of ["arstimetall", "standard_varighet_min"] as const)
      if (
        f[tall] !== null &&
        f[tall] !== undefined &&
        !(typeof f[tall] === "number" && (f[tall] as number) > 0)
      )
        feil.push(
          `Faget ${f.kode} har et ugyldig ${tall === "arstimetall" ? "årstimetall" : "øktlengde"}.`,
        );
  }

  const inn = data.innstillinger;
  if (inn !== undefined) {
    if (!objekt(inn)) feil.push("Innstillingene er ikke lesbare.");
    else {
      ukjente(
        inn,
        ["standard_varighet_min", "palett_egen"],
        "i innstillingene",
      );
      if (inn.palett_egen !== undefined) {
        const e = inn.palett_egen;
        if (!objekt(e)) feil.push("Fargepaletten er ikke lesbar.");
        else {
          ukjente(e, ["aksent", "flate"], "i fargepaletten");
          if (
            !["aksent", "flate"].every(
              (k) =>
                typeof e[k] === "string" &&
                /^#[0-9a-f]{6}$/i.test(e[k] as string),
            )
          )
            feil.push("Fargene i paletten er ugyldige.");
        }
      }
      if (
        inn.standard_varighet_min !== undefined &&
        !(
          typeof inn.standard_varighet_min === "number" &&
          inn.standard_varighet_min > 0
        )
      )
        feil.push("Øktlengden i innstillingene er ugyldig.");
    }
  }

  const skalaer = Array.isArray(data.skalaer) ? data.skalaer : [];
  for (const [i, s] of skalaer.entries()) {
    if (!objekt(s)) {
      feil.push(`Skala nr. ${i + 1} er ikke lesbar.`);
      continue;
    }
    ukjente(s, ["navn", "bruksomrade", "verdier"], `i skala nr. ${i + 1}`);
    if (typeof s.navn !== "string" || !s.navn.trim())
      feil.push(`Skala nr. ${i + 1} mangler navn.`);
    if (!["skaring", "vurdering", "begge"].includes(s.bruksomrade as string))
      feil.push(`Skalaen ${String(s.navn)} har et ukjent bruksområde.`);
    if (!Array.isArray(s.verdier) || s.verdier.length === 0)
      feil.push(`Skalaen ${String(s.navn)} har ingen verdier.`);
    else
      for (const v of s.verdier) {
        if (
          !objekt(v) ||
          typeof v.kode !== "string" ||
          typeof v.rang !== "number"
        )
          feil.push(
            `Skalaen ${String(s.navn)} har en verdi som ikke er lesbar.`,
          );
        else ukjente(v, VERDINOKLER, `i skalaen ${String(s.navn)}`);
      }
  }

  const rubrikker = Array.isArray(data.rubrikker) ? data.rubrikker : [];
  if (data.rubrikker !== undefined && !Array.isArray(data.rubrikker))
    feil.push("Rubrikkene er ikke en liste.");
  const tekster = (x: unknown) =>
    Array.isArray(x) && x.every((t) => typeof t === "string");
  for (const [i, r] of rubrikker.entries()) {
    if (!objekt(r)) {
      feil.push(`Rubrikk nr. ${i + 1} er ikke lesbar.`);
      continue;
    }
    ukjente(r, ["navn", "nivaer", "kriterier"], `i rubrikk nr. ${i + 1}`);
    if (typeof r.navn !== "string" || !r.navn.trim())
      feil.push(`Rubrikk nr. ${i + 1} mangler navn.`);
    if (!tekster(r.nivaer) || (r.nivaer as string[]).length < 2)
      feil.push(`Rubrikken ${String(r.navn)} har ikke lesbare nivåer.`);
    if (!Array.isArray(r.kriterier))
      feil.push(`Rubrikken ${String(r.navn)} har ikke lesbare kriterier.`);
    else
      for (const k of r.kriterier) {
        if (!objekt(k) || typeof k.tekst !== "string" || !tekster(k.celler))
          feil.push(
            `Rubrikken ${String(r.navn)} har et kriterium som ikke er lesbart.`,
          );
        else ukjente(k, ["tekst", "celler"], `i rubrikken ${String(r.navn)}`);
      }
  }

  if (feil.length > 0) return { ok: false, feil };

  return {
    ok: true,
    oppsett: {
      format: FORMAT,
      versjon: data.versjon as number,
      laget: typeof data.laget === "string" ? data.laget : "",
      laget_av: typeof data.laget_av === "string" ? data.laget_av : null,
      skole: typeof data.skole === "string" ? data.skole : null,
      skolear: objekt(ar)
        ? {
            navn: (ar.navn as string).trim(),
            start: ar.start as string,
            slutt: ar.slutt as string,
          }
        : null,
      fridager: fridager as Oppsett["fridager"],
      fag: (fag as Record<string, unknown>[]).map((f) => ({
        kode: (f.kode as string).trim(),
        navn: (f.navn as string).trim(),
        alias:
          typeof f.alias === "string" && f.alias.trim() ? f.alias.trim() : null,
        grep_kode:
          typeof f.grep_kode === "string" && f.grep_kode.trim()
            ? f.grep_kode.trim()
            : null,
        arstimetall: (f.arstimetall as number | null | undefined) ?? null,
        standard_varighet_min:
          (f.standard_varighet_min as number | null | undefined) ?? null,
      })),
      innstillinger: objekt(inn) ? (inn as Oppsett["innstillinger"]) : {},
      skalaer: skalaer as Oppsettskala[],
      rubrikker: (rubrikker as Oppsettrubrikk[]).map((r) => ({
        ...r,
        navn: r.navn.trim(),
      })),
    },
  };
}

// ------------------------------------------------------------------ import

export type Importplan = {
  oppsett: Oppsett;
  skolear:
    | { status: "ny"; navn: string }
    | { status: "finnes"; id: string; navn: string; ulikeDatoer: boolean }
    | null;
  fridagerNye: Oppsett["fridager"];
  fridagerFinnes: number;
  fagNye: Oppsettfag[];
  fagFinnes: Oppsettfag[];
  settOktlengde: boolean;
  /** den egne paletten fra fila legges under Utseende → Egen */
  settEgenpalett: boolean;
  skalaerNye: Oppsettskala[];
  skalaerFinnes: string[];
  rubrikkerNye: Oppsettrubrikk[];
};

/** Hva importen vil gjøre, uten å skrive noe. */
export async function planleggImport(oppsett: Oppsett): Promise<Importplan> {
  let skolear: Importplan["skolear"] = null;
  let fridagerNye = oppsett.fridager;
  let fridagerFinnes = 0;
  if (oppsett.skolear) {
    const [finnes] = await hent<{ id: string; start: string; slutt: string }>(
      "SELECT id, start, slutt FROM skolear WHERE navn = $1 AND slettet IS NULL",
      [oppsett.skolear.navn],
    );
    if (finnes) {
      skolear = {
        status: "finnes",
        id: finnes.id,
        navn: oppsett.skolear.navn,
        ulikeDatoer:
          finnes.start !== oppsett.skolear.start ||
          finnes.slutt !== oppsett.skolear.slutt,
      };
      const har = await hentFridager(finnes.id);
      const nokkel = (f: { navn: string; fra: string }) => `${f.navn}|${f.fra}`;
      const harNokler = new Set(har.map(nokkel));
      fridagerNye = oppsett.fridager.filter((f) => !harNokler.has(nokkel(f)));
      fridagerFinnes = oppsett.fridager.length - fridagerNye.length;
    } else skolear = { status: "ny", navn: oppsett.skolear.navn };
  }

  const bank = await hent<{ kode: string; grep_kode: string | null }>(
    "SELECT kode, grep_kode FROM fag WHERE slettet IS NULL",
  );
  const koder = new Set(bank.map((f) => f.kode.toLowerCase()));
  const grep = new Set(
    bank.map((f) => f.grep_kode).filter(Boolean) as string[],
  );
  const finnes = (f: Oppsettfag) =>
    koder.has(f.kode.toLowerCase()) ||
    (f.grep_kode !== null && grep.has(f.grep_kode));

  // Øktlengden fra fila gjelder en ny bruker. Basen har en standard fra
  // migrasjonen (180) fra første start, så «ikke satt» er aldri sant; i
  // stedet settes den når det ikke finnes økter ennå. En lærer som har
  // begynt å legge inn økter, beholder sin.
  const varighetNaa = await hentInnstilling("standard_varighet_min");
  const [{ okter }] = await hent<{ okter: number }>(
    "SELECT COUNT(*) AS okter FROM okt WHERE slettet IS NULL",
  );
  const onsket = oppsett.innstillinger.standard_varighet_min;
  const skalanavn = new Set(
    (
      await hent<{ navn: string }>(
        "SELECT navn FROM skala WHERE slettet IS NULL",
      )
    ).map((s) => s.navn.toLowerCase()),
  );

  const malnavn = new Set(
    (
      await hent<{ navn: string }>(
        "SELECT navn FROM rubrikkmal WHERE slettet IS NULL",
      )
    ).map((m) => m.navn.toLowerCase()),
  );

  return {
    oppsett,
    skolear,
    fridagerNye,
    fridagerFinnes,
    fagNye: oppsett.fag.filter((f) => !finnes(f)),
    fagFinnes: oppsett.fag.filter(finnes),
    settOktlengde:
      onsket !== undefined &&
      String(onsket) !== varighetNaa &&
      (varighetNaa === null || okter === 0),
    // Bare når mottakeren ikke har laget en egen palett selv.
    settEgenpalett:
      !!oppsett.innstillinger.palett_egen &&
      (await hentInnstilling("palett_egen")) === null,
    skalaerNye: oppsett.skalaer.filter(
      (s) => !skalanavn.has(s.navn.toLowerCase()),
    ),
    skalaerFinnes: oppsett.skalaer
      .filter((s) => skalanavn.has(s.navn.toLowerCase()))
      .map((s) => s.navn),
    rubrikkerNye: oppsett.rubrikker.filter(
      (r) => !malnavn.has(r.navn.toLowerCase()),
    ),
  };
}

/** Planen som setninger, til trinn 3: «Skoleåret 2026/27 opprettes.» */
export function plantekst(p: Importplan): string[] {
  const ut: string[] = [];
  const flertall = (n: number, en: string, flere: string) =>
    `${n} ${n === 1 ? en : flere}`;
  if (p.skolear?.status === "ny")
    ut.push(`Skoleåret ${p.skolear.navn} opprettes.`);
  if (p.skolear?.status === "finnes")
    ut.push(
      p.skolear.ulikeDatoer
        ? `Skoleåret ${p.skolear.navn} finnes fra før, med andre datoer. Datoene dine endres ikke.`
        : `Skoleåret ${p.skolear.navn} finnes fra før.`,
    );
  if (p.fridagerNye.length > 0)
    ut.push(
      `${flertall(p.fridagerNye.length, "fridag", "fridager")} legges inn.`,
    );
  if (p.fridagerFinnes > 0)
    ut.push(
      `${flertall(p.fridagerFinnes, "fridag finnes", "fridager finnes")} fra før.`,
    );
  if (p.fagNye.length > 0)
    ut.push(`${flertall(p.fagNye.length, "fag", "fag")} legges i fagbanken.`);
  if (p.fagFinnes.length > 0)
    ut.push(
      `${flertall(p.fagFinnes.length, "fag", "fag")} finnes fra før: ${p.fagFinnes.map((f) => f.kode).join(", ")}.`,
    );
  if (p.settOktlengde)
    ut.push(
      `Standard øktlengde settes til ${p.oppsett.innstillinger.standard_varighet_min} minutter.`,
    );
  if (p.settEgenpalett)
    ut.push("Fargepaletten fra fila legges under Utseende → Egen.");
  if (p.skalaerNye.length > 0)
    ut.push(
      `${flertall(p.skalaerNye.length, "skala", "skalaer")} legges til: ${p.skalaerNye.map((s) => s.navn).join(", ")}.`,
    );
  if (p.skalaerFinnes.length > 0)
    ut.push(`Skalaene ${p.skalaerFinnes.join(", ")} finnes fra før.`);
  if (p.rubrikkerNye.length > 0)
    ut.push(
      `${flertall(p.rubrikkerNye.length, "rubrikk", "rubrikker")} legges til: ${p.rubrikkerNye.map((r) => r.navn).join(", ")}.`,
    );
  if (ut.length === 0)
    ut.push("Alt i fila finnes fra før. Ingenting legges til.");
  return ut;
}

/**
 * Skriver planen. Sjekk og plan er gjort på forhånd; alt skrives i én
 * transaksjon, så en import som feiler, ikke etterlater noe halvveis og
 * ikke rører valgt skoleår eller øktlengde (#2, #4).
 *
 * Fagene havner i fagbanken, ikke i skoleåret: mottakeren krysser av for
 * dem i oppsettet (§8.2).
 */
export async function importerOppsett(
  p: Importplan,
): Promise<{ skolearId: string | null }> {
  const t = new Transaksjon();
  let skolearId: string | null =
    p.skolear?.status === "finnes" ? p.skolear.id : null;
  if (p.skolear?.status === "ny" && p.oppsett.skolear) {
    const o = p.oppsett.skolear;
    skolearId = t.settInn("skolear", {
      navn: o.navn,
      start: o.start,
      slutt: o.slutt,
    });
    // Det første skoleåret blir det aktive, som i opprettSkolear (§4.8).
    if ((await hentAktivtSkolearId()) === null)
      settInnstillingI(t, "aktivt_skolear", skolearId);
  }
  if (skolearId)
    for (const f of p.fridagerNye)
      t.settInn("fridag", {
        skolear_id: skolearId,
        navn: f.navn,
        type: f.type,
        fra: f.fra,
        til: f.til,
      });

  const [{ n }] = await hent<{ n: number }>("SELECT COUNT(*) AS n FROM fag");
  for (const [i, f] of p.fagNye.entries())
    t.settInn("fag", {
      kode: f.kode,
      navn: f.navn,
      alias: f.alias,
      grep_kode: f.grep_kode,
      farge: FAGFARGER_TIL_NYE[(n + i) % FAGFARGER_TIL_NYE.length],
    });

  if (p.settOktlengde)
    settInnstillingI(
      t,
      "standard_varighet_min",
      String(p.oppsett.innstillinger.standard_varighet_min),
    );

  if (p.settEgenpalett && p.oppsett.innstillinger.palett_egen)
    settInnstillingI(
      t,
      "palett_egen",
      JSON.stringify(p.oppsett.innstillinger.palett_egen),
    );

  for (const s of p.skalaerNye) {
    const id = t.settInn("skala", {
      navn: s.navn,
      bruksomrade: s.bruksomrade,
      innebygd: 0,
    });
    // Skalaverdi har stempler siden 029, så settInn passer.
    for (const v of s.verdier)
      t.settInn("skalaverdi", {
        skala_id: id,
        kode: v.kode,
        etikett: v.etikett ?? null,
        rang: v.rang,
        farge: v.farge ?? null,
        bestatt: v.bestatt ?? null,
        teller_ikke: v.teller_ikke ?? 0,
      });
  }

  for (const r of p.rubrikkerNye) {
    const nivaer = r.nivaer.map((navn) => ({ id: nyId(), navn }));
    t.settInn("rubrikkmal", {
      navn: r.navn,
      innhold: JSON.stringify({
        nivaer,
        kriterier: r.kriterier.map((k) => ({
          id: nyId(),
          tekst: k.tekst,
          celler: Object.fromEntries(
            nivaer.map((n, i) => [n.id, k.celler[i] ?? ""]),
          ),
        })),
      }),
    });
  }

  await t.kjor();
  return { skolearId };
}

/** Fagene fra oppsettet slik de står i fagbanken nå, til avkrysning i veiviseren. */
export async function fagFraOppsett(
  oppsett: Oppsett,
): Promise<(Oppsettfag & { fagId: string; farge: string | null })[]> {
  const bank = await hent<{
    id: string;
    kode: string;
    grep_kode: string | null;
    farge: string | null;
  }>("SELECT id, kode, grep_kode, farge FROM fag WHERE slettet IS NULL");
  return oppsett.fag.flatMap((f) => {
    const b =
      bank.find((x) => x.kode.toLowerCase() === f.kode.toLowerCase()) ??
      bank.find((x) => f.grep_kode !== null && x.grep_kode === f.grep_kode);
    return b ? [{ ...f, fagId: b.id, farge: b.farge }] : [];
  });
}

/** 2026-10-05T18:00:00+02:00 */
function lokalTid(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const o = -d.getTimezoneOffset();
  return (
    `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` +
    `T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` +
    `${o >= 0 ? "+" : "-"}${p(Math.floor(Math.abs(o) / 60))}:${p(Math.abs(o) % 60)}`
  );
}
