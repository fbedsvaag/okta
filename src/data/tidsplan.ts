import {
  delIGrupper,
  endreSamtaledag,
  enhetId,
  hentSamtaler,
  kapasitet,
  lagreTrekning,
  leggUtDagen,
  medlemmerAv,
  samlePaTid,
  tiderITrekning,
  tilKlokke,
  tilMin,
  type Samtale,
  type Samtaledag,
} from "./samtale";

/**
 * Tidsplangeneratoren (ARBEIDSLISTE 28.2b): elevene i en rekkefølge lagt ut
 * på dagene, med minutter per elev, pause og lunsj. Brukes av muntlig
 * vurdering og mentorsamtalene (29.6). Selve utleggingen av en dag er
 * samtaletrekkerens `leggUtDagen` — samme kode, ikke en kopi.
 *
 * En egen dag har ingen sluttid: elevene fordeles jevnt, og dagen slutter
 * når den siste er ferdig («ferdig 12:58» i oppsummeringen). En dag i en
 * økt har øktas start og slutt som ramme: den tar ikke flere enn det er
 * plass til, og resten går til de andre dagene. Får ikke alle plass, står
 * de på den siste dagen, og `forMange` sier fra.
 *
 * **Gruppesamtaler (34.2):** rekkefølgen er en liste med plasser. En plass
 * er en elev-id, eller en gruppe (`enhetId` fra samtaletrekkeren). Alt her
 * regner på plasser; først når planen skrives, får hver elev sin rad, på
 * gruppas klokkeslett (SPEC §3.6).
 */

export type Tidsplandag = {
  id: string;
  dato: string;
  fra: string;
  lunsjFra: string | null;
  lunsjMin: number | null;
  /** økta dagen ligger i; da er `til` øktas slutt og en grense */
  oktId?: string | null;
  til?: string;
};

/** `elevId` er plassen: en elev, eller en gruppe (se `medlemmerAv`). */
export type Tidsplanrad = { elevId: string; fra: string; til: string };

export type Utlagtdag = {
  dag: Tidsplandag;
  rader: Tidsplanrad[];
  lunsj: { fra: string; til: string } | null;
  /** når den siste er ferdig; null når dagen er tom */
  slutt: string | null;
  /** hvor mange som går over øktas slutt (bare dager i en økt) */
  forMange: number;
};

/** Så jevnt som mulig: de første dagene får én ekstra når det ikke går opp. */
export function fordelJevnt(antall: number, dager: number): number[] {
  if (dager <= 0) return [];
  const grunn = Math.floor(antall / dager);
  const rest = antall % dager;
  return Array.from({ length: dager }, (_, i) => grunn + (i < rest ? 1 : 0));
}

/**
 * Hvor mange hver dag får. Dagene i en økt tar høyst det det er plass til;
 * de andre deler resten jevnt. Er alle dagene økter og det ikke er plass,
 * får den siste resten.
 */
export function fordelPaTidsplan(
  antall: number,
  dager: Tidsplandag[],
  perElev: number,
  pause: number,
): number[] {
  if (dager.length === 0) return [];
  const kap = dager.map((d) =>
    d.oktId && d.til
      ? kapasitet(
          { fra: d.fra, til: d.til, lunsjFra: null, lunsjMin: null },
          perElev,
          pause,
        )
      : Infinity,
  );
  const ut = fordelJevnt(antall, dager.length);
  // Det økta ikke har plass til, flyttes til de egne dagene.
  let rest = 0;
  for (let i = 0; i < ut.length; i++)
    if (ut[i] > kap[i]) {
      rest += ut[i] - kap[i];
      ut[i] = kap[i];
    }
  const egne = kap
    .map((k, i) => (k === Infinity ? i : -1))
    .filter((i) => i >= 0);
  if (egne.length > 0) {
    const pluss = fordelJevnt(rest, egne.length);
    egne.forEach((i, j) => (ut[i] += pluss[j]));
  } else {
    // Bare økter: fyll ledig plass i rekkefølge, resten på den siste.
    for (let i = 0; i < ut.length && rest > 0; i++) {
      const ledig = Math.max(0, kap[i] - ut[i]);
      const n = Math.min(ledig, rest);
      ut[i] += n;
      rest -= n;
    }
    ut[ut.length - 1] += rest;
  }
  return ut;
}

export function leggUtTidsplan(
  rekkefolge: string[],
  dager: Tidsplandag[],
  perElev: number,
  pause: number,
): Utlagtdag[] {
  const antall = fordelPaTidsplan(rekkefolge.length, dager, perElev, pause);
  return leggUtMedAntall(rekkefolge, dager, antall, perElev, pause);
}

/**
 * Mentortidsplanen (41.6): dagene fylles i rekkefølge, og en dag med
 * slutttid (`til` etter `fra`) tar ikke flere enn det er tid til. De som
 * ikke får plass, står i `utenTid` til det legges til en dag.
 */
export function leggUtMedSlutt(
  rekkefolge: string[],
  dager: Tidsplandag[],
  perElev: number,
  pause: number,
): { dager: Utlagtdag[]; utenTid: string[] } {
  let igjen = rekkefolge.length;
  const antall = dager.map((d) => {
    const kap =
      d.til && tilMin(d.til) > tilMin(d.fra)
        ? kapasitet(
            {
              fra: d.fra,
              til: d.til,
              lunsjFra:
                d.lunsjFra && tilMin(d.lunsjFra) > tilMin(d.fra)
                  ? d.lunsjFra
                  : null,
              lunsjMin: d.lunsjMin,
            },
            perElev,
            pause,
          )
        : Infinity;
    const n = Math.min(kap, igjen);
    igjen -= n;
    return n;
  });
  const brukt = antall.reduce((a, b) => a + b, 0);
  return {
    dager: leggUtMedAntall(rekkefolge, dager, antall, perElev, pause),
    utenTid: rekkefolge.slice(brukt),
  };
}

function leggUtMedAntall(
  rekkefolge: string[],
  dager: Tidsplandag[],
  antall: number[],
  perElev: number,
  pause: number,
): Utlagtdag[] {
  let i = 0;
  return dager.map((dag, d) => {
    const elever = rekkefolge.slice(i, i + antall[d]);
    i += antall[d];
    const slots = leggUtDagen(
      {
        fra: dag.fra,
        til: "23:59",
        // En dag som begynner etter lunsj, eller ligger i en økt, har ingen
        // lunsj i seg.
        lunsjFra:
          !dag.oktId && dag.lunsjFra && tilMin(dag.lunsjFra) > tilMin(dag.fra)
            ? dag.lunsjFra
            : null,
        lunsjMin: dag.lunsjMin,
      },
      elever.length,
      perElev,
      pause,
    );
    const rader: Tidsplanrad[] = [];
    let lunsj: Utlagtdag["lunsj"] = null;
    for (const s of slots) {
      if (s.type === "lunsj")
        lunsj = { fra: tilKlokke(s.fra), til: tilKlokke(s.til) };
      else
        rader.push({
          elevId: elever[s.plass],
          fra: tilKlokke(s.fra),
          til: tilKlokke(s.til),
        });
    }
    const forMange =
      dag.oktId && dag.til
        ? rader.filter((r) => tilMin(r.til) > tilMin(dag.til!)).length
        : 0;
    return {
      dag,
      rader,
      lunsj,
      slutt: rader.length ? rader[rader.length - 1].til : null,
      forMange,
    };
  });
}

/** Flytter ett element i lista; tidene regnes ut på nytt etterpå. */
export function flytt<T>(liste: T[], fra: number, til: number): T[] {
  const ut = [...liste];
  const [x] = ut.splice(fra, 1);
  ut.splice(til, 0, x);
  return ut;
}

/**
 * «14 elever · ferdig 12:58» — eller med flere dager, siste dags slutt. Med
 * grupper: «5 grupper · 14 elever · ferdig 10:25».
 */
export function oppsummering(utlagt: Utlagtdag[]): string {
  const plasser = utlagt.flatMap((d) => d.rader.map((r) => r.elevId));
  const n = plasser.reduce((s, p) => s + medlemmerAv(p).length, 0);
  const grupper = plasser.filter((p) => medlemmerAv(p).length > 1).length;
  const slutt = [...utlagt].reverse().find((d) => d.slutt)?.slutt;
  return (
    (grupper > 0 ? `${plasser.length} grupper · ` : "") +
    `${n} ${n === 1 ? "elev" : "elever"}${slutt ? ` · ferdig ${slutt}` : ""}`
  );
}

// ---------------------------------------------------------------- grupper

/** Elevene i rekkefølgen, én og én, uansett hvordan de er gruppert. */
export function eleveneI(rekke: string[]): string[] {
  return rekke.flatMap(medlemmerAv);
}

/**
 * Deler rekkefølgen i grupper på `storrelse`, i den rekkefølgen elevene
 * står. Går det ikke opp, blir de siste gruppene én større; ingen står
 * alene. `storrelse` 1 løser opp gruppene.
 */
export function iGrupper(rekke: string[], storrelse: number): string[] {
  return delIGrupper(eleveneI(rekke), storrelse).map(enhetId);
}

/**
 * Flytter én elev til en annen plass (pilla dras over i en annen gruppe),
 * eller til en egen plass rett etter den eleven kom fra (`til` = null).
 * En gruppe som blir tom, forsvinner; rekkefølgen ellers står.
 */
export function flyttMedlem(
  rekke: string[],
  elevId: string,
  til: string | null,
): string[] {
  const fra = rekke.find((p) => medlemmerAv(p).includes(elevId));
  if (!fra || fra === til) return rekke;
  if (til === null && medlemmerAv(fra).length === 1) return rekke;
  if (til !== null && !rekke.includes(til)) return rekke;
  const ut: string[] = [];
  for (const p of rekke) {
    if (p === fra) {
      const igjen = medlemmerAv(p).filter((id) => id !== elevId);
      if (igjen.length > 0) ut.push(enhetId(igjen));
      if (til === null) ut.push(elevId);
    } else if (p === til) ut.push(enhetId([...medlemmerAv(p), elevId]));
    else ut.push(p);
  }
  return ut;
}

/** Hvor langt ut i samtalen klokka er, 0–1; null når den ikke pågår. */
export function framdrift(
  rad: { fra: string; til: string },
  dato: string,
  naa: Date,
): number | null {
  const p = (n: number) => String(n).padStart(2, "0");
  const idag = `${naa.getFullYear()}-${p(naa.getMonth() + 1)}-${p(naa.getDate())}`;
  if (dato !== idag) return null;
  const m = naa.getHours() * 60 + naa.getMinutes() + naa.getSeconds() / 60;
  const fra = tilMin(rad.fra);
  const til = tilMin(rad.til);
  if (m < fra || m >= til) return null;
  return (m - fra) / (til - fra);
}

// ------------------------------------------------------------------ basen

/** Tidsplanen slik den står i basen, for en serie samtaledager. */
export type Lesttidsplan = {
  /** elev → samtalen (den der eleven møtte, om det finnes flere) */
  samtale: Map<string, Samtale>;
  /** rekkefølgen: planen først, elevene som mangler i den, alfabetisk sist */
  rekke: string[];
  harPlan: boolean;
  /** minutter og pause slik planen er lagt ut, når det finnes en */
  tider: { minutter: number; pause: number } | null;
};

/**
 * Samtalene dag for dag, i dagenes rekkefølge, og etter klokkeslett innen
 * dagen. Ikke etter dato på tvers: to dager med samme dato, eller uten dato,
 * ville da blitt flettet sammen etter klokkeslett, og hele lista stokket om
 * hver gang én elev ble dratt.
 */
export function rekkefolgeIDagene<T extends { klokkeslett: string }>(
  perDag: T[][],
): { x: T; dag: number }[] {
  return perDag.flatMap((s, dag) =>
    [...s]
      .sort((a, b) => a.klokkeslett.localeCompare(b.klokkeslett))
      .map((x) => ({ x, dag })),
  );
}

/**
 * `grupper`: elever på samme klokkeslett samme dag leses som én plass
 * (muntlig vurdering). Uten den er hver elev sin egen plass, som før.
 */
export async function lesTidsplan(
  dager: Samtaledag[],
  elever: { elevId: string; fornavn: string }[],
  grupper = false,
): Promise<Lesttidsplan> {
  const perDag = await Promise.all(dager.map((d) => hentSamtaler(d.id)));
  const alle = rekkefolgeIDagene(perDag);
  const tider = tiderITrekning(
    dager.map((d) =>
      alle
        .filter(({ x }) => x.samtaledagId === d.id)
        // Én gang per klokkeslett: en gruppe er én samtale.
        .filter(
          ({ x }, i, l) =>
            l.findIndex((y) => y.x.klokkeslett === x.klokkeslett) === i,
        )
        .map(({ x }) => ({
          fra: x.klokkeslett,
          til: tilKlokke(tilMin(x.klokkeslett) + x.varighetMin),
        })),
    ),
  );
  const samtale = new Map<string, Samtale>();
  for (const { x } of alle) {
    const f = samtale.get(x.elevId);
    if (!f || (!f.motte && x.motte)) samtale.set(x.elevId, x);
  }
  const med = new Set(elever.map((e) => e.elevId));
  // Hver elev står én gang, på den første plassen sin.
  const sett = new Set<string>();
  const rekke: string[] = [];
  for (const dag of perDag)
    for (const plass of grupper
      ? samlePaTid(dag)
      : samlePaTid(dag)
          .flat()
          .map((x) => [x])) {
      const ider = plass
        .map((x) => x.elevId)
        .filter((id) => med.has(id) && !sett.has(id));
      if (ider.length === 0) continue;
      ider.forEach((id) => sett.add(id));
      rekke.push(enhetId(ider));
    }
  for (const e of [...elever].sort((a, b) =>
    a.fornavn.localeCompare(b.fornavn, "nb"),
  ))
    if (!sett.has(e.elevId)) rekke.push(e.elevId);
  return { samtale, rekke, harPlan: alle.length > 0, tider };
}

/**
 * Skriver rekkefølgen ut på dagene, med samtaletrekkerens lagring. En
 * gruppe blir én rad per elev, på samme klokkeslett og med samme tema;
 * `tema` spørres om plassen.
 */
export async function skrivTidsplan(
  rekke: string[],
  dager: Tidsplandag[],
  min: number,
  pause: number,
  tema: (elevId: string) => string | null,
  /** mentortidsplanen (41.6): dager med slutttid tar ikke flere */
  medSlutt = false,
): Promise<void> {
  const utlagt = medSlutt
    ? leggUtMedSlutt(rekke, dager, min, pause).dager
    : leggUtTidsplan(rekke, dager, min, pause);
  for (const d of utlagt) {
    await lagreTrekning(
      d.dag.id,
      d.rader.flatMap((r) =>
        medlemmerAv(r.elevId).map((elevId) => ({
          elevId,
          klokkeslett: r.fra,
          varighetMin: min,
          tema: tema(r.elevId),
        })),
      ),
    );
    // En dag i en økt beholder øktas slutt, og en mentordag sin egen.
    const fastSlutt =
      medSlutt && !!d.dag.til && tilMin(d.dag.til) > tilMin(d.dag.fra);
    if (!d.dag.oktId && !fastSlutt)
      await endreSamtaledag(d.dag.id, { til: d.slutt ?? d.dag.fra });
  }
}

/**
 * Dagene i en tidsplan i fast rekkefølge: dato (uten dato sist), så
 * starttid, så id. Uten de to siste kunne to dager med samme dato bytte
 * plass mellom to innlesninger, og elevene med dem.
 */
export function dagrekkefolge(
  a: { dato: string; fra: string; id: string },
  b: { dato: string; fra: string; id: string },
): number {
  return (
    (a.dato || "9").localeCompare(b.dato || "9") ||
    a.fra.localeCompare(b.fra) ||
    a.id.localeCompare(b.id)
  );
}
