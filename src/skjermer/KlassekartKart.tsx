import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  DELER,
  endreKart,
  hentKart,
  hentKildeElever,
  hentOppsett,
  hentPlassfarger,
  hentRegler,
  hentRom,
  gjeldendeOppsett,
  lagreOppsett,
  lagrePlassfarger,
  leggTilRegel,
  settForan,
  plasserIRom,
  sammenFor,
  slettRegel,
  storrelse,
  type Elevregel,
  type Innstillinger,
  type Kart,
  type Kartelev,
  type Oppsett,
  type Rom,
  hentGruppesett,
  type Gruppesett,
} from "../data/klassekart";
import {
  fordelPlasser,
  makkere,
  type Brudd,
  type Modus,
} from "../data/fordeling";
import {
  kartListe,
  kartSvg,
  kortnavn,
  innenfor,
  romramme,
  svgSomPng,
} from "../data/karttegning";
import { IVerktoylinja } from "../ui/Verktoylinje";
import {
  Bryter,
  Fagfirkant,
  Kontekstmeny,
  Menylinje,
  Menyskille,
  Menyvalg,
} from "../ui/felles";
import { Elevfoto } from "../ui/Elevfoto";
import { useDraTil } from "../ui/dra";
import { hovedtast, tast as visTast } from "../ui/taster";
import { filnavnAv, lagreFil } from "../data/filer";
import { Velger } from "../ui/Velger";
import { fyllPulter, gruppeorden, PULTFARGER } from "../data/pultfarger";
import { Gruppebilde } from "./Gruppebilde";
import { Avtalelinje, useAvtaler } from "./Avtaler";
import { fjernAvtale, leggTilAvtale } from "../data/onsker";
import { useArk } from "../ui/Arkstabel";
import { leggTilAngring } from "../ui/angre";
import { visToast } from "../ui/Toast";

/**
 * Klassekartet — Plasser (SPEC §4.11, lerretet «Klassekart»).
 *
 * Rommet med elevene. Klikk på en plass låser eleven der; dra for å bytte.
 * «Ikke til stede i dag» gjelder bare til kartet lukkes. Stokk på nytt
 * (⌘R) fordeler alle som ikke er låst. «Bruk» lagrer plasseringen med dato
 * — det gjør også utskrift og kopiering — og de lagrede plasseringene er
 * historikken «Unngå dem som har sittet sammen» regner på.
 */
/**
 * Kartet som skal vises fra kateteret neste gang det åpnes — lenken i
 * øktkortet («Klassekart»), der læreren ser om alle sitter riktig. Gjelder
 * bare den ene visningen; kartets lagrede valg røres ikke.
 */
let fraKateteretNeste: { kartId: string; dato: string | null } | null = null;
/**
 * `dato`: økta lenken kom fra. Da vises plasseringen som gjaldt den dagen —
 * et kart gjelder til et nytt er brukt, og det gamle skal fortsatt kunne
 * ses fra økta, for dokumentasjonens skyld.
 */
export function visFraKateteret(kartId: string, dato?: string): void {
  fraKateteretNeste = { kartId, dato: dato ?? null };
}

export function KlassekartKart({
  kartId,
  skolearId,
  onRedigerRom,
}: {
  kartId: string;
  skolearId: string;
  /** «rom:<id>» eller «rom:ny» */
  onRedigerRom: (romId: string | null) => void;
}) {
  const [kart, setKart] = useState<Kart | null>(null);
  const [rom, setRom] = useState<Rom | null>(null);
  const [elever, setElever] = useState<Kartelev[]>([]);
  const [regler, setRegler] = useState<Elevregel[]>([]);
  const [historikk, setHistorikk] = useState<Oppsett[]>([]);
  const [innst, setInnst] = useState<Innstillinger | null>(null);
  // Åpnet fra øktkortet: plassene, fra kateteret, så lenge kartet står
  // åpent — også når det lastes på nytt — til læreren endrer noe selv.
  const fraKateteret = useRef(fraKateteretNeste?.kartId === kartId);
  // Dagen økta var, når lenken kom fra en økt; null ellers.
  const oktDato = useRef(
    fraKateteretNeste?.kartId === kartId ? fraKateteretNeste.dato : null,
  );
  if (fraKateteretNeste?.kartId === kartId) fraKateteretNeste = null;
  // En eldre plassering vises, låst: «Slik satt de …» (dokumentasjon).
  const [historisk, setHistorisk] = useState<Oppsett | null>(null);
  // Kartets egne, lagrede valg — det som lagres når noe endres.
  const lagretInnst = useRef<Innstillinger | null>(null);

  // Plasseringen på skjermen. Ikke lagret før «Bruk», utskrift eller kopi.
  const [plass, setPlass] = useState<Map<string, number>>(new Map());
  const [laste, setLaste] = useState<Set<string>>(new Set());
  const [borte, setBorte] = useState<Set<string>>(new Set());
  const [brudd, setBrudd] = useState<Brudd[]>([]);
  const [farge, setFarge] = useState<"ingen" | "innsats" | "grupper">("ingen");
  // Gruppefargene på pultene (25.11): plassnummer → farge, og navnene.
  const [pultfarge, setPultfarge] = useState<Map<number, string>>(new Map());
  const [gruppenavn, setGruppenavn] = useState<Map<string, string>>(new Map());
  const [pensel, setPensel] = useState(0);
  const [visk, setVisk] = useState(false);
  const maling = useRef<{ modus: string | null } | null>(null);
  const [visBilde, setVisBilde] = useState(false);
  // Avtaler (hard regel) og ønsker (myk), 26.7 og 26.13.
  const avt = useAvtaler(kart, "klassekart");
  // Et par som er klikket i lista over brudd: lyser opp i kartet en stund.
  const [uthev, setUthev] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (uthev.size === 0) return;
    const t = window.setTimeout(() => setUthev(new Set()), 4000);
    return () => window.clearTimeout(t);
  }, [uthev]);
  const [melding, setMelding] = useState<string | null>(null);
  const [lagret, setLagret] = useState(true);
  const [delMeny, setDelMeny] = useState<{ x: number; y: number } | null>(null);
  // Høyreklikk på en elev i kartet (33.7).
  const [plassmeny, setPlassmeny] = useState<{
    elevId: string;
    x: number;
    y: number;
  } | null>(null);
  const arkstabel = useArk();

  const [gruppesett, setGruppesett] = useState<Gruppesett[]>([]);
  const plasser = useMemo(() => plasserIRom(rom?.deler ?? []), [rom]);

  async function last() {
    const k = (await hentKart(skolearId)).find((x) => x.id === kartId);
    if (!k) return;
    void hentGruppesett(k.kildeType, k.kildeId).then(setGruppesett);
    const [r, e, g, h, pf] = await Promise.all([
      hentRom(),
      hentKildeElever(k.kildeType, k.kildeId, skolearId),
      hentRegler(k.kildeType, k.kildeId),
      hentOppsett(kartId, "plass"),
      hentPlassfarger(kartId),
    ]);
    setPultfarge(new Map(pf.map((x) => [x.plass, x.farge])));
    setGruppenavn(
      new Map(
        pf
          .filter((x) => x.gruppenavn)
          .map((x) => [x.farge, x.gruppenavn as string]),
      ),
    );
    const rommet = r.find((x) => x.id === k.romId) ?? null;
    setKart(k);
    lagretInnst.current = k.innstillinger;
    // Kartet åpner alltid «Fra elevene» (22.10) — fra øktkortet «Fra
    // kateteret». Det som er valgt sist, lagres ikke som utgangspunkt.
    setInnst({
      ...k.innstillinger,
      visning: "plasser",
      fraElevene: !fraKateteret.current,
    });
    setRom(rommet);
    setElever(e);
    setRegler(g);
    setHistorikk(h);

    // Start fra sist brukte plassering. Plasser som ikke finnes lenger, og
    // elever som ikke er i kilden lenger, faller bort. Nye elever får de
    // ledige plassene, forfra.
    const seter = plasserIRom(rommet?.deler ?? []);
    const finnes = new Set(seter.map((p) => p.nr));
    const iKilden = new Set(e.map((x) => x.id));
    const ny = new Map<string, number>();
    const las = new Set<string>();
    // Fra en økt: plasseringen som gjaldt den dagen. Er den eldre enn den
    // siste, vises den låst, slik den var.
    let kilde = h[0];
    const dato = oktDato.current;
    if (dato) {
      const da = gjeldendeOppsett(h, dato);
      if (da && da.id !== h[0]?.id) {
        kilde = da;
        setHistorisk(da);
      } else {
        setHistorisk(null);
        if (!da && h.length > 0)
          setMelding("Kartet var ikke tatt i bruk ennå den dagen");
      }
    }
    if (kilde)
      for (const rad of kilde.rader)
        if (rad.plass && finnes.has(rad.plass) && iKilden.has(rad.elevId)) {
          ny.set(rad.elevId, rad.plass);
          if (rad.last) las.add(rad.elevId);
        }
    if (h.length === 0) {
      setPlass(new Map());
      setLaste(new Set());
      stokk(e, seter, new Set(), new Map(), k.innstillinger, g, h);
      return;
    }
    const opptatt = new Set(ny.values());
    const ledige = seter.filter((p) => !opptatt.has(p.nr));
    // Nye elever får ledig plass — men ikke i en gammel plassering.
    if (kilde === h[0])
      for (const el of e)
        if (!ny.has(el.id) && ledige.length > 0)
          ny.set(el.id, ledige.shift()!.nr);
    setPlass(ny);
    setLaste(las);
  }

  useEffect(() => {
    void last();
  }, [kartId, skolearId]);

  // ------------------------------------------------- gruppefarger (25.11)

  const orden = gruppeorden(pultfarge);
  const navnFor = (f: string) =>
    gruppenavn.get(f) ?? `Gruppe ${orden.indexOf(f) + 1}`;

  function lagreFarger(pf: Map<number, string>, nv = gruppenavn) {
    void lagrePlassfarger(
      kartId,
      [...pf].map(([nr, f]) => ({
        plass: nr,
        farge: f,
        gruppenavn: nv.get(f) ?? null,
      })),
    );
  }

  /** Klikk en pult, eller dra over flere: maler, eller tar bort. */
  function mal(nr: number, start: boolean) {
    if (start)
      maling.current = {
        modus:
          visk || pultfarge.get(nr) === PULTFARGER[pensel]
            ? null
            : PULTFARGER[pensel],
      };
    const m = maling.current;
    if (!m) return;
    setPultfarge((pf) => {
      if ((pf.get(nr) ?? null) === m.modus) return pf;
      const ny = new Map(pf);
      if (m.modus) ny.set(nr, m.modus);
      else ny.delete(nr);
      return ny;
    });
  }
  useEffect(() => {
    const slutt = () => {
      if (!maling.current) return;
      maling.current = null;
      setPultfarge((pf) => {
        lagreFarger(pf);
        return pf;
      });
    };
    window.addEventListener("pointerup", slutt);
    return () => window.removeEventListener("pointerup", slutt);
  });
  const malPa = farge === "grupper" && !historisk;

  function fyll(par: boolean) {
    const pf = fyllPulter(plasser, par);
    setPultfarge(pf);
    setGruppenavn(new Map());
    lagreFarger(pf, new Map());
  }

  /** «Bruk som gruppesett»: elevene på de fargede plassene, som grupper. */
  async function brukSomGrupper() {
    const plassTil = new Map([...plass].map(([id, nr]) => [nr, id]));
    const rader = [...pultfarge]
      .filter(([nr]) => plassTil.has(nr))
      .map(([nr, f]) => ({
        elevId: plassTil.get(nr)!,
        gruppe: orden.indexOf(f),
        gruppenavn: navnFor(f),
      }));
    if (rader.length === 0) {
      setMelding("Ingen elever sitter på fargede pulter");
      return;
    }
    await lagreOppsett(kartId, "gruppe", rader);
    setMelding(`${orden.length} grupper er lagret som gruppesett`);
  }

  // Naboparene i rommet, og hvem som har sittet sammen før.
  const naboSett = useMemo(
    () => new Set(makkere(plasser).map(([a, b]) => `${a}|${b}`)),
    [plasser],
  );
  const sammen = useMemo(
    () =>
      sammenFor(
        historikk,
        (a, b) =>
          !!a.plass &&
          !!b.plass &&
          (naboSett.has(`${a.plass}|${b.plass}`) ||
            naboSett.has(`${b.plass}|${a.plass}`)),
      ),
    [historikk, naboSett],
  );

  function stokk(
    e = elever,
    seter = plasser,
    las = laste,
    naa = plass,
    i = innst,
    g = regler,
    h = historikk,
    /** et lagret gruppesett: hver gruppe sitter nær hverandre (41.4) */
    fraGrupper: string[][] | null = null,
  ) {
    if (!i) return;
    const tilstede = e.filter((x) => !borte.has(x.id));
    const lasteMap = new Map<string, number>();
    for (const id of las) {
      const nr = naa.get(id);
      if (nr) lasteMap.set(id, nr);
    }
    const naboer2 = new Set(makkere(seter).map(([a, b]) => `${a}|${b}`));
    const hist = sammenFor(
      h,
      (a, b) =>
        !!a.plass &&
        !!b.plass &&
        (naboer2.has(`${a.plass}|${b.plass}`) ||
          naboer2.has(`${b.plass}|${a.plass}`)),
    );
    const r = fordelPlasser({
      elever: tilstede,
      plasser: seter,
      laste: lasteMap,
      holdFra: g.map((x) => [x.elevA, x.elevB] as [string, string]),
      historikk: hist.vekt,
      modus: i.fordeling as Modus,
      bland: i.bland,
      unnga: i.unnga,
      frø: Math.floor(Math.random() * 2 ** 31),
      ...(() => {
        const r = avt.regler(tilstede);
        if (fraGrupper)
          for (const gr of fraGrupper)
            for (const a of gr)
              r.sammen.set(
                a,
                new Set([
                  ...(r.sammen.get(a) ?? []),
                  ...gr.filter((b) => b !== a),
                ]),
              );
        return r;
      })(),
    });
    setPlass(r.plass);
    setBrudd(r.brudd);
    setLagret(false);
  }

  function endreInnst(endring: Partial<Innstillinger>) {
    if (!innst) return;
    const ny = { ...innst, ...endring };
    setInnst(ny);
    // Kateter-visningen fra øktkortet lagres ikke; bare det læreren endret.
    const lagres = { ...(lagretInnst.current ?? innst), ...endring };
    lagretInnst.current = lagres;
    void endreKart(kartId, { innstillinger: lagres });
  }

  async function bruk(hvorfor?: string) {
    await lagreOppsett(
      kartId,
      "plass",
      [...plass].map(([elevId, nr]) => ({
        elevId,
        plass: nr,
        last: laste.has(elevId),
      })),
    );
    setHistorikk(await hentOppsett(kartId, "plass"));
    setLagret(true);
    setMelding(hvorfor ?? "Plasseringen er lagret");
    // Avtalene som ble holdt (samme bord), er brukt (26.13).
    const pult = (id: string) =>
      plasser.find((p) => p.nr === plass.get(id))?.pult;
    await avt.lagret((a, b) => !!pult(a) && pult(a) === pult(b));
  }

  // ------------------------------------------------------------ dele

  const tittel = kart ? `${kart.kildeNavn}${rom ? ` · ${rom.navn}` : ""}` : "";
  const svg = () =>
    kartSvg({
      tittel,
      deler: rom?.deler ?? [],
      plasser,
      plass,
      elever,
      fraElevene: innst?.fraElevene ?? false,
      // Gruppefargene kommer med når de vises; innsatsen aldri.
      plassfarger: farge === "grupper" ? pultfarge : undefined,
    });

  async function skrivUt(pdf = false) {
    if (!lagret) await bruk();
    await invoke("skriv_ut");
    if (pdf) setMelding("Velg «Lagre som PDF» i utskriftsdialogen");
  }

  async function kopierBilde() {
    try {
      const png = await svgSomPng(svg());
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": png }),
      ]);
      if (!lagret) await bruk("Kopiert som bilde, og lagret");
      else setMelding("Kopiert som bilde");
    } catch (e) {
      setMelding(`Fikk ikke kopiert: ${String(e)}`);
    }
  }

  async function lagrePng() {
    const png = new Uint8Array(await (await svgSomPng(svg())).arrayBuffer());
    const sti = await lagreFil({
      filnavn: `Klassekart ${tittel.replace(/[·/]/g, "-")}.png`,
      filternavn: "PNG",
      endelse: "png",
      innhold: png,
    });
    if (!sti) return;
    if (!lagret) await bruk(`Lagret ${filnavnAv(sti)}`);
    else setMelding(`Lagret ${filnavnAv(sti)}`);
  }

  async function kopierListe() {
    await navigator.clipboard.writeText(
      kartListe({ tittel, plasser, plass, elever }),
    );
    if (!lagret) await bruk("Kopiert som liste, og lagret");
    else setMelding("Kopiert som liste");
  }

  // ⌘R stokker, ⌘P skriver ut, ⌘C kopierer bildet, ⇧⌘E lagrer PDF.
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (!hovedtast(e)) return;
      // Gruppene har sine egne taster.
      if (innst?.visning === "grupper") return;
      const iFelt = (e.target as HTMLElement).closest?.(
        "input, textarea, select, [contenteditable]",
      );
      const k = e.key.toLowerCase();
      if (k === "r" && !e.shiftKey) {
        e.preventDefault();
        if (!historisk) stokk();
      } else if (k === "p" && !e.shiftKey) {
        e.preventDefault();
        void skrivUt();
      } else if (k === "e" && e.shiftKey) {
        e.preventDefault();
        void skrivUt(true);
      } else if (
        k === "c" &&
        !e.shiftKey &&
        !iFelt &&
        !window.getSelection()?.toString()
      ) {
        e.preventDefault();
        void kopierBilde();
      }
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  });

  useEffect(() => {
    if (!melding) return;
    const t = window.setTimeout(() => setMelding(null), 3500);
    return () => window.clearTimeout(t);
  }, [melding]);

  // ------------------------------------------------------------- å dra

  function flytt(elevId: string, til: number | "borte") {
    const fra = plass.get(elevId);
    const ny = new Map(plass);
    const nyBorte = new Set(borte);
    if (til === "borte") {
      ny.delete(elevId);
      nyBorte.add(elevId);
      const l = new Set(laste);
      l.delete(elevId);
      setLaste(l);
    } else {
      const der = [...plass].find(([, nr]) => nr === til)?.[0];
      nyBorte.delete(elevId);
      ny.set(elevId, til);
      if (der && der !== elevId) {
        if (fra) ny.set(der, fra);
        else {
          // Fra «ikke til stede»: den som satt der, får første ledige plass.
          ny.delete(der);
          const opptatt = new Set(ny.values());
          const ledig = plasser.find((p) => !opptatt.has(p.nr));
          if (ledig) ny.set(der, ledig.nr);
          else nyBorte.add(der);
        }
      }
    }
    setPlass(ny);
    setBorte(nyBorte);
    setLagret(false);
  }

  /** L, eller fra menyen: låst blir sittende når det stokkes. */
  function vekslLas(elevId: string) {
    if (!plass.has(elevId)) return;
    const l = new Set(laste);
    if (l.has(elevId)) l.delete(elevId);
    else l.add(elevId);
    setLaste(l);
    setLagret(false);
  }

  /** Gruppefargen på én pult fra menyen (25.11), eller ingen. */
  function settPultfarge(nr: number, f: string | null) {
    setPultfarge((pf) => {
      const ny = new Map(pf);
      if (f) ny.set(nr, f);
      else ny.delete(nr);
      lagreFarger(ny);
      return ny;
    });
  }

  /**
   * «Skal sitte med …» (26.13): en avtale som holdes neste gang det
   * stokkes, og fjernes når kartet brukes. Finnes bare for fag.
   */
  async function sittMed(elevId: string, medElevId: string) {
    if (kart?.kildeType !== "fag") return;
    const id = await leggTilAvtale({
      elevId,
      medElevId,
      skolearFagId: kart.kildeId,
      gjelder: "klassekart",
      kilde: "jeg",
    });
    const a = elevAv.get(elevId);
    const b = elevAv.get(medElevId);
    const tekst = `${a?.fornavn ?? "Eleven"} skal sitte med ${b?.fornavn ?? "eleven"} neste gang du stokker`;
    const angring = { tekst, angre: () => fjernAvtale(id) };
    leggTilAngring(angring);
    visToast(tekst, { angring });
  }

  // En elev dras til en annen plass, eller til «ikke til stede»
  // (useDraTil). Kortet følger pekeren, lander på plassen og byttes da.
  // Et trykk uten å dra låser eller låser opp. Esc glir tilbake.
  const {
    svev,
    begynn: begynnElev,
    hjorne,
  } = useDraTil<number | "borte">({
    finn: (under) => {
      const mal = under?.closest<HTMLElement>("[data-plass], [data-borte]");
      if (!mal) return null;
      return mal.dataset.borte !== undefined
        ? "borte"
        : Number(mal.dataset.plass);
    },
    land: (elevId, mal) => {
      const sel =
        mal === null
          ? `[data-kart-elev="${CSS.escape(elevId)}"]`
          : mal === "borte"
            ? "[data-borte]"
            : `[data-plass="${mal}"]`;
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return r ? { x: r.left, y: r.top } : undefined;
    },
    onSlipp: (elevId, mal) => flytt(elevId, mal),
    onKlikk: (elevId) => {
      // Et klikk: lås eller lås opp — bare for den som har en plass.
      if (!plass.has(elevId)) return;
      const l = new Set(laste);
      if (l.has(elevId)) l.delete(elevId);
      else l.add(elevId);
      setLaste(l);
      setLagret(false);
    },
  });
  const dra = svev
    ? {
        elevId: svev.id,
        flyttet: true,
        mal: typeof svev.mal === "number" ? svev.mal : null,
      }
    : null;

  // Forhåndsvisning (som i Økter): eleven som sitter der du sikter, tones
  // ned, og på plassen du drar fra tones den eleven inn.
  const fraPlass = dra?.flyttet ? plass.get(dra.elevId) : undefined;
  const malPlass =
    dra?.flyttet && dra.mal != null && dra.mal !== fraPlass ? dra.mal : null;
  const byttesMed =
    malPlass != null
      ? ([...plass].find(
          ([id, nr]) => nr === malPlass && id !== dra?.elevId,
        )?.[0] ?? null)
      : null;

  // ------------------------------------------------------------- tegne

  const flateRef = useRef<HTMLDivElement>(null);
  // Flaten kartet har: rommet skal fylle den, uten rulling (21.10).
  const [flate, setFlate] = useState({ b: 800, h: 600 });
  useEffect(() => {
    const el = flateRef.current;
    if (!el) return;
    const o = new ResizeObserver(() =>
      setFlate({ b: el.clientWidth, h: el.clientHeight }),
    );
    o.observe(el);
    return () => o.disconnect();
  }, [rom !== null]);

  if (!kart || !innst) return null;

  const ramme = romramme(rom?.deler ?? []);
  // Så stort det kan være, mens det fortsatt får plass i høyden og bredden.
  const skala = Math.min(
    1.6,
    Math.max(0.55, Math.min((flate.b - 8) / ramme.b, (flate.h - 8) / ramme.h)),
  );
  // Fra kateteret står tavla nederst, bak læreren; fra elevene øverst.
  const snu = (x: number, y: number, b = 0, h = 0) =>
    !innst.fraElevene
      ? {
          x: ramme.x + ramme.b - (x - ramme.x) - b,
          y: ramme.y + ramme.h - (y - ramme.y) - h,
        }
      : { x, y };
  const px = (x: number) => (x - ramme.x) * skala;
  const py = (y: number) => (y - ramme.y) * skala;

  const elevPa = new Map<number, Kartelev>();
  const elevAv = new Map(elever.map((e) => [e.id, e]));
  for (const [id, nr] of plass) {
    const e = elevAv.get(id);
    if (e) elevPa.set(nr, e);
  }
  const utenPlass = elever.filter((e) => !plass.has(e.id) && !borte.has(e.id));

  // Makkerparene slik kartet står nå — også etter bytter for hånd: hvem av
  // samme kjønn sitter sammen, og hvem har sittet sammen før (21.10).
  const paPlass = new Map([...plass].map(([id, nr]) => [nr, id]));
  const sittende = [...naboSett]
    .map((k) => k.split("|").map(Number))
    .map(([a, b]) => [paPlass.get(a), paPlass.get(b)])
    .filter((x): x is [string, string] => !!x[0] && !!x[1]);
  const sammeKjonn = innst.bland
    ? sittende.filter(([a, b]) => {
        const k = elevAv.get(a)?.kjonn;
        return !!k && k === elevAv.get(b)?.kjonn;
      })
    : [];
  // «Før»: plasseringen som vises, teller ikke med seg selv — den sist
  // brukte når kartet er lagret, eller den gamle som vises fra en økt.
  const erMakker = (x: { plass: number | null }, y: { plass: number | null }) =>
    naboSett.has(`${x.plass}|${y.plass}`) ||
    naboSett.has(`${y.plass}|${x.plass}`);
  const for_ = historisk
    ? sammenFor(
        historikk.filter((o) => o.tid < historisk.tid),
        erMakker,
      )
    : lagret
      ? sammenFor(historikk.slice(1), erMakker)
      : sammen;
  const satFor = innst.unnga
    ? sittende.filter(
        ([a, b]) =>
          (for_.ganger.get(a < b ? `${a}|${b}` : `${b}|${a}`) ?? 0) > 0,
      )
    : [];
  const oftest = [...sammen.ganger].sort((a, b) => b[1] - a[1])[0];
  const navnPa = (id: string) => {
    const e = elevAv.get(id);
    return e ? kortnavn(e) : "?";
  };

  return (
    <div className="flex min-h-0 flex-1">
      <IVerktoylinja>
        {kart.kildeType === "mentorgruppe" ? (
          <span className="h-2.5 w-2.5 rounded-full bg-aksent" />
        ) : (
          <Fagfirkant farge={kart.farge} storrelse={10} />
        )}
        <h2 className="text-[calc(15px*var(--tekst-skala))] font-semibold">
          {kart.kildeNavn}
        </h2>
        <span className="text-liten text-blekk-dempet">
          {rom?.navn ?? "Uten rom"}
        </span>
        {melding && (
          <span role="status" className="truncate text-liten text-aksent">
            {melding}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          <Bryter
            storrelse="liten"
            verdi={innst.fraElevene ? "elever" : "kateter"}
            settVerdi={(v) => endreInnst({ fraElevene: v === "elever" })}
            valg={[
              { id: "kateter", navn: "Fra kateteret" },
              { id: "elever", navn: "Fra elevene" },
            ]}
          />
          <button
            onClick={() => onRedigerRom(rom?.id ?? null)}
            className="flex h-8 items-center rounded-vanlig border border-linje-sterk bg-ark/70 px-3.5 text-brod hover:bg-ark"
          >
            {rom ? "Rediger rom" : "Tegn rom"}
          </button>
          <button
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setDelMeny(
                delMeny ? null : { x: r.right - 300, y: r.bottom + 6 },
              );
            }}
            className={`flex h-8 items-center gap-1.5 rounded-vanlig border border-linje-sterk px-3.5 text-brod hover:bg-ark ${delMeny ? "bg-flate" : "bg-ark/70"}`}
          >
            Del
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path
                d="M2 3.5l3 3 3-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
              />
            </svg>
          </button>
        </span>
      </IVerktoylinja>

      {plassmeny &&
        (() => {
          const id = plassmeny.elevId;
          const e = elevAv.get(id);
          const nr = plass.get(id);
          if (!e) return null;
          const andre = [...plass.keys()]
            .filter((x) => x !== id)
            .map((x) => elevAv.get(x))
            .filter((x): x is Kartelev => !!x)
            .sort((a, b) => a.fornavn.localeCompare(b.fornavn, "nb"));
          const navn = (x: Kartelev) => `${x.fornavn} ${x.etternavn}`;
          return (
            <Kontekstmeny
              x={plassmeny.x}
              y={plassmeny.y}
              tittel={navn(e)}
              onLukk={() => setPlassmeny(null)}
            >
              {!historisk && nr !== undefined && (
                <>
                  <Menyvalg
                    undermeny={andre.map((x) => (
                      <Menyvalg
                        key={x.id}
                        onKlikk={() => flytt(id, plass.get(x.id)!)}
                      >
                        {navn(x)}
                      </Menyvalg>
                    ))}
                  >
                    Bytt plass med
                  </Menyvalg>
                  <Menyvalg
                    tast="L"
                    hint="stokk hopper over"
                    onKlikk={() => vekslLas(id)}
                  >
                    {laste.has(id) ? "Lås opp plassen" : "Lås plassen"}
                  </Menyvalg>
                  <Menyvalg
                    tast="⌫"
                    hint="eleven står under Ikke til stede"
                    onKlikk={() => flytt(id, "borte")}
                  >
                    Gjør plassen tom
                  </Menyvalg>
                  <Menyskille />
                  <Menyvalg
                    undermeny={
                      <>
                        {PULTFARGER.map((f, i) => (
                          <Menyvalg
                            key={f}
                            farge={f}
                            onKlikk={() => {
                              settPultfarge(nr, f);
                              setFarge("grupper");
                            }}
                          >
                            {gruppenavn.get(f) ?? `Gruppe ${i + 1}`}
                          </Menyvalg>
                        ))}
                        <Menyskille />
                        <Menyvalg
                          farge=""
                          onKlikk={() => settPultfarge(nr, null)}
                        >
                          Ingen farge
                        </Menyvalg>
                      </>
                    }
                  >
                    Farge på gruppa
                  </Menyvalg>
                  {kart.kildeType === "fag" && (
                    <Menyvalg
                      hint="gjelder neste gang"
                      undermeny={andre.map((x) => (
                        <Menyvalg
                          key={x.id}
                          onKlikk={() => void sittMed(id, x.id)}
                        >
                          {navn(x)}
                        </Menyvalg>
                      ))}
                    >
                      Skal sitte med
                    </Menyvalg>
                  )}
                  <Menyskille />
                </>
              )}
              <Menyvalg tast="↵" onKlikk={() => arkstabel.apneElev(id)}>
                Åpne elevkort
              </Menyvalg>
            </Kontekstmeny>
          );
        })()}

      {delMeny && (
        <Kontekstmeny
          x={delMeny.x}
          y={delMeny.y}
          onLukk={() => setDelMeny(null)}
        >
          <Menyvalg onKlikk={() => void skrivUt()}>
            <Menylinje tast={visTast("⌘P")} under="A4 liggende, ett ark">
              Skriv ut…
            </Menylinje>
          </Menyvalg>
          <Menyvalg onKlikk={() => void skrivUt(true)}>
            <Menylinje tast={visTast("⇧⌘E")} under="Samme ark som utskriften">
              Lagre som PDF…
            </Menylinje>
          </Menyvalg>
          <Menyskille />
          <Menyvalg onKlikk={() => void kopierBilde()}>
            <Menylinje
              tast={visTast("⌘C")}
              under="PNG, lim rett inn i Teams eller OneNote"
            >
              Kopier som bilde
            </Menylinje>
          </Menyvalg>
          <Menyvalg onKlikk={() => void lagrePng()}>
            <Menylinje under="Til skjermen i klasserommet">
              Lagre som PNG…
            </Menylinje>
          </Menyvalg>
          {pultfarge.size > 0 && (
            <Menyvalg onKlikk={() => setVisBilde(true)}>
              <Menylinje under="Gruppene fra pultfargene, 1920 × 1080">
                Bilde til elevene …
              </Menylinje>
            </Menyvalg>
          )}
          <Menyvalg onKlikk={() => void kopierListe()}>
            <Menylinje under="Pult for pult, som tekst">
              Kopier som liste
            </Menylinje>
          </Menyvalg>
          <p className="mx-2 mb-1 mt-1.5 w-[268px] border-t border-linje-medium pt-2 text-[calc(11.5px*var(--tekst-skala))] leading-[1.45] text-blekk-dempet">
            Viser fornavn og første bokstav i etternavnet. Kjønn, innsats og
            bilder blir aldri med.
          </p>
        </Kontekstmeny>
      )}

      {visBilde && (
        <Gruppebilde
          kode={kart.kildeNavn}
          startOverskrift="Grupper"
          grupper={orden.map((f) => ({
            farge: f,
            elever: [...plass]
              .filter(([, nr]) => pultfarge.get(nr) === f)
              .sort((a, b) => a[1] - b[1])
              .map(([id]) => elevAv.get(id))
              .filter((e): e is Kartelev => !!e)
              .map((e) => ({ fornavn: e.fornavn, etternavn: e.etternavn })),
          }))}
          onLagret={() => brukSomGrupper()}
          onLukk={() => setVisBilde(false)}
        />
      )}

      {/* Papiret: bare navn, ingen bilder, farger eller kjønn. */}
      <style>
        {"@media print { @page { size: A4 landscape; margin: 10mm; } }"}
      </style>
      <div
        className="kunutskrift w-full [&>svg]:h-auto [&>svg]:max-h-[180mm] [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg() }}
      />

      <section
        aria-label="Klasserommet"
        className="ikkeutskrift flex min-w-0 flex-1 flex-col gap-3.5 pr-6"
      >
        {historisk && (
          <div className="flex items-center gap-3 rounded-xl bg-flate-svak px-3.5 py-2 text-[calc(13px*var(--tekst-skala))]">
            <span>
              Slik satt de{" "}
              {new Date(`${oktDato.current}T12:00:00`).toLocaleDateString(
                "nb-NO",
                { weekday: "long", day: "numeric", month: "long" },
              )}
              <span className="text-blekk-dempet">
                {" "}
                · kartet brukt{" "}
                {new Date(historisk.tid)
                  .toLocaleDateString("nb-NO", {
                    day: "numeric",
                    month: "numeric",
                  })
                  .replace(/\.$/, "")}
                {historisk.navn ? ` («${historisk.navn}»)` : ""}, låst
              </span>
            </span>
            <button
              onClick={() => {
                oktDato.current = null;
                setHistorisk(null);
                void last();
              }}
              className="ml-auto h-[28px] shrink-0 rounded-vanlig border border-linje-sterk bg-ark px-3 hover:bg-flate"
            >
              Vis gjeldende kart
            </button>
          </div>
        )}
        {/* Telleren, og hvem som står uten plass, der man ser om
            plassene går opp (kartleggingen, B). */}
        <p className="text-[calc(13px*var(--tekst-skala))] tabular-nums text-blekk-svak">
          {elever.length} elever, {plasser.length} plasser, {laste.size} låst
          {borte.size > 0 && `, ${borte.size} ikke til stede`}
          {utenPlass.length > 0 && (
            <span className="text-varsel">
              {". "}Uten plass: {utenPlass.map((e) => kortnavn(e)).join(", ")}
            </span>
          )}
        </p>
        <div
          ref={flateRef}
          className="flex min-h-0 flex-1 items-center justify-center overflow-auto"
        >
          {!rom ? (
            <div className="rounded-xl border border-dashed border-linje px-4 py-10 text-center text-brod text-blekk-dempet">
              <p>Kartet har ikke noe rom ennå.</p>
              <button
                onClick={() => onRedigerRom(null)}
                className="mt-3 text-aksent hover:underline"
              >
                Tegn rommet
              </button>
            </div>
          ) : (
            <div
              className="relative"
              style={{ width: ramme.b * skala, height: ramme.h * skala }}
            >
              {rom.deler
                .filter((d) => innenfor(d, ramme))
                .map((d) => {
                  const s = storrelse(d);
                  const p = snu(d.x, d.y, s.b, s.h);
                  const stil = {
                    left: px(p.x),
                    top: py(p.y),
                    width: s.b * skala,
                    height: s.h * skala,
                  };
                  if (DELER[d.type].plasser.length > 0)
                    return (
                      <div
                        key={d.id}
                        className="absolute rounded-[10px] bg-flate shadow-[inset_0_0_0_1px_var(--color-linje-medium)]"
                        style={stil}
                      />
                    );
                  if (d.type === "tavle")
                    return (
                      <div
                        key={d.id}
                        className="absolute flex items-center justify-center rounded-md bg-linje-medium text-[12px] text-blekk-dempet"
                        style={{ ...stil, minHeight: 24 }}
                      >
                        Tavla
                      </div>
                    );
                  if (d.type === "kateter")
                    return (
                      <div
                        key={d.id}
                        className="absolute flex items-center justify-center rounded-lg text-[12px] text-blekk-svak shadow-[inset_0_0_0_1.5px_var(--color-linje)]"
                        style={stil}
                      >
                        Kateter
                      </div>
                    );
                  if (d.type === "dor")
                    return (
                      <div
                        key={d.id}
                        className="absolute flex items-end text-[11px] text-blekk-svak"
                        style={stil}
                      >
                        Dør
                      </div>
                    );
                  return (
                    <div
                      key={d.id}
                      className="absolute"
                      style={{
                        ...stil,
                        background:
                          "repeating-linear-gradient(90deg, var(--color-linje) 0 12px, transparent 12px 18px)",
                        backgroundSize: "100% 4px",
                        backgroundRepeat: "no-repeat",
                        backgroundPosition: "center",
                      }}
                    />
                  );
                })}

              {/* De ledige plassene, og slippmål for dra. */}
              {plasser.map((p) => {
                const q = snu(p.x, p.y);
                const pf = malPa ? pultfarge.get(p.nr) : undefined;
                return (
                  <div
                    key={p.nr}
                    data-plass={p.nr}
                    onPointerDown={
                      malPa
                        ? (ev) => {
                            ev.preventDefault();
                            mal(p.nr, true);
                          }
                        : undefined
                    }
                    onPointerEnter={malPa ? () => mal(p.nr, false) : undefined}
                    className={`absolute flex items-center justify-center rounded-[7px] text-[12px] text-linje-sterk transition-shadow duration-150 ${
                      malPa ? "cursor-cell" : ""
                    } ${
                      malPlass === p.nr && !elevPa.has(p.nr)
                        ? "shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
                        : ""
                    }`}
                    style={{
                      left: px(q.x) - 48 * skala,
                      top: py(q.y) - 27 * skala,
                      width: 96 * skala,
                      height: 54 * skala,
                      ...(pf && {
                        background: `color-mix(in srgb, ${pf} 16%, transparent)`,
                        boxShadow: `inset 3px 0 0 ${pf}`,
                      }),
                    }}
                  >
                    {!elevPa.has(p.nr) && "Ledig"}
                  </div>
                );
              })}

              {/* Den som byttes, tonet inn på plassen du drar fra. */}
              {byttesMed &&
                fraPlass != null &&
                (() => {
                  const p = plasser.find((x) => x.nr === fraPlass);
                  const e = elevAv.get(byttesMed);
                  if (!p || !e) return null;
                  const q = snu(p.x, p.y);
                  return (
                    <div
                      key={`forhand-${byttesMed}`}
                      aria-hidden
                      className="dra-forhand pointer-events-none absolute z-[2] flex items-center gap-2 overflow-hidden rounded-[7px] bg-ark px-2 text-blekk-dempet shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
                      style={{
                        left: px(q.x) - 48 * skala,
                        top: py(q.y) - 27 * skala,
                        width: 96 * skala,
                        height: 54 * skala,
                      }}
                    >
                      {skala >= 0.9 && (
                        <Elevfoto elevId={byttesMed} storrelse={24} />
                      )}
                      <span className="flex min-w-0 flex-col leading-tight">
                        <span className="truncate text-[calc(13px*var(--tekst-skala))] font-medium">
                          {e.fornavn}
                        </span>
                        <span className="truncate text-[calc(11px*var(--tekst-skala))]">
                          {e.etternavn}
                        </span>
                      </span>
                    </div>
                  );
                })()}

              {/*
                Elevene, med nøkkel på eleven og ikke på plassen: stokkes
                kartet, glir hver elev fra der den satt til den nye plassen.
              */}
              {[...plass].map(([id, nr]) => {
                const e = elevAv.get(id);
                const p = plasser.find((x) => x.nr === nr);
                if (!e || !p) return null;
                const q = snu(p.x, p.y);
                const last = laste.has(id);
                const tone =
                  farge === "innsats" && e.harSkar
                    ? innsatsfarge(e.innsats)
                    : null;
                const pf = malPa ? pultfarge.get(nr) : undefined;
                return (
                  <button
                    key={id}
                    data-plass={nr}
                    title={`${e.fornavn} ${e.etternavn}${last ? " (låst)" : ""}`}
                    onPointerDown={(ev) => {
                      ev.preventDefault();
                      // ctrl-klikk er høyreklikk på Mac (33.1), ikke et trykk.
                      if (ev.ctrlKey) return;
                      // Fokus, så L, ⌫ og ↵ virker på plassen etterpå (33.7).
                      ev.currentTarget.focus({ preventScroll: true });
                      // Med gruppefarger maler et klikk pulten (25.11).
                      if (malPa) return mal(nr, true);
                      // En gammel plassering er dokumentasjon: den står.
                      if (historisk) return;
                      begynnElev(ev, id);
                    }}
                    data-kart-elev={id}
                    onPointerEnter={malPa ? () => mal(nr, false) : undefined}
                    onContextMenu={(ev) => {
                      ev.preventDefault();
                      setPlassmeny({
                        elevId: id,
                        x: ev.clientX,
                        y: ev.clientY,
                      });
                    }}
                    onKeyDown={(ev) => {
                      if (historisk) return;
                      if (ev.key.toLowerCase() === "l") vekslLas(id);
                      else if (ev.key === "Backspace" || ev.key === "Delete")
                        flytt(id, "borte");
                      else if (ev.key === "Enter") arkstabel.apneElev(id);
                      else return;
                      ev.preventDefault();
                    }}
                    className={`kartelev absolute flex cursor-grab items-center gap-2 overflow-hidden rounded-[7px] px-2 text-left transition-opacity duration-150 hover:bg-ark/70 ${
                      dra?.flyttet && dra.elevId === id
                        ? "opacity-30"
                        : byttesMed === id
                          ? "opacity-35"
                          : ""
                    }`}
                    style={{
                      left: px(q.x) - 48 * skala,
                      top: py(q.y) - 27 * skala,
                      width: 96 * skala,
                      height: 54 * skala,
                      // Pultene er hvite; en gruppe er en svak tone med tynn
                      // kant i gruppefargen, ingen strek (44.6).
                      background: pf
                        ? `color-mix(in srgb, ${pf} 12%, var(--color-ark))`
                        : tone
                          ? `color-mix(in srgb, ${tone} 12%, var(--color-ark))`
                          : "var(--color-ark)",
                      boxShadow: uthev.has(id)
                        ? "0 0 0 2.5px var(--color-aksent)"
                        : pf
                          ? `inset 0 0 0 1px ${pf}`
                          : last
                            ? "inset 0 0 0 1.5px var(--color-aksent)"
                            : undefined,
                      cursor: malPa ? "cell" : undefined,
                    }}
                  >
                    {skala >= 0.9 && (
                      <Elevfoto
                        elevId={id}
                        storrelse={24}
                        navn={`${e.fornavn} ${e.etternavn}`}
                      />
                    )}
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span className="truncate text-[calc(13px*var(--tekst-skala))] font-medium">
                        {e.fornavn}
                      </span>
                      <span className="truncate text-[calc(11px*var(--tekst-skala))] text-blekk-dempet">
                        {e.etternavn}
                      </span>
                    </span>
                    {last && (
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 16 16"
                        aria-label="Låst"
                        className="absolute right-1.5 top-1.5 text-aksent"
                      >
                        <rect
                          x="3"
                          y="7"
                          width="10"
                          height="7"
                          rx="1.5"
                          fill="currentColor"
                        />
                        <path
                          d="M5.5 7V5a2.5 2.5 0 015 0v2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                      </svg>
                    )}
                    {tone && (
                      <span
                        className="absolute bottom-1.5 right-2 h-2 w-2 rounded-full"
                        style={{ background: tone }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {/* Sett fra kateteret står tavla bak deg (44.6). */}
        {rom && innst && !innst.fraElevene && (
          <p className="-mt-1 text-center text-etikett text-blekk-svak">
            Tavle, du står her
          </p>
        )}
        <p className="flex items-center gap-3.5 text-[calc(12px*var(--tekst-skala))] text-blekk-svak">
          <span className="ml-auto">
            {malPa
              ? visk
                ? "Visker ut"
                : "Fargelegger: klikk eller dra over pultene"
              : "Klikk en plass for å låse eleven der, dra for å bytte"}
          </span>
        </p>
      </section>

      <aside
        aria-label="Fordeling"
        className="ikkeutskrift -my-2 -mr-2 flex w-[300px] shrink-0 flex-col overflow-auto border-l border-linje-medium bg-flate-svak px-5 pb-5 pt-1"
      >
        <Blokk tittel="Farge på pultene">
          <Bryter
            fyll
            storrelse="liten"
            verdi={farge}
            settVerdi={(v) => setFarge(v as "ingen" | "innsats" | "grupper")}
            valg={[
              { id: "ingen", navn: "Ingen" },
              { id: "innsats", navn: "Innsats" },
              { id: "grupper", navn: "Grupper" },
            ]}
          />
          <p className="mt-2 text-[calc(12px*var(--tekst-skala))] text-blekk-svak">
            {farge === "innsats"
              ? "Innsats = snitt av trafikklyset de siste 10 øktene. Vises bare for deg."
              : farge === "grupper"
                ? "Du bestemmer hvem som er sammen."
                : "Ingen farger på pultene."}
          </p>
        </Blokk>
        {malPa ? (
          <>
            <Blokk tittel="Pensel">
              <div className="flex flex-wrap items-center gap-1.5">
                {PULTFARGER.map((f, i) => (
                  <button
                    key={f}
                    onClick={() => {
                      setPensel(i);
                      setVisk(false);
                    }}
                    title={orden.includes(f) ? navnFor(f) : `Farge ${i + 1}`}
                    aria-pressed={!visk && pensel === i}
                    className="h-6 w-6 rounded-md"
                    style={{
                      background: f,
                      boxShadow:
                        !visk && pensel === i
                          ? "0 0 0 2px var(--color-ark), 0 0 0 3.5px var(--color-blekk)"
                          : undefined,
                    }}
                  />
                ))}
                <button
                  onClick={() => setVisk((v) => !v)}
                  aria-pressed={visk}
                  title="Visk ut"
                  className={`grid h-6 w-6 place-items-center rounded-md text-[12px] ${
                    visk
                      ? "bg-ark shadow-[inset_0_0_0_1.5px_var(--color-blekk)]"
                      : "bg-ark text-blekk-dempet shadow-[inset_0_0_0_1px_var(--color-linje)]"
                  }`}
                >
                  ⌫
                </button>
              </div>
              <p className="mt-2 text-[calc(12px*var(--tekst-skala))] text-blekk-svak">
                Klikk en pult for å fargelegge den, eller dra over flere. Klikk
                igjen for å ta bort.
              </p>
            </Blokk>
            <Blokk tittel="Fyll ut for meg">
              <div className="flex flex-col gap-1.5">
                <button
                  onClick={() => fyll(true)}
                  className="rounded-lg bg-ark px-2.5 py-2 text-left text-[calc(12.5px*var(--tekst-skala))] shadow-[inset_0_0_0_1px_var(--color-linje)] hover:bg-flate"
                >
                  To og to par · bordet foran og bak
                </button>
                <button
                  onClick={() => fyll(false)}
                  className="rounded-lg bg-ark px-2.5 py-2 text-left text-[calc(12.5px*var(--tekst-skala))] shadow-[inset_0_0_0_1px_var(--color-linje)] hover:bg-flate"
                >
                  Hvert bord sin gruppe
                </button>
              </div>
              <button
                onClick={() => {
                  setPultfarge(new Map());
                  lagreFarger(new Map());
                }}
                className="mt-2 text-[calc(12px*var(--tekst-skala))] text-blekk-dempet hover:text-feil"
              >
                Fjern alle farger
              </button>
            </Blokk>
            <Blokk tittel="Gruppene" siste>
              {orden.length === 0 && (
                <p className="text-[calc(12px*var(--tekst-skala))] text-blekk-svak">
                  Ingen farger ennå.
                </p>
              )}
              {orden.map((f) => {
                const n = [...plass.values()].filter(
                  (nr) => pultfarge.get(nr) === f,
                ).length;
                return (
                  <div key={f} className="flex items-center gap-2 py-1">
                    <span
                      className="h-3 w-3 shrink-0 rounded-[3px]"
                      style={{ background: f }}
                    />
                    <input
                      value={navnFor(f)}
                      aria-label="Gruppenavn"
                      onChange={(e) => {
                        const nv = new Map(gruppenavn).set(f, e.target.value);
                        setGruppenavn(nv);
                      }}
                      onBlur={() => lagreFarger(pultfarge)}
                      className="min-w-0 flex-1 rounded bg-transparent px-1 text-[calc(13px*var(--tekst-skala))] outline-none focus:bg-ark"
                    />
                    <span className="shrink-0 text-etikett tabular-nums text-blekk-svak">
                      {n} {n === 1 ? "elev" : "elever"}
                    </span>
                  </div>
                );
              })}
              <p className="mt-2 text-[calc(12px*var(--tekst-skala))] leading-normal text-blekk-svak">
                Fargen hører til pulten. Stokker du plassene, blir fargene
                stående, og elevene får nye grupper. Kommer med i utskrift og
                bilde, aldri innsatsen.
              </p>
              <button
                onClick={() => void brukSomGrupper()}
                disabled={orden.length === 0}
                className="mt-3 flex h-[32px] items-center rounded-vanlig border border-linje-sterk bg-ark px-3.5 text-brod hover:bg-flate disabled:opacity-50"
              >
                Bruk som gruppesett
              </button>
            </Blokk>
          </>
        ) : (
          <>
            <Blokk tittel="Fordel etter">
              <Bryter
                fyll
                storrelse="liten"
                verdi={innst.fordeling}
                settVerdi={(v) => endreInnst({ fordeling: v as Modus })}
                valg={[
                  { id: "tilfeldig", navn: "Tilfeldig" },
                  { id: "spre", navn: "Spre" },
                  { id: "samle", navn: "Samle" },
                ]}
              />
              <p className="mt-2 text-[calc(12.5px*var(--tekst-skala))] leading-normal text-blekk-dempet">
                {FORDELINGSTEKST[innst.fordeling]}
              </p>
            </Blokk>
            {gruppesett.length > 0 && !historisk && (
              <Blokk tittel="Start fra gruppene">
                <Velger
                  verdi=""
                  plassholder="Velg lagrede grupper"
                  settVerdi={(id) => {
                    const sett = gruppesett.find((x) => x.id === id);
                    if (sett)
                      stokk(
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        undefined,
                        sett.grupper,
                      );
                  }}
                  valg={gruppesett.map((x) => ({
                    verdi: x.id,
                    tekst: `${x.navn}, ${x.grupper.length} grupper`,
                  }))}
                />
                <p className="mt-2 text-[calc(12.5px*var(--tekst-skala))] leading-normal text-blekk-dempet">
                  Elevene i samme gruppe settes nær hverandre.
                </p>
              </Blokk>
            )}
            <Blokk>
              <Avkrysning
                verdi={innst.bland}
                sett={(v) => endreInnst({ bland: v })}
              >
                Bland jenter og gutter
              </Avkrysning>
              <div className="mt-2.5" />
              <Avkrysning
                verdi={innst.unnga}
                sett={(v) => endreInnst({ unnga: v })}
              >
                Unngå dem som har sittet sammen
              </Avkrysning>
              <p className="ml-[25px] mt-1.5 text-[calc(12px*var(--tekst-skala))] text-blekk-dempet">
                {oftest
                  ? `Oftest: ${oftest[0]
                      .split("|")
                      .map((id) => elevAv.get(id)?.fornavn ?? "?")
                      .join(
                        " og ",
                      )}, ${oftest[1]} ${oftest[1] === 1 ? "gang" : "ganger"}`
                  : "Ingen har sittet sammen ennå"}
              </p>
            </Blokk>
            <Blokk tittel="Sitter foran">
              <Foran
                elever={elever}
                navnPa={navnPa}
                onSett={async (id, pa) => {
                  await settForan(id, pa);
                  setElever((l) =>
                    l.map((e) => (e.id === id ? { ...e, foran: pa } : e)),
                  );
                }}
              />
            </Blokk>
            <Blokk tittel="Hold fra hverandre">
              <Regler
                regler={regler}
                elever={elever}
                navnPa={navnPa}
                onLeggTil={async (a, b) => {
                  await leggTilRegel(kart.kildeType, kart.kildeId, a, b);
                  setRegler(await hentRegler(kart.kildeType, kart.kildeId));
                }}
                onSlett={async (id) => {
                  await slettRegel(id);
                  setRegler(await hentRegler(kart.kildeType, kart.kildeId));
                }}
              />
            </Blokk>
            <Blokk tittel="Ikke til stede i dag" siste>
              <div
                data-borte
                className={`flex min-h-11 flex-wrap items-center gap-2 rounded-lg px-2.5 py-2 shadow-[inset_0_0_0_1.5px_var(--color-linje-medium)] ${
                  dra?.flyttet ? "bg-valgt/40" : ""
                }`}
              >
                {[...borte].map((id) => {
                  const e = elevAv.get(id);
                  if (!e) return null;
                  return (
                    <span
                      key={id}
                      data-kart-elev={id}
                      onPointerDown={(ev) => {
                        ev.preventDefault();
                        if (historisk) return;
                        begynnElev(ev, id);
                      }}
                      className="inline-flex h-[26px] cursor-grab items-center gap-1.5 rounded-vanlig bg-flate pl-1 pr-2.5 text-[calc(13px*var(--tekst-skala))]"
                    >
                      <Elevfoto elevId={id} storrelse={20} />
                      {e.fornavn}
                    </span>
                  );
                })}
                {borte.size === 0 && (
                  <span className="text-[calc(13px*var(--tekst-skala))] text-blekk-svak">
                    Dra en elev hit
                  </span>
                )}
              </div>
            </Blokk>

            <div className="mt-auto flex flex-col gap-2 pt-4">
              {[
                {
                  par: sammeKjonn,
                  tekst: (n: number) =>
                    `${n} ${n === 1 ? "par" : "par"} av samme kjønn sitter sammen:`,
                },
                {
                  par: satFor,
                  tekst: (n: number) =>
                    `${n} ${n === 1 ? "par" : "par"} har sittet sammen før:`,
                },
              ]
                .filter((x) => x.par.length > 0)
                .map((x, i) => (
                  <p
                    key={`p${i}`}
                    className="text-[calc(12px*var(--tekst-skala))] leading-normal text-varsel"
                  >
                    {x.tekst(x.par.length)}{" "}
                    {x.par.map(([a, b], j) => (
                      <span key={`${a}-${b}`}>
                        {j > 0 && " · "}
                        <button
                          onClick={() => setUthev(new Set([a, b]))}
                          title="Vis dem i kartet"
                          className="underline decoration-dotted underline-offset-2 hover:text-blekk"
                        >
                          {navnPa(a)} og {navnPa(b)}
                        </button>
                      </span>
                    ))}
                  </p>
                ))}
              {brudd
                .filter(
                  (b) =>
                    b.regel !== "plass" &&
                    b.regel !== "bland" &&
                    b.regel !== "unnga",
                )
                .map((b, i) => (
                  <p
                    key={i}
                    className="text-[calc(12px*var(--tekst-skala))] text-varsel"
                  >
                    {b.regel === "foran"
                      ? `${navnPa(b.tekst)} fikk ikke plass foran.`
                      : b.regel === "hold"
                        ? `${b.tekst
                            .split("|")
                            .map(navnPa)
                            .join(" og ")} sitter sammen, og begge er låst.`
                        : b.regel === "maa"
                          ? `📌 ${b.tekst
                              .split("|")
                              .map(navnPa)
                              .join(" og ")} fikk ikke samme bord.`
                          : b.tekst}
                  </p>
                ))}
              <Avtalelinje
                antall={avt.avtaler.length}
                ikkeMed={avt
                  .ikkeMed(elever.filter((e) => !borte.has(e.id)))
                  .map((a) => [a.elevId, a.medElevId] as [string, string])}
                hopp={avt.hopp}
                onHopp={avt.setHopp}
                navnPa={navnPa}
              />
              <button
                onClick={() => stokk()}
                disabled={!!historisk}
                className="flex h-[38px] items-center justify-center gap-2 rounded-full bg-aksent text-[calc(14px*var(--tekst-skala))] font-medium text-ark hover:bg-aksent-mork disabled:opacity-40"
              >
                Stokk på nytt
                <span className="text-[11px] opacity-65">{visTast("⌘R")}</span>
              </button>
              <button
                onClick={() => void bruk()}
                disabled={lagret}
                className="flex h-[34px] items-center justify-center rounded-full border border-linje-sterk bg-ark text-brod hover:bg-flate disabled:border-transparent disabled:bg-transparent disabled:text-blekk-svak"
              >
                {historisk
                  ? `Viser plasseringen brukt ${tidspunkt(historisk.tid)}`
                  : lagret
                    ? historikk[0]
                      ? `Brukt ${tidspunkt(historikk[0].tid)}`
                      : "Ikke brukt ennå"
                    : "Bruk"}
              </button>
              <p className="text-center text-[calc(12px*var(--tekst-skala))] tabular-nums text-blekk-dempet">
                {laste.size === 0
                  ? "Ingen er låst"
                  : `${laste.size} låste ${laste.size === 1 ? "elev blir" : "elever blir"} sittende`}
              </p>
            </div>
          </>
        )}
      </aside>

      {svev && (
        <div
          className={`dra-svev flex items-center gap-2 overflow-hidden rounded-[7px] px-2 text-brod font-medium ${
            svev.lander ? "dra-lander" : ""
          }`}
          style={{ ...hjorne(svev), width: svev.b, height: svev.h }}
        >
          <Elevfoto elevId={svev.id} storrelse={22} />
          <span className="truncate">{elevAv.get(svev.id)?.fornavn}</span>
        </div>
      )}
    </div>
  );
}

export const FORDELINGSTEKST: Record<Modus, string> = {
  tilfeldig: "Ren tilfeldighet, med reglene under.",
  spre: "Elever med lav innsats sitter ved siden av noen med høy.",
  samle: "Elever med lav innsats samles foran, nær kateteret.",
};

/** Trafikklysfargen til et innsatssnitt. */
export function innsatsfarge(v: number): string {
  return v >= 0.75
    ? "var(--color-lys-gronn)"
    : v >= 0.4
      ? "var(--color-lys-gul)"
      : "var(--color-lys-rod)";
}

/** «i dag 10.12», «6.10» */
function tidspunkt(iso: string): string {
  const d = new Date(iso);
  const idag = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return d.toDateString() === idag.toDateString()
    ? `i dag ${p(d.getHours())}.${p(d.getMinutes())}`
    : `${d.getDate()}.${d.getMonth() + 1}`;
}

export function Blokk({
  tittel,
  siste,
  children,
}: {
  tittel?: string;
  siste?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`py-3.5 ${siste ? "" : "border-b border-linje-medium"}`}>
      {tittel && (
        <h3 className="mb-2 text-[calc(13px*var(--tekst-skala))] font-semibold">
          {tittel}
        </h3>
      )}
      {children}
    </div>
  );
}

export function Avkrysning({
  verdi,
  sett,
  children,
}: {
  verdi: boolean;
  sett: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-[calc(13.5px*var(--tekst-skala))]">
      <input
        type="checkbox"
        checked={verdi}
        onChange={(e) => sett(e.target.checked)}
        className="m-0 h-[15px] w-[15px] accent-[var(--color-aksent)]"
      />
      {children}
    </label>
  );
}

/**
 * «Sitter foran» (31.1): elevene som alltid skal ha plass i de to fremste
 * radene, som chips, og «+ Legg til». Gjelder eleven i alle kart. Bare at
 * eleven skal sitte foran, aldri hvorfor.
 */
function Foran({
  elever,
  navnPa,
  onSett,
}: {
  elever: Kartelev[];
  navnPa: (id: string) => string;
  onSett: (id: string, pa: boolean) => Promise<void>;
}) {
  const [velger, setVelger] = useState(false);
  const foran = elever.filter((e) => e.foran);
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {foran.map((e) => (
          <span
            key={e.id}
            className="inline-flex h-[26px] items-center gap-1.5 rounded-vanlig bg-flate px-2.5 text-[calc(12.5px*var(--tekst-skala))]"
          >
            {navnPa(e.id)}
            <button
              aria-label={`${e.fornavn} trenger ikke sitte foran`}
              onClick={() => void onSett(e.id, false)}
              className="text-blekk-svak hover:text-feil"
            >
              ×
            </button>
          </span>
        ))}
        {velger ? (
          <span className="w-full">
            <Velger
              verdi=""
              settVerdi={(id) => {
                setVelger(false);
                if (id) void onSett(id, true);
              }}
              variant="liten"
              bredde="w-full"
              etikett="Elev"
              plassholder="Velg elev"
              valg={elever
                .filter((e) => !e.foran)
                .map((e) => ({
                  verdi: e.id,
                  tekst: `${e.fornavn} ${e.etternavn}`,
                }))}
            />
          </span>
        ) : (
          <button
            onClick={() => setVelger(true)}
            className="inline-flex h-[26px] items-center rounded-vanlig px-2.5 text-[calc(12.5px*var(--tekst-skala))] text-blekk-dempet shadow-[inset_0_0_0_1px_var(--color-linje)] hover:text-blekk"
          >
            + Legg til
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[calc(12px*var(--tekst-skala))] text-blekk-dempet">
        Alltid i de to fremste radene, i alle kart. Skriv ikke hvorfor.
      </p>
    </div>
  );
}

/** «Hold fra hverandre»: parene som chips, og «+ Legg til» med to valg. */
export function Regler({
  regler,
  elever,
  navnPa,
  onLeggTil,
  onSlett,
}: {
  regler: Elevregel[];
  elever: Kartelev[];
  navnPa: (id: string) => string;
  onLeggTil: (a: string, b: string) => Promise<void>;
  onSlett: (id: string) => Promise<void>;
}) {
  const [ny, setNy] = useState<{ a: string; b: string } | null>(null);
  const valg = (verdi: string, sett: (v: string) => void, ikke: string) => (
    <Velger
      verdi={verdi}
      settVerdi={sett}
      variant="liten"
      bredde="min-w-0 flex-1"
      etikett="Elev"
      plassholder="Velg elev"
      valg={elever
        .filter((e) => e.id !== ikke)
        .map((e) => ({ verdi: e.id, tekst: `${e.fornavn} ${e.etternavn}` }))}
    />
  );
  return (
    <div className="flex flex-wrap gap-1.5">
      {regler.map((r) => (
        <span
          key={r.id}
          className="group inline-flex h-[26px] items-center gap-1.5 rounded-vanlig bg-flate px-2.5 text-[calc(12.5px*var(--tekst-skala))]"
        >
          {navnPa(r.elevA)} <span className="text-blekk-svak">⟷</span>{" "}
          {navnPa(r.elevB)}
          <button
            aria-label="Fjern regelen"
            onClick={() => void onSlett(r.id)}
            className="text-blekk-svak hover:text-feil"
          >
            ×
          </button>
        </span>
      ))}
      {ny ? (
        <div className="mt-1 flex w-full flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            {valg(ny.a, (a) => setNy({ ...ny, a }), ny.b)}
            <span className="text-blekk-svak">⟷</span>
            {valg(ny.b, (b) => setNy({ ...ny, b }), ny.a)}
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              onClick={() => setNy(null)}
              className="h-7 rounded-vanlig px-3 text-liten text-blekk-dempet hover:bg-flate"
            >
              Avbryt
            </button>
            <button
              disabled={!ny.a || !ny.b}
              onClick={async () => {
                await onLeggTil(ny.a, ny.b);
                setNy(null);
              }}
              className="h-7 rounded-vanlig bg-aksent px-3 text-liten font-medium text-ark disabled:opacity-40"
            >
              Legg til
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setNy({ a: "", b: "" })}
          className="inline-flex h-[26px] items-center rounded-vanlig px-2.5 text-[calc(12.5px*var(--tekst-skala))] text-blekk-dempet shadow-[inset_0_0_0_1px_var(--color-linje)] hover:text-blekk"
        >
          + Legg til
        </button>
      )}
    </div>
  );
}
