import { hent, oppdater, settInn } from "../db";
import { varsleElever } from "./endringer";

/**
 * Flere klasser og grupper i samme fag (SPEC §3.2.1, ARBEIDSLISTE 41.5).
 *
 * Hver gruppe er sin egen rad i skolear_fag, med egne elever, dager, rom og
 * økter. Fagbanken (fag) er felles: navn, farge og Udir-kode.
 */

export type Gruppe = {
  id: string;
  gruppe: string;
  klasseId: string | null;
  klasseNavn: string | null;
  fellesPlanId: string | null;
  elever: number;
  rom: string | null;
};

/** Alle gruppene i faget dette året, i navnerekkefølge. */
export async function hentGrupper(skolearFagId: string): Promise<Gruppe[]> {
  return hent<Gruppe>(
    `SELECT s.id, s.gruppe, s.klasse_id AS klasseId, k.navn AS klasseNavn,
            s.felles_plan_id AS fellesPlanId, s.rom,
            (SELECT COUNT(*) FROM elev_fag ef
              WHERE ef.skolear_fag_id = s.id AND ef.slettet IS NULL) AS elever
       FROM skolear_fag s
       JOIN skolear_fag h ON h.id = $1
       LEFT JOIN klasse k ON k.id = s.klasse_id
      WHERE s.fag_id = h.fag_id AND s.skolear_id = h.skolear_id
        AND s.slettet IS NULL
      ORDER BY s.gruppe`,
    [skolearFagId],
  );
}

/** «Gruppe 2», «Gruppe 3» …: det første nummeret som er ledig. */
export function nesteGruppenavn(brukt: string[]): string {
  for (let n = 1; ; n++)
    if (!brukt.includes(`Gruppe ${n}`)) return `Gruppe ${n}`;
}

const ARVES = [
  "skaringsskala_id",
  "standard_varighet_min",
  "arstimetall",
  "laerer",
  "kompetansemal",
  "arknotat",
  "pause_etter_min",
  "pause_min",
  "tellende_min",
  "vurderingsskala_id",
] as const;

/**
 * En gruppe til i faget. Har faget bare én fra før (gruppe ''), får den
 * navnet sitt nå: klassen, eller «Gruppe 1». Den nye arver innstillingene
 * (timer, pause, skalaer, årsplanteksten), men ikke elever, dager eller rom.
 */
export async function leggTilGruppe(
  skolearFagId: string,
  valg: { klasseId?: string | null } = {},
): Promise<string> {
  const [h] = await hent<Record<string, unknown>>(
    "SELECT * FROM skolear_fag WHERE id = $1",
    [skolearFagId],
  );
  const grupper = await hentGrupper(skolearFagId);
  const klassenavn = async (id: string | null | undefined) =>
    id
      ? ((
          await hent<{ navn: string }>(
            "SELECT navn FROM klasse WHERE id = $1",
            [id],
          )
        )[0]?.navn ?? null)
      : null;

  // Den som fantes, får et navn først.
  for (const g of grupper.filter((x) => x.gruppe === "")) {
    const navn =
      g.klasseNavn ??
      nesteGruppenavn(grupper.map((x) => x.gruppe).filter(Boolean));
    await oppdater("skolear_fag", g.id, { gruppe: navn });
    g.gruppe = navn;
  }
  const brukt = grupper.map((g) => g.gruppe);
  const kn = await klassenavn(valg.klasseId);
  const navn = kn && !brukt.includes(kn) ? kn : nesteGruppenavn(brukt);

  const felter: Record<string, unknown> = {
    skolear_id: h.skolear_id,
    fag_id: h.fag_id,
    gruppe: navn,
    klasse_id: valg.klasseId ?? null,
  };
  for (const k of ARVES) felter[k] = h[k] ?? null;
  const id = await settInn("skolear_fag", felter);
  varsleElever();
  return id;
}

/** Nytt navn eller ny klasse på gruppa. */
export async function endreGruppe(
  id: string,
  felter: { gruppe?: string; klasse_id?: string | null },
): Promise<void> {
  await oppdater("skolear_fag", id, felter);
  varsleElever();
}

/**
 * Gruppa følger årsplanen til en annen (36.5), eller kobles fra (null).
 * Ingen kjeder: den som følges, kan ikke selv følge noen, og en gruppe som
 * andre følger, kan ikke begynne å følge.
 */
export async function settFellesPlan(
  id: string,
  fraId: string | null,
): Promise<void> {
  if (fraId) {
    if (fraId === id) throw new Error("En gruppe kan ikke følge seg selv.");
    const [fra] = await hent<{ felles: string | null }>(
      "SELECT felles_plan_id AS felles FROM skolear_fag WHERE id = $1",
      [fraId],
    );
    if (fra?.felles)
      throw new Error("Gruppa du vil følge, følger selv en annen.");
    const folgere = await hent<{ id: string }>(
      "SELECT id FROM skolear_fag WHERE felles_plan_id = $1 AND slettet IS NULL",
      [id],
    );
    if (folgere.length)
      throw new Error(
        "Andre grupper følger denne, så den kan ikke følge noen.",
      );
  }
  await oppdater("skolear_fag", id, { felles_plan_id: fraId });
  varsleElever();
}

export type Kopiert = {
  perioder: number;
  okter: number;
  vurderinger: number;
  /** økter hos den som følges, som ikke fikk noen plass (færre økter) */
  igjen: number;
};

type Oktrad = {
  id: string;
  dato: string;
  periodeId: string | null;
  tema: string | null;
  agenda: string | null;
  lekse: string | null;
  plan: string | null;
  kompetansemal: string | null;
  skaret: number;
};

const okterI = (sf: string) =>
  hent<Oktrad>(
    `SELECT o.id, o.dato, o.periode_id AS periodeId, o.tema, o.agenda,
            o.lekse, o.plan, o.kompetansemal,
            (SELECT COUNT(*) FROM skaring s
              WHERE s.okt_id = o.id AND s.slettet IS NULL) AS skaret
       FROM okt o
      WHERE o.skolear_fag_id = $1 AND o.slettet IS NULL
      ORDER BY o.dato, o.klokkeslett`,
    [sf],
  );

/**
 * Kopierer årsplanen fra én gruppe til en annen (SPEC §3.2.1): perioder,
 * øktenes tema, agenda, lekse, plan og kompetansemål, første økt til første
 * økt, og vurderingene knyttet til økta på samme plass. Aldri skåringer,
 * logg, notater, resultater, samtaler eller elever. Økter som er skåret hos
 * mottakeren, røres ikke.
 */
export async function kopierPlan(
  fraId: string,
  tilId: string,
): Promise<Kopiert> {
  const [fraOkter, tilOkter] = [await okterI(fraId), await okterI(tilId)];

  // Periodene: samme navn gjenbrukes, ellers lages de.
  const fraPerioder = await hent<{
    id: string;
    navn: string;
    rekkefolge: number;
    kompetansemal: string | null;
    notat: string | null;
    farge: string | null;
  }>(
    `SELECT id, navn, rekkefolge, kompetansemal, notat, farge FROM periode
      WHERE skolear_fag_id = $1 AND slettet IS NULL ORDER BY rekkefolge`,
    [fraId],
  );
  const tilPerioder = await hent<{ id: string; navn: string }>(
    "SELECT id, navn FROM periode WHERE skolear_fag_id = $1 AND slettet IS NULL",
    [tilId],
  );
  const periodeKart = new Map<string, string>();
  let perioder = 0;
  for (const p of fraPerioder) {
    const finnes = tilPerioder.find((x) => x.navn === p.navn);
    if (finnes) {
      periodeKart.set(p.id, finnes.id);
      continue;
    }
    const id = await settInn("periode", {
      skolear_fag_id: tilId,
      navn: p.navn,
      rekkefolge: p.rekkefolge,
      kompetansemal: p.kompetansemal,
      notat: p.notat,
      farge: p.farge,
    });
    periodeKart.set(p.id, id);
    perioder++;
    for (const m of await hent<{ kode: string }>(
      "SELECT kode FROM periode_kompetansemal WHERE periode_id = $1 AND slettet IS NULL",
      [p.id],
    ))
      await settInn("periode_kompetansemal", { periode_id: id, kode: m.kode });
  }

  // Øktene, plass for plass.
  let okter = 0;
  const oktKart = new Map<string, Oktrad>();
  const n = Math.min(fraOkter.length, tilOkter.length);
  for (let i = 0; i < n; i++) {
    const f = fraOkter[i];
    const t = tilOkter[i];
    oktKart.set(f.id, t);
    if (t.skaret > 0) continue;
    await oppdater("okt", t.id, {
      tema: f.tema,
      agenda: f.agenda,
      lekse: f.lekse,
      plan: f.plan,
      kompetansemal: f.kompetansemal,
      periode_id: f.periodeId ? (periodeKart.get(f.periodeId) ?? null) : null,
    });
    const har = new Set(
      (
        await hent<{ kode: string }>(
          "SELECT kode FROM okt_kompetansemal WHERE okt_id = $1 AND slettet IS NULL",
          [t.id],
        )
      ).map((x) => x.kode),
    );
    for (const m of await hent<{ kode: string }>(
      "SELECT kode FROM okt_kompetansemal WHERE okt_id = $1 AND slettet IS NULL",
      [f.id],
    ))
      if (!har.has(m.kode))
        await settInn("okt_kompetansemal", { okt_id: t.id, kode: m.kode });
    okter++;
  }

  // Vurderingene: nye hos mottakeren, i økta på samme plass, med frist den
  // dagen. Finnes en med samme tittel, kopieres den ikke igjen.
  const fraVurd = await hent<Record<string, unknown> & { id: string }>(
    "SELECT * FROM vurdering WHERE skolear_fag_id = $1 AND slettet IS NULL",
    [fraId],
  );
  const tilTitler = new Set(
    (
      await hent<{ tittel: string }>(
        "SELECT tittel FROM vurdering WHERE skolear_fag_id = $1 AND slettet IS NULL",
        [tilId],
      )
    ).map((x) => x.tittel),
  );
  let vurderinger = 0;
  for (const v of fraVurd) {
    if (tilTitler.has(v.tittel as string)) continue;
    const koblet = await hent<{ oktId: string }>(
      "SELECT okt_id AS oktId FROM vurdering_okt WHERE vurdering_id = $1 AND slettet IS NULL",
      [v.id],
    );
    const tilOkt = koblet
      .map((k) => oktKart.get(k.oktId))
      .find((x): x is Oktrad => !!x);
    const felter: Record<string, unknown> = {};
    for (const [k, verdi] of Object.entries(v))
      if (!["id", "opprettet", "endret", "slettet"].includes(k))
        felter[k] = verdi;
    felter.skolear_fag_id = tilId;
    felter.okt_id = tilOkt?.id ?? null;
    if (tilOkt) felter.frist = tilOkt.dato;
    const id = await settInn("vurdering", felter);
    if (tilOkt)
      await settInn("vurdering_okt", { vurdering_id: id, okt_id: tilOkt.id });
    vurderinger++;
  }

  varsleElever();
  return {
    perioder,
    okter,
    vurderinger,
    igjen: Math.max(0, fraOkter.length - tilOkter.length),
  };
}

/**
 * Gruppa i samme fag som eleven alt står i, når eleven legges i en annen
 * (SPEC §3.2.1: høyst én gruppe per fag per år). null = ingen.
 */
export async function annenGruppe(
  elevId: string,
  skolearFagId: string,
): Promise<{ id: string; navn: string } | null> {
  const r = await hent<{ id: string; navn: string }>(
    `SELECT s.id, v.kode AS navn
       FROM elev_fag ef
       JOIN skolear_fag s ON s.id = ef.skolear_fag_id AND s.slettet IS NULL
       JOIN skolear_fag h ON h.id = $2
       JOIN fagvisning v ON v.id = s.id
      WHERE ef.elev_id = $1 AND ef.slettet IS NULL
        AND s.fag_id = h.fag_id AND s.skolear_id = h.skolear_id
        AND s.id <> h.id`,
    [elevId, skolearFagId],
  );
  return r[0] ?? null;
}
