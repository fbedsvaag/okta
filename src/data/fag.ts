import { hent, oppdater, settInn, slett } from "../db";

/**
 * Fagbanken er uavhengig av skoleår. `skolear_fag` er faget slik det ser ut i
 * ett bestemt år, og det er den alt undervisningsnært henger på (SPEC §3.2).
 *
 * FagIAr er de to slått sammen til det UI-et trenger: én rad per fag du har
 * i år, med både bank-id og års-id.
 */
export type FagIAr = {
  /** skolear_fag.id — den alt annet peker på */
  id: string;
  /** fag.id — banken */
  fagId: string;
  /**
   * det faget kalles, med klassen eller gruppa (SPEC §3.2.1): «ENG 1STA»,
   * «MFL2 Gruppe 1», eller bare «MFL2» når faget har én gruppe
   */
  kode: string;
  /** som `kode`, forkortet der det er trangt: «MFL2 G1» */
  kortkode: string;
  /** fagets navn uten gruppa: aliaset, ellers koden */
  grunnkode: string;
  /** gruppas navn: «1STA», «Gruppe 2»; '' = faget har bare én */
  gruppe: string;
  /** klassen faget er i, eller null for en gruppe */
  klasseId: string | null;
  /** gruppa hvis årsplan denne følger (36.5), eller null */
  fellesPlanId: string | null;
  /** fagets egen kode i banken, f.eks. SAM3045 — uansett alias */
  fagkode: string;
  navn: string;
  farge: string | null;
  arstimetall: number | null;
  /** offisiell fagkode fra Udir, f.eks. MFL1001. Fritekst i v1 (§10). */
  grepKode: string | null;
  /** kallenavn, f.eks. «MFL1» for SAM3045. Brukes i søket. */
  alias: string | null;
  standardVarighetMin: number | null;
  /** standard rom; forhåndsutfyller `okt.sted` */
  rom: string | null;
  /** standard pause (17.5): `pauseMin` minutter etter hver `pauseEtterMin` */
  pauseEtterMin: number | null;
  pauseMin: number | null;
  /** en økt teller høyst så mange minutter i timeregnskapet (17.6) */
  tellendeMin: number | null;
  /** skalaen faget skåres med; null = trafikklyset (22.7) */
  skaringsskalaId?: string | null;
  /** faglærer. null = lærernavnet fra innstillingene */
  laerer: string | null;
  /** kompetansemål som fritekst, for fag uten Udir-kode */
  kompetansemal: string | null;
  /** fritekst øverst på årsplanarket */
  arknotat: string | null;
  /** ukedagene faget har økter, 1 = mandag; null = regnet ut fra øktene */
  ukedager?: number[] | null;
  /** skalaen nye vurderinger får; null = den første (29.2) */
  vurderingsskalaId?: string | null;
  /** datoen faget ble arkivert, eller null */
  arkivert?: string | null;
};

export type Fag = {
  id: string;
  kode: string;
  navn: string;
  farge: string | null;
};

/** Trafikklyset, seedet i migrasjon 002. */
const TRAFIKKLYS = "5ca1a000-0000-4000-8000-000000000001";

export async function hentFagbank(): Promise<Fag[]> {
  return hent<Fag>(
    "SELECT id, kode, navn, farge FROM fag WHERE slettet IS NULL ORDER BY kode",
  );
}

/**
 * Fagene i skoleåret. Arkiverte fag (29.2) er ikke med, med mindre de bes
 * om: de skal ikke stå i menyen, men elevene og øktene deres finnes.
 */
export async function hentFagIAr(
  skolearId: string,
  medArkiverte = false,
): Promise<FagIAr[]> {
  const rader = await hent<
    Omit<FagIAr, "ukedager"> & { ukedager: string | null }
  >(
    `SELECT sf.id            AS id,
            f.id             AS fagId,
            -- Det læreren kaller faget: aliaset, ellers koden. Den offisielle
            -- koden står i fagkode, der den trengs (øktkoder, redigering).
            v.kode           AS kode,
            v.kortkode       AS kortkode,
            v.grunnkode      AS grunnkode,
            sf.gruppe        AS gruppe,
            sf.klasse_id     AS klasseId,
            sf.felles_plan_id AS fellesPlanId,
            f.kode           AS fagkode,
            f.navn           AS navn,
            f.farge          AS farge,
            f.grep_kode      AS grepKode,
            f.alias          AS alias,
            sf.arstimetall   AS arstimetall,
            sf.standard_varighet_min AS standardVarighetMin,
            sf.rom, sf.laerer, sf.kompetansemal, sf.arknotat,
            sf.pause_etter_min AS pauseEtterMin, sf.pause_min AS pauseMin,
            sf.tellende_min AS tellendeMin,
            sf.skaringsskala_id AS skaringsskalaId,
            sf.ukedager, sf.vurderingsskala_id AS vurderingsskalaId,
            sf.arkivert
       FROM skolear_fag sf
       JOIN fag f ON f.id = sf.fag_id AND f.slettet IS NULL
       JOIN fagvisning v ON v.id = sf.id
      WHERE sf.skolear_id = $1 AND sf.slettet IS NULL
        AND ($2 = 1 OR sf.arkivert IS NULL)
      ORDER BY f.kode, sf.gruppe`,
    [skolearId, medArkiverte ? 1 : 0],
  );
  return rader.map((r) => ({
    ...r,
    ukedager: r.ukedager
      ? r.ukedager
          .split(",")
          .map(Number)
          .filter((n) => n >= 1 && n <= 7)
      : null,
  }));
}

/**
 * Oppretter faget i banken hvis koden ikke finnes fra før, og kobler det til
 * skoleåret. Kaller man to ganger med samme kode, gjenbrukes bankfaget.
 */
export async function leggFagIAr(
  skolearId: string,
  kode: string,
  navn: string,
  farge: string | null,
  grepKode?: string | null,
  arstimetall?: number | null,
): Promise<string> {
  const fagId = await finnEllerOpprettFag(kode, navn, farge);
  // Fagkoden fra Udir er nøkkelen til kompetansemålene (§10). Den settes her
  // og ikke i finnEllerOpprettFag, som også brukes av lim-inn-veien der
  // ingen har valgt et fag fra lista.
  if (grepKode) await oppdater("fag", fagId, { grep_kode: grepKode });

  const finnes = await hent<{ id: string; slettet: string | null }>(
    "SELECT id, slettet FROM skolear_fag WHERE skolear_id = $1 AND fag_id = $2",
    [skolearId, fagId],
  );

  // En soft-slettet rad opptar fortsatt plassen i UNIQUE-indeksen, så den
  // gjenbrukes i stedet for at vi prøver å sette inn en ny (§12).
  if (finnes[0]) {
    if (finnes[0].slettet) {
      await oppdater("skolear_fag", finnes[0].id, { slettet: null });
    }
    return finnes[0].id;
  }

  // Årstimetallet hører til året, ikke til fagbanken — det kan være et annet
  // neste gang faget undervises (§3.2).
  return settInn("skolear_fag", {
    skolear_id: skolearId,
    fag_id: fagId,
    skaringsskala_id: TRAFIKKLYS,
    arstimetall: arstimetall ?? null,
  });
}

async function finnEllerOpprettFag(
  kode: string,
  navn: string,
  farge: string | null,
): Promise<string> {
  const finnes = await hent<{ id: string }>(
    "SELECT id FROM fag WHERE kode = $1 AND slettet IS NULL",
    [kode],
  );
  if (finnes[0]) return finnes[0].id;

  return settInn("fag", { kode, navn, farge });
}

/** Endrer faget i banken. Slår gjennom på alle skoleår faget brukes i. */
export async function endreFag(
  fagId: string,
  felter: Partial<Pick<Fag, "kode" | "navn" | "farge">> & {
    grep_kode?: string | null;
    alias?: string | null;
  },
): Promise<void> {
  await oppdater("fag", fagId, felter);
}

/**
 * Endrer faget for dette skoleåret alene. Årstimetall og standard varighet
 * kan være noe annet neste år uten at bankfaget røres.
 */
export async function endreFagIAr(
  skolearFagId: string,
  felter: {
    arstimetall?: number | null;
    standard_varighet_min?: number | null;
    rom?: string | null;
    laerer?: string | null;
    kompetansemal?: string | null;
    arknotat?: string | null;
    pause_etter_min?: number | null;
    pause_min?: number | null;
    tellende_min?: number | null;
    skaringsskala_id?: string | null;
    ukedager?: number[] | null;
    vurderingsskala_id?: string | null;
    arkivert?: string | null;
  },
): Promise<void> {
  // Nytt standard rom gjelder også øktene som finnes: de uten rom, og de som
  // hadde det gamle standardrommet. Et rom satt for hånd på én økt står.
  let gammeltRom: string | null = null;
  if (felter.rom !== undefined) {
    const [f] = await hent<{ rom: string | null }>(
      "SELECT rom FROM skolear_fag WHERE id = $1",
      [skolearFagId],
    );
    gammeltRom = f?.rom ?? null;
  }

  await oppdater("skolear_fag", skolearFagId, {
    ...felter,
    ...(felter.ukedager !== undefined && {
      ukedager: felter.ukedager?.length
        ? [...felter.ukedager].sort().join(",")
        : null,
    }),
  });

  if (felter.rom !== undefined && felter.rom !== gammeltRom) {
    const okter = await hent<{ id: string }>(
      `SELECT id FROM okt
        WHERE skolear_fag_id = $1 AND slettet IS NULL
          AND (sted IS NULL OR sted = '' OR sted = $2)`,
      [skolearFagId, gammeltRom ?? ""],
    );
    for (const o of okter) await oppdater("okt", o.id, { sted: felter.rom });
  }
}

/** Fjerner faget fra skoleåret. Bankfaget og elevkoblingene blir stående. */
export async function fjernFagFraAr(skolearFagId: string): Promise<void> {
  await slett("skolear_fag", skolearFagId);
}

// --------------------------------------------------------------- opprydding

export type Omfang = {
  ar: number;
  okter: number;
  skaringer: number;
  perioder: number;
  vurderinger: number;
  elevkoblinger: number;
};

/** Hva en sletting av faget vil ta med seg, på tvers av alle skoleår. */
export async function tellForFag(fagId: string): Promise<Omfang> {
  const [r] = await hent<Omfang>(
    `WITH sf AS (
       SELECT id FROM skolear_fag WHERE fag_id = $1 AND slettet IS NULL
     )
     SELECT
       (SELECT COUNT(*) FROM sf) AS ar,
       (SELECT COUNT(*) FROM okt WHERE skolear_fag_id IN (SELECT id FROM sf)
          AND slettet IS NULL) AS okter,
       (SELECT COUNT(*) FROM skaring s JOIN okt o ON o.id = s.okt_id
         WHERE o.skolear_fag_id IN (SELECT id FROM sf)
           AND s.slettet IS NULL AND o.slettet IS NULL) AS skaringer,
       (SELECT COUNT(*) FROM periode WHERE skolear_fag_id IN (SELECT id FROM sf)
          AND slettet IS NULL) AS perioder,
       (SELECT COUNT(*) FROM vurdering WHERE skolear_fag_id IN (SELECT id FROM sf)
          AND slettet IS NULL) AS vurderinger,
       (SELECT COUNT(*) FROM elev_fag WHERE skolear_fag_id IN (SELECT id FROM sf)
          AND slettet IS NULL) AS elevkoblinger`,
    [fagId],
  );
  return r;
}

/**
 * Sletter faget fra fagbanken, med alt som henger under i alle skoleår.
 *
 * Dette er noe annet enn `fjernFagFraAr`, som bare tar faget ut av ett år og
 * lar øktene stå. Her forsvinner øktene, periodene, vurderingene og
 * skåringene også.
 *
 * Elevene røres ikke — de lever på tvers av fag og år (§3.2).
 */
export async function slettFagHelt(fagId: string): Promise<void> {
  const arene = await hent<{ id: string }>(
    "SELECT id FROM skolear_fag WHERE fag_id = $1 AND slettet IS NULL",
    [fagId],
  );

  for (const sf of arene) {
    const okter = await hent<{ id: string }>(
      "SELECT id FROM okt WHERE skolear_fag_id = $1 AND slettet IS NULL",
      [sf.id],
    );
    for (const o of okter) {
      const sk = await hent<{ id: string }>(
        "SELECT id FROM skaring WHERE okt_id = $1 AND slettet IS NULL",
        [o.id],
      );
      for (const s of sk) await slett("skaring", s.id);
      await slett("okt", o.id);
    }

    const vurderinger = await hent<{ id: string }>(
      "SELECT id FROM vurdering WHERE skolear_fag_id = $1 AND slettet IS NULL",
      [sf.id],
    );
    for (const v of vurderinger) {
      const res = await hent<{ id: string }>(
        "SELECT id FROM vurderingsresultat WHERE vurdering_id = $1 AND slettet IS NULL",
        [v.id],
      );
      for (const r of res) await slett("vurderingsresultat", r.id);
      await slett("vurdering", v.id);
    }

    for (const tabell of ["periode", "elev_fag", "elevnotat"]) {
      const rader = await hent<{ id: string }>(
        `SELECT id FROM ${tabell} WHERE skolear_fag_id = $1 AND slettet IS NULL`,
        [sf.id],
      );
      for (const r of rader) await slett(tabell, r.id);
    }

    await slett("skolear_fag", sf.id);
  }

  await slett("fag", fagId);
}

/** Fagnavnet der det er trangt (SPEC §3.2.1): «MFL2 Gruppe 1» → «MFL2 G1». */
export function kortFagkode(kode: string): string {
  return kode.replace(/\bGruppe\s+(\S+)/g, "G$1");
}
