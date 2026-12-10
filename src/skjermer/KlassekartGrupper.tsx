import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { invoke } from "@tauri-apps/api/core";
import {
  hentOppsett,
  lagreOppsett,
  navngiOppsett,
  sammenFor,
  slettOppsett,
  type Elevregel,
  type Innstillinger,
  type Kart,
  type Kartelev,
  type Oppsett,
} from "../data/klassekart";
import {
  fordelGrupper,
  gruppestorrelser,
  type Brudd,
  type Modus,
} from "../data/fordeling";
import { kortnavn } from "../data/karttegning";
import { IVerktoylinja } from "../ui/Verktoylinje";
import { Bryter, Kontekstmeny, Menyvalg } from "../ui/felles";
import { Tastestripe, Tasthint } from "../ui/Tastestripe";
import { useDraTil } from "../ui/dra";
import { Elevfoto } from "../ui/Elevfoto";
import { Avkrysning, innsatsfarge } from "./KlassekartKart";
import { hovedtast, tast as visTast } from "../ui/taster";
import { PULTFARGER } from "../data/pultfarger";
import { Avtalelinje, useAvtaler } from "./Avtaler";
import {
  Gruppebilde,
  somSett,
  useNavnevalg,
  type Bildegruppe,
} from "./Gruppebilde";
import { gruppeTeams, type Navnevalg } from "../data/gruppebilde";

/**
 * Klassekartet — Grupper (SPEC §4.11, lerretet «KlassekartGrupper»).
 *
 * Antall grupper med − og +; størrelsen regnes ut («á 4–5»), og går det
 * ikke opp, blir noen én større. Gruppene er kort med svak farge og nummer,
 * og navnet kan skrives om. Elever dras mellom gruppene. Kopier til Teams og
 * Skriv ut lagrer gruppesettet, som blir historikken «Unngå samme grupper
 * som sist» regner på.
 */
/** Hvor lenge navnet bruker på å lande når det slippes (ms). */

/** Et lagret gruppesett for en annen klasse eller et annet fag (25.7). */
export type AnnetSett = {
  kilde: string;
  kildeNavn: string;
  farge: string | null;
  oppsett: Oppsett;
};

export function KlassekartGrupper({
  kart,
  innst,
  elever: alle,
  borte,
  regler,
  andreSett,
  startOppsett,
  onApneAnnet,
  onEndreInnst,
  kildevelger,
}: {
  kart: Kart;
  innst: Innstillinger;
  elever: Kartelev[];
  /** borte i dag (25.5): med «Bare de som er her» er de ikke med */
  borte: Set<string>;
  regler: Elevregel[];
  /** settene for de andre kildene, under kildens egne i «Lagrede grupper» */
  andreSett: AnnetSett[];
  /** et lagret sett som skal vises i stedet for det siste */
  startOppsett?: string | null;
  onApneAnnet: (kilde: string, oppsettId: string) => void;
  onEndreInnst: (endring: Partial<Innstillinger>) => void;
  /** chipene for klasse/fag, til venstre i linja med Stokk */
  kildevelger?: ReactNode;
}) {
  const bareHer = innst.bareHer !== false;
  const elever = bareHer ? alle.filter((e) => !borte.has(e.id)) : alle;
  const borteNa = bareHer ? alle.filter((e) => borte.has(e.id)) : [];
  const [grupper, setGrupper] = useState<string[][]>([]);
  const [navn, setNavn] = useState<(string | null)[]>([]);
  const [historikk, setHistorikk] = useState<Oppsett[]>([]);
  const [brudd, setBrudd] = useState<Brudd[]>([]);
  const [lagret, setLagret] = useState(true);
  const [melding, setMelding] = useState<string | null>(null);
  // Navnet på gruppesettet, og hvilket lagret sett som vises (null = nytt).
  const [settNavn, setSettNavn] = useState("");
  const [aktivt, setAktivt] = useState<string | null>(null);
  const [visTidligere, setVisTidligere] = useState(false);
  const [visBilde, setVisBilde] = useState(false);
  const [delMeny, setDelMeny] = useState<{ x: number; y: number } | null>(null);
  // «Vis siste skår» er av som standard (41.4), og aldri på bildet.
  const [visSkar, setVisSkar] = useState(false);
  // Avtaler (hard regel) og ønsker (myk), 26.7 og 26.13.
  const avt = useAvtaler(kart, "grupper");
  const [valg, setValg] = useNavnevalg();
  // Det som ble kopiert til Teams, vist under knappen (25.10).
  const [kopiert, setKopiert] = useState(false);
  const teamsKnapp = useRef<HTMLButtonElement>(null);
  const [teamsPos, setTeamsPos] = useState({ top: 0, right: 0 });
  const tidligereKnapp = useRef<HTMLButtonElement>(null);
  const [tidligerePos, setTidligerePos] = useState({ top: 0, right: 0 });
  useLayoutEffect(() => {
    const r = tidligereKnapp.current?.getBoundingClientRect();
    if (visTidligere && r)
      setTidligerePos({
        top: r.bottom + 6,
        right: window.innerWidth - r.right,
      });
  }, [visTidligere]);

  const elevAv = new Map(alle.map((e) => [e.id, e]));
  // Antall grupper, eller hvor mange per gruppe (25.4).
  const per = innst.perGruppe ?? null;
  const antall =
    per !== null
      ? Math.max(1, Math.round(elever.length / Math.max(1, per)))
      : Math.max(1, Math.min(innst.antallGrupper, elever.length || 1));
  // Det som vises: gruppene på skjermen (et lagret sett kan ha et annet
  // antall enn innstillingen), ellers det innstillingen gir.
  const vist = grupper.filter((g) => g.length > 0).map((g) => g.length);
  const storrelser =
    vist.length > 0 ? vist : gruppestorrelser(elever.length, antall);
  const minst = Math.min(...storrelser);
  const storst = Math.max(...storrelser);

  /** Viser et lagret gruppesett, med de elevene som fortsatt er med. */
  function visOppsett(o: Oppsett) {
    const iKilden = new Set(alle.map((e) => e.id));
    const n = Math.max(...o.rader.map((r) => r.gruppe ?? 0)) + 1;
    const gr: string[][] = Array.from({ length: n }, () => []);
    const nv: (string | null)[] = Array(n).fill(null);
    for (const r of o.rader)
      if (r.gruppe !== null && iKilden.has(r.elevId)) {
        gr[r.gruppe].push(r.elevId);
        nv[r.gruppe] = r.gruppenavn;
      }
    // Nye elever i den minste gruppa.
    const med = new Set(gr.flat());
    for (const e of elever)
      if (!med.has(e.id))
        gr.reduce((a, b) => (b.length < a.length ? b : a)).push(e.id);
    husk();
    setGrupper(gr);
    setNavn(nv);
    setBrudd([]);
    setAktivt(o.id);
    setSettNavn(o.navn ?? "");
    setLagret(true);
  }

  useEffect(() => {
    void (async () => {
      const h = await hentOppsett(kart.id, "gruppe");
      setHistorikk(h);
      // Start fra settet som ble valgt, eller sist brukte.
      const start = h.find((o) => o.id === startOppsett) ?? h[0];
      if (start) visOppsett(start);
      else stokk(h);
    })();
    // Bare når kartet byttes: ikke når elevene lastes på nytt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kart.id, startOppsett, alle.length]);

  /*
   * FLIP (25.6): når gruppene stokkes eller antallet endres, glir hvert
   * navn rolig fra der det sto til den nye plassen (420 ms, ingen sprett).
   */
  const foer = useRef<Map<string, DOMRect> | null>(null);
  function husk() {
    const m = new Map<string, DOMRect>();
    document
      .querySelectorAll<HTMLElement>("[data-elev-rad]")
      .forEach((el) => m.set(el.dataset.elevRad!, el.getBoundingClientRect()));
    foer.current = m;
  }
  useLayoutEffect(() => {
    const m = foer.current;
    foer.current = null;
    // Første visning (ingenting å flytte fra): ingen animasjon.
    if (!m || m.size === 0) return;
    if (document.documentElement.dataset.bevegelse === "av") return;
    document.querySelectorAll<HTMLElement>("[data-elev-rad]").forEach((el) => {
      const a = m.get(el.dataset.elevRad!);
      const b = el.getBoundingClientRect();
      if (!a) {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
        return;
      }
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (dx || dy)
        el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
          { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" },
        );
    });
  }, [grupper]);

  function stokk(h = historikk, n = antall, med = elever) {
    husk();
    const hist = sammenFor(
      h,
      (a, b) => a.gruppe !== null && a.gruppe === b.gruppe,
    );
    const r = fordelGrupper({
      elever: med,
      antall: n,
      laste: new Map(),
      holdFra: regler.map((x) => [x.elevA, x.elevB] as [string, string]),
      historikk: hist.vekt,
      modus: innst.fordeling as Modus,
      bland: innst.bland,
      unnga: innst.unnga,
      frø: Math.floor(Math.random() * 2 ** 31),
      // «Prøv å sette sammen» (26.3) og ønskene (26.7), som myk regel;
      // avtalene (26.13) som hard.
      sammen: (() => {
        const r = avt.regler(med);
        for (const [id, m] of Object.entries(innst.settSammen ?? {}))
          r.sammen.set(id, new Set([...(r.sammen.get(id) ?? []), ...m]));
        return r.sammen;
      })(),
      maa: avt.regler(med).maa,
    });
    setGrupper(r.grupper);
    setNavn((nv) => r.grupper.map((_, i) => nv[i] ?? null));
    setBrudd(r.brudd);
    setLagret(false);
    setAktivt(null);
    setSettNavn("");
  }

  /** − / +: antall grupper, eller elever per gruppe. */
  function endreTall(d: number) {
    if (per !== null) {
      const ny = Math.max(2, Math.min(elever.length, per + d));
      if (ny === per) return;
      onEndreInnst({ perGruppe: ny });
      stokk(historikk, Math.max(1, Math.round(elever.length / ny)));
    } else {
      const maks = Math.max(1, Math.floor(elever.length / 2));
      const ny = Math.max(1, Math.min(maks, storrelser.length + d));
      if (ny === storrelser.length) return;
      onEndreInnst({ antallGrupper: ny });
      stokk(historikk, ny);
    }
  }

  function settBareHer(pa: boolean) {
    onEndreInnst({ bareHer: pa });
    stokk(historikk, antall, pa ? alle.filter((e) => !borte.has(e.id)) : alle);
  }

  async function bruk(hvorfor?: string) {
    const id = await lagreOppsett(
      kart.id,
      "gruppe",
      grupper.flatMap((g, i) =>
        g.map((elevId) => ({ elevId, gruppe: i, gruppenavn: navn[i] ?? null })),
      ),
      settNavn,
    );
    setHistorikk(await hentOppsett(kart.id, "gruppe"));
    setAktivt(id);
    // Avtalene som ble holdt, er brukt (26.13).
    await avt.lagret((a, b) =>
      grupper.some((g) => g.includes(a) && g.includes(b)),
    );
    setLagret(true);
    // Ønskene fra elevkortet gjaldt «neste gang»; nå er den brukt.
    if (Object.keys(innst.settSammen ?? {}).length > 0)
      onEndreInnst({ settSammen: {} });
    setMelding(
      hvorfor ??
        (settNavn.trim()
          ? `«${settNavn.trim()}» er lagret`
          : "Gruppene er lagret"),
    );
  }

  /** Nytt navn på settet som vises, når det alt er lagret. */
  async function navngi() {
    if (!lagret || !aktivt) return;
    const o = historikk.find((x) => x.id === aktivt);
    if ((o?.navn ?? "") === settNavn.trim()) return;
    await navngiOppsett(aktivt, settNavn);
    setHistorikk(await hentOppsett(kart.id, "gruppe"));
  }

  async function slettSett(o: Oppsett) {
    await slettOppsett(o.id);
    const h = await hentOppsett(kart.id, "gruppe");
    setHistorikk(h);
    if (o.id === aktivt) {
      setAktivt(null);
      setLagret(false);
    }
    setMelding(`${o.navn ? `«${o.navn}»` : "Gruppesettet"} er slettet`);
  }

  /** Gruppene slik bildet og Teams får dem: farge og navn, ikke mer. */
  const bildegrupper = (): Bildegruppe[] =>
    grupper.map((g, i) => ({
      farge: GRUPPEFARGER[i % GRUPPEFARGER.length],
      elever: g
        .map((id) => elevAv.get(id))
        .filter((e): e is Kartelev => !!e)
        .map((e) => ({ fornavn: e.fornavn, etternavn: e.etternavn })),
    }));
  const teamsSett = (v: Navnevalg = valg) =>
    somSett(settNavn.trim() || kart.kildeNavn, bildegrupper(), v);

  /** Som tidsplanen i Samtaler: tabell i Teams, ren tekst andre steder. */
  async function teams(v: Navnevalg = valg) {
    const { html, tekst } = gruppeTeams(teamsSett(v));
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([tekst], { type: "text/plain" }),
      }),
    ]);
    const r = teamsKnapp.current?.getBoundingClientRect();
    if (r)
      setTeamsPos({ top: r.bottom + 6, right: window.innerWidth - r.right });
    setKopiert(true);
    if (!lagret) await bruk("Kopiert til Teams, og lagret");
  }

  async function skrivUt() {
    if (!lagret) await bruk();
    await invoke("skriv_ut");
  }

  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if (!hovedtast(e)) return;
      const k = e.key.toLowerCase();
      if (k === "r" && !e.shiftKey) {
        e.preventDefault();
        stokk();
      } else if (k === "p" && !e.shiftKey) {
        e.preventDefault();
        void skrivUt();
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

  // Et navn dras over i en annen gruppe (useDraTil). Ved slipp glir det
  // rolig ned på plassen sin — den nye i gruppa, eller tilbake der det kom
  // fra — og først da oppdateres gruppene. Esc glir tilbake.
  const {
    svev,
    begynn: begynnNavn,
    hjorne,
  } = useDraTil<number>({
    finn: (under) => {
      const over = under?.closest<HTMLElement>("[data-gruppe]");
      return over ? Number(over.dataset.gruppe) : null;
    },
    land: (elevId, mal) => {
      const plass =
        (mal !== null &&
          document.querySelector<HTMLElement>("[data-gruppe-plass]")) ||
        document.querySelector<HTMLElement>(
          `[data-elev-rad="${CSS.escape(elevId)}"]`,
        );
      const r = plass?.getBoundingClientRect();
      return r ? { x: r.left, y: r.top } : undefined;
    },
    onSlipp: (elevId, til) => {
      if (grupper[til]?.includes(elevId)) return;
      setGrupper((gr) => {
        const ny = gr.map((g) => g.filter((x) => x !== elevId));
        ny[til].push(elevId);
        return ny;
      });
      setLagret(false);
    },
  });
  const dra = svev
    ? { elevId: svev.id, flyttet: true, mal: svev.mal, lander: svev.lander }
    : null;

  const navnPa = (id: string) => {
    const e = elevAv.get(id);
    return e ? kortnavn(e) : "?";
  };

  // Ikke til stede, men ikke tatt med likevel eller dratt inn (41.4).
  const iGruppa = new Set(grupper.flat());
  const ikkeMed = borteNa.filter((e) => !iGruppa.has(e.id));

  /** «Ta med likevel»: i den minste gruppa. */
  function taMed(id: string) {
    husk();
    setGrupper((gr) => {
      const ny = gr.map((g) => [...g]);
      if (ny.length === 0) return [[id]];
      ny.reduce((a, b) => (b.length < a.length ? b : a)).push(id);
      return ny;
    });
    setLagret(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/*
        Én hovedknapp (41.4, lerretet UnslopGrupper): Stokk. Lagrede grupper
        og Del (Kopier til Teams, Bilde til elevene, Skriv ut) er menyer.
      */}
      <IVerktoylinja>
        {melding && (
          <span role="status" className="truncate text-liten text-aksent">
            {melding}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-1">
          <button
            ref={tidligereKnapp}
            onClick={() => setVisTidligere((v) => !v)}
            disabled={historikk.length + andreSett.length === 0}
            className="flex h-9 items-center gap-1.5 rounded-vanlig px-3 text-brod text-blekk-dempet hover:text-blekk disabled:text-blekk-svak"
          >
            Lagrede grupper
            <span className="text-[11px] text-blekk-svak">⌄</span>
          </button>
          <button
            ref={teamsKnapp}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setDelMeny(
                delMeny ? null : { x: r.right - 260, y: r.bottom + 6 },
              );
            }}
            aria-expanded={!!delMeny}
            className="flex h-9 items-center gap-1.5 rounded-vanlig px-3 text-brod text-blekk-dempet hover:text-blekk"
          >
            Del
            <span className="text-[11px] text-blekk-svak">⌄</span>
          </button>
          <button
            onClick={() => stokk()}
            className="ml-1 flex h-9 items-center gap-2 rounded-vanlig bg-aksent px-3.5 text-brod font-medium text-ark hover:bg-aksent-mork"
          >
            Stokk
            <span className="text-[12px] opacity-70">{visTast("⌘R")}</span>
          </button>
        </span>
      </IVerktoylinja>
      {delMeny && (
        <Kontekstmeny
          x={delMeny.x}
          y={delMeny.y}
          onLukk={() => setDelMeny(null)}
        >
          <Menyvalg onKlikk={() => void teams()}>Kopier til Teams</Menyvalg>
          <Menyvalg onKlikk={() => setVisBilde(true)}>
            Bilde til elevene
          </Menyvalg>
          <Menyvalg tast={visTast("⌘P")} onKlikk={() => void skrivUt()}>
            Skriv ut
          </Menyvalg>
        </Kontekstmeny>
      )}

      {/* Papiret: gruppene med navn, uten bilder og farger. */}
      <div className="kunutskrift">
        <h1 className="mb-4 text-[18px] font-semibold">{kart.kildeNavn}</h1>
        <div className="grid grid-cols-3 gap-4">
          {grupper.map((g, i) => (
            <div
              key={i}
              className="break-inside-avoid border border-[#ccc] p-3"
            >
              <p className="mb-1.5 font-semibold">
                {navn[i]?.trim() || `Gruppe ${i + 1}`}
              </p>
              {g.map((id) => (
                <p key={id}>{navnPa(id)}</p>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Valgene på to linjer. */}
      <div className="ikkeutskrift flex flex-wrap items-center gap-x-6 gap-y-3 text-brod">
        <span className="flex items-center gap-3">
          <span className="text-blekk-dempet">Elever fra</span>
          {kildevelger}
        </span>
        <Bryter
          verdi={per !== null ? "per" : "antall"}
          settVerdi={(v) => {
            if (v === "per") {
              onEndreInnst({
                perGruppe: Math.max(2, Math.round(elever.length / antall)),
              });
            } else {
              onEndreInnst({ perGruppe: null, antallGrupper: antall });
            }
          }}
          valg={[
            { id: "antall", navn: "Antall grupper" },
            { id: "per", navn: "Per gruppe" },
          ]}
        />
        <span className="felt inline-flex !h-9 items-center !px-0">
          <button
            aria-label={per !== null ? "Færre per gruppe" : "Færre grupper"}
            onClick={() => endreTall(-1)}
            className="h-9 w-9 text-blekk-dempet hover:text-blekk"
          >
            −
          </button>
          <span className="min-w-[28px] text-center tabular-nums">
            {per ?? storrelser.length}
          </span>
          <button
            aria-label={per !== null ? "Flere per gruppe" : "Flere grupper"}
            onClick={() => endreTall(1)}
            className="h-9 w-9 text-blekk-dempet hover:text-blekk"
          >
            +
          </button>
        </span>
        <span className="tabular-nums text-blekk-dempet">
          {elever.length === 0
            ? ""
            : per !== null
              ? `${storrelser.length} grupper`
              : `${minst === storst ? minst : `${minst}–${storst}`} i hver`}
        </span>
      </div>
      <div className="ikkeutskrift mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-linje-medium pb-3 text-brod">
        <span className="flex items-center gap-3">
          <span className="text-blekk-dempet">Fordeling</span>
          <Bryter
            verdi={innst.fordeling}
            settVerdi={(v) => onEndreInnst({ fordeling: v as Modus })}
            valg={[
              { id: "tilfeldig", navn: "Tilfeldig", tittel: "Helt tilfeldig" },
              {
                id: "spre",
                navn: "Spre",
                tittel: "Blander innsats i hver gruppe",
              },
              { id: "samle", navn: "Samle", tittel: "Lik innsats sammen" },
            ]}
          />
        </span>
        <Avkrysning verdi={bareHer} sett={settBareHer}>
          Bare de som er her
        </Avkrysning>
        <Avkrysning
          verdi={innst.unnga}
          sett={(v) => onEndreInnst({ unnga: v })}
        >
          Ikke samme som sist
        </Avkrysning>
        <Avkrysning
          verdi={innst.bland}
          sett={(v) => onEndreInnst({ bland: v })}
        >
          Bland jenter og gutter
        </Avkrysning>
        <span className="ml-auto">
          <Avkrysning verdi={visSkar} sett={setVisSkar}>
            Vis siste skår
          </Avkrysning>
        </span>
      </div>

      {/* Navn på hele inndelingen, og Lagre. */}
      <div className="ikkeutskrift mt-3 flex flex-wrap items-center gap-3 text-brod">
        <span className="text-blekk-dempet">Navn</span>
        <input
          value={settNavn}
          onChange={(e) => setSettNavn(e.target.value)}
          onBlur={() => void navngi()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (lagret) void navngi();
              else void bruk();
            }
          }}
          placeholder="Prosjekt: industrialisering"
          aria-label="Navn på gruppene"
          className="felt w-64"
        />
        <button
          onClick={() => void bruk()}
          disabled={lagret}
          className="flex h-9 items-center rounded-vanlig border border-linje-sterk bg-ark px-3.5 hover:bg-flate disabled:border-transparent disabled:bg-transparent disabled:text-blekk-svak"
        >
          {lagret ? (historikk[0] ? "Lagret" : "Ikke lagret ennå") : "Lagre"}
        </button>
        <span className="text-[calc(13px*var(--tekst-skala))] text-blekk-svak">
          Lagrede grupper kan hentes igjen, og «Ikke samme som sist» regner på
          dem.
        </span>
      </div>

      <div className="ikkeutskrift mx-0.5 mt-2">
        <Avtalelinje
          antall={avt.avtaler.length}
          ikkeMed={avt
            .ikkeMed(elever)
            .map((a) => [a.elevId, a.medElevId] as [string, string])}
          hopp={avt.hopp}
          onHopp={avt.setHopp}
          navnPa={navnPa}
        />
      </div>
      {ikkeMed.length > 0 && (
        <div className="ikkeutskrift mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-brod">
          <span className="text-blekk-dempet">Ikke til stede:</span>
          {ikkeMed.map((e) => (
            <span key={e.id} className="flex items-center gap-2">
              <span
                data-elev-rad={e.id}
                onPointerDown={(ev) => begynnNavn(ev, e.id)}
                className="flex cursor-grab items-center gap-2"
              >
                <Elevfoto
                  elevId={e.id}
                  storrelse={24}
                  navn={`${e.fornavn} ${e.etternavn}`}
                />
                {e.fornavn} {e.etternavn}
              </span>
              <button
                onClick={() => taMed(e.id)}
                className="text-aksent hover:underline"
              >
                Ta med likevel
              </button>
            </span>
          ))}
          <span className="text-blekk-svak">
            eller dra navnet til en gruppe
          </span>
        </div>
      )}
      {brudd.length > 0 && (
        <p className="ikkeutskrift mt-2 text-[calc(13px*var(--tekst-skala))] text-varsel">
          {brudd
            .map((b) =>
              b.regel === "hold"
                ? `${b.tekst.split("|").map(navnPa).join(" og ")} er i samme gruppe.`
                : b.regel === "maa"
                  ? `${b.tekst.split("|").map(navnPa).join(" og ")} fikk ikke plass i samme gruppe.`
                  : b.tekst,
            )
            .join(" ")}
        </p>
      )}

      {/* Gruppene som kolonner, navn dras mellom dem (dra.ts). */}
      <div className="ikkeutskrift grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(220px,1fr))] content-start gap-x-8 gap-y-6 overflow-auto pb-7 pt-4">
        {grupper.map((g, i) => {
          const flytter =
            dra?.flyttet &&
            dra.mal !== null &&
            !grupper[dra.mal]?.includes(dra.elevId);
          const mottar = flytter && dra.mal === i;
          const mister = flytter && g.includes(dra.elevId);
          const antall = g.length + (mottar ? 1 : 0) - (mister ? 1 : 0);
          return (
            <section
              key={i}
              data-gruppe={i}
              className={`rounded-b-vanlig border-t-2 border-blekk pb-2 pt-2 transition-colors duration-200 ${
                mottar ? "bg-valgt" : ""
              }`}
            >
              <div className="flex items-baseline gap-2 pb-2">
                <input
                  aria-label="Gruppenavn"
                  title="Klikk for å gi gruppa et navn"
                  value={navn[i] ?? `Gruppe ${i + 1}`}
                  onChange={(e) => {
                    const v = e.target.value;
                    setNavn((nv) => nv.map((x, j) => (j === i ? v : x)));
                    setLagret(false);
                  }}
                  style={{
                    width: `${(navn[i] ?? `Gruppe ${i + 1}`).length + 1}ch`,
                  }}
                  className="min-w-[6ch] max-w-[180px] rounded bg-transparent text-[calc(15px*var(--tekst-skala))] font-semibold outline-none focus:bg-flate"
                />
                <span className="text-[calc(14px*var(--tekst-skala))] tabular-nums text-blekk-dempet">
                  {antall}
                </span>
              </div>
              <div className="flex flex-col">
                {g.map((id) => {
                  const e = elevAv.get(id);
                  if (!e) return null;
                  return (
                    <div
                      key={id}
                      data-elev-rad={id}
                      onPointerDown={(ev) => begynnNavn(ev, id)}
                      className={`flex h-10 cursor-grab items-center gap-2.5 rounded-vanlig px-1 hover:bg-flate-svak ${
                        dra?.flyttet && dra.elevId === id
                          ? mister
                            ? "gruppe-forlater"
                            : "opacity-30"
                          : ""
                      }`}
                    >
                      <Elevfoto
                        elevId={id}
                        storrelse={28}
                        navn={`${e.fornavn} ${e.etternavn}`}
                      />
                      <span className="truncate text-brod">
                        {e.fornavn} {e.etternavn}
                      </span>
                      {visSkar && e.harSkar && (
                        <span
                          title="Siste skår"
                          className="ml-auto h-2 w-2 shrink-0 rounded-full"
                          style={{ background: innsatsfarge(e.innsats) }}
                        />
                      )}
                    </div>
                  );
                })}
                {mottar && (
                  <div
                    data-gruppe-plass
                    className="gruppe-plass flex h-10 items-center gap-2.5 overflow-hidden rounded-vanlig bg-ark px-1 shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
                  >
                    <Elevfoto elevId={dra.elevId} storrelse={28} />
                    <span className="truncate text-brod text-blekk-dempet">
                      {elevAv.get(dra.elevId)?.fornavn}{" "}
                      {elevAv.get(dra.elevId)?.etternavn}
                    </span>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <Tastestripe
        id="grupper"
        klasse="ikkeutskrift shrink-0 justify-start gap-4"
      >
        <Tasthint taster={[visTast("⌘R")]}>stokk</Tasthint>
        <span>Dra et navn til en annen gruppe</span>
        <span>Skår vises aldri på bildet til elevene</span>
        <span>Klikk gruppenavnet for å gi det et navn</span>
      </Tastestripe>

      {/* Lista over lagrede gruppesett, utenfor verktøylinja så den ikke klippes. */}
      {createPortal(
        <>
          {visTidligere && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setVisTidligere(false)}
              />
              <div
                style={{ top: tidligerePos.top, right: tidligerePos.right }}
                className="fixed z-40 max-h-[360px] w-80 overflow-auto rounded-xl bg-ark p-1.5 shadow-[0_12px_32px_rgba(28,28,26,.18),0_0_0_1px_var(--color-linje)]"
              >
                {historikk.length > 0 && (
                  <div className="px-2.5 pb-1 pt-1.5 text-etikett font-semibold text-blekk-dempet">
                    {kart.kildeNavn}
                  </div>
                )}
                {historikk.map((o) => {
                  const n = new Set(o.rader.map((r) => r.gruppe)).size;
                  return (
                    <div
                      key={o.id}
                      className={`group flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] hover:bg-flate ${
                        o.id === aktivt ? "bg-valgt" : ""
                      }`}
                    >
                      <button
                        onClick={() => {
                          visOppsett(o);
                          setVisTidligere(false);
                        }}
                        className="flex min-w-0 flex-1 items-baseline gap-2 text-left"
                      >
                        <span
                          className={`truncate ${o.navn ? "font-medium" : "text-blekk-dempet"}`}
                        >
                          {o.navn ?? "Uten navn"}
                        </span>
                        <span className="ml-auto shrink-0 text-etikett tabular-nums text-blekk-svak">
                          {new Date(o.tid).toLocaleDateString("nb-NO", {
                            day: "numeric",
                            month: "short",
                          })}
                          {", "}
                          {n} grupper
                        </span>
                      </button>
                      <button
                        onClick={() => void slettSett(o)}
                        title="Slett gruppesettet"
                        aria-label={`Slett ${o.navn ?? "gruppesettet"}`}
                        className="shrink-0 px-1 text-blekk-svak opacity-0 hover:text-feil group-hover:opacity-100"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
                {andreSett.length > 0 && (
                  <div className="px-2.5 pb-1 pt-2.5 text-etikett font-semibold text-blekk-dempet">
                    Andre klasser og fag
                  </div>
                )}
                {andreSett.map((a) => (
                  <button
                    key={a.oppsett.id}
                    onClick={() => {
                      setVisTidligere(false);
                      onApneAnnet(a.kilde, a.oppsett.id);
                    }}
                    className="flex w-full items-baseline gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-flate"
                  >
                    <span
                      className="h-2 w-2 shrink-0 self-center rounded-[2px]"
                      style={{
                        background: a.farge ?? "var(--color-linje-sterk)",
                      }}
                    />
                    <span className="truncate">
                      {a.kildeNavn}, {a.oppsett.navn ?? "Uten navn"}
                    </span>
                    <span className="ml-auto shrink-0 text-etikett tabular-nums text-blekk-svak">
                      {new Date(a.oppsett.tid).toLocaleDateString("nb-NO", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </button>
                ))}
                <p className="px-2.5 pb-1.5 pt-2 text-etikett leading-normal text-blekk-svak">
                  Lagres når du kopierer til Teams, skriver ut eller trykker
                  Lagre. «Unngå samme som sist» regner på disse.
                </p>
              </div>
            </>
          )}
        </>,
        document.body,
      )}
      {kopiert &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setKopiert(false)}
            />
            <div
              style={{ top: teamsPos.top, right: teamsPos.right }}
              className="fixed z-40 w-[420px] rounded-xl bg-ark p-3.5 shadow-[0_12px_32px_rgba(28,28,26,.18),0_0_0_1px_var(--color-linje)]"
            >
              <div className="mb-2.5 flex items-center gap-2">
                <b className="text-[13px] font-semibold">Kopiert som tabell</b>
                <span className="text-etikett text-blekk-svak">
                  lim inn i Teams med {visTast("⌘V")}
                </span>
                <button
                  onClick={() => setKopiert(false)}
                  className="ml-auto px-1 text-blekk-svak hover:text-blekk"
                  aria-label="Lukk"
                >
                  ×
                </button>
              </div>
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="text-left text-etikett text-blekk-dempet">
                    <th className="w-24 pb-1 font-semibold">Gruppe</th>
                    <th className="pb-1 font-semibold">Elever</th>
                  </tr>
                </thead>
                <tbody>
                  {teamsSett().grupper.map((g) => (
                    <tr key={g.nr} className="border-t border-linje-svak">
                      <td className="py-1 align-top">
                        <span style={{ color: g.farge }}>■</span> Gruppe {g.nr}
                      </td>
                      <td className="py-1">{g.navn.join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-etikett text-blekk-svak">Navn</span>
                <Bryter
                  storrelse="liten"
                  verdi={valg}
                  settVerdi={(v) => {
                    setValg(v as Navnevalg);
                    void teams(v as Navnevalg);
                  }}
                  valg={[
                    { id: "fullt", navn: "Fullt" },
                    { id: "fe", navn: "Fornavn + E." },
                    { id: "f", navn: "Fornavn" },
                  ]}
                />
              </div>
              <p className="mt-2 text-etikett leading-normal text-blekk-svak">
                Tabell i Teams, ren tekst andre steder. Aldri innsats eller
                fravær. Settet er lagret.
              </p>
            </div>
          </>,
          document.body,
        )}
      {visBilde && (
        <Gruppebilde
          kode={kart.kildeNavn}
          startOverskrift={settNavn.trim() || "Grupper"}
          grupper={grupper.map((g, i) => ({
            farge: GRUPPEFARGER[i % GRUPPEFARGER.length],
            elever: g
              .map((id) => elevAv.get(id))
              .filter((e): e is Kartelev => !!e)
              .map((e) => ({ fornavn: e.fornavn, etternavn: e.etternavn })),
          }))}
          onLagret={async () => {
            if (!lagret) await bruk("Bildet er lagret, og gruppene med");
            else setMelding("Bildet er lagret");
          }}
          onLukk={() => setVisBilde(false)}
        />
      )}
      {svev && (
        <div
          className={`dra-svev flex items-center gap-[9px] rounded-lg px-2 text-brod ${
            svev.lander
              ? "dra-lander gruppe-lander rotate-0 shadow-[0_1px_3px_rgba(28,28,26,.12)]"
              : "rotate-[-1.5deg]"
          }`}
          style={{ ...hjorne(svev), height: svev.h }}
        >
          <Elevfoto elevId={svev.id} storrelse={24} />
          {elevAv.get(svev.id)?.fornavn}
        </div>
      )}
    </div>
  );
}

/** Gruppefargene: de samme som på pultene, og aldri trafikklyset. */
const GRUPPEFARGER = PULTFARGER;
