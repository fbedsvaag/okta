import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as Tastetrykk,
  type PointerEvent as Trykk,
} from "react";

/**
 * Dra og slipp, felles for hele appen (DESIGN.md §8). Mekanikken kommer fra
 * samtaletimeplanen, og alt som dras skal føles som den:
 *
 * - Kortet følger pekeren. De andre glir unna mens du drar, så du ser hvor
 *   det havner før du slipper.
 * - En nabo gjør plass så snart kortet dekker 30 % av den, ikke først ved
 *   midten (DEKK).
 * - Bevegelsen er 240 ms med myk slutt (DRATID), og kortet glir på plass
 *   ved slipp.
 * - Et trykk blir et drag først etter 4 px. Klikket etter et drag teller
 *   ikke (`draget`).
 *
 * Plassene er nummerert i grupper (dagene i timeplanen; én gruppe i en
 * vanlig liste). Posisjonene måles én gang når draget begynner, og
 * forskyvningene regnes fra dem, ikke fra en DOM som flytter seg.
 *
 * Elementene registreres med `reg(plass)`. Innholdet som skal gli på plass
 * etter slipp, merkes med `data-dra-innhold={nøkkel}`.
 *
 * Tre måter å dra på, alle oppå den samme pekerløkka (`folgPeker`):
 *
 * - `useDra`: en rekkefølge. Naboene glir unna (lister, timeplaner).
 * - `useDraTil`: noe slippes på et mål (et navn over i en annen gruppe, et
 *   kort på en annen plass). Kortet svever med pekeren og lander.
 * - `folgPeker` alene: fri plassering (pultene i rommet, punktene i
 *   klassenettverket, periodene på året).
 *
 * Felles for alle: 4 px før det blir et drag, klikket etter teller ikke,
 * ingen tekstmarkering, flaten ruller når pekeren er nær kanten, og Esc
 * avbryter og glir tilbake.
 */

export const DRATID = "240ms cubic-bezier(0.2, 0.8, 0.2, 1)";
/** Like lenge som DRATID: det som svever, lander eller glir tilbake. */
export const LANDTID = 240;
/** Hvor mye av en nabo kortet må dekke før naboen gjør plass. */
export const DEKK = 0.3;
/** Så langt må pekeren flytte seg før et trykk blir et drag. */
export const TERSKEL = 4;
/** Så nær kanten av rulleflaten før den begynner å rulle. */
const KANT = 48;
/** Raskeste rulling, i px per bilde. */
const MAKSFART = 24;

/**
 * Hvor fort flaten ruller når pekeren står ved `peker` og flaten går fra
 * `a` til `b`: negativ mot starten, positiv mot slutten, 0 inne på flaten.
 * Raskere jo nærmere (og forbi) kanten.
 */
export function rullefart(peker: number, a: number, b: number): number {
  // En flate som er lavere enn to kanter, ville rullet hele tiden.
  if (b - a < KANT * 2.5) return 0;
  if (peker < a + KANT)
    return -Math.min(MAKSFART, Math.ceil((a + KANT - peker) / 4));
  if (peker > b - KANT)
    return Math.min(MAKSFART, Math.ceil((peker - (b - KANT)) / 4));
  return 0;
}

/** Den nærmeste flaten over `fra` som faktisk kan rulle langs aksen. */
export function rulleflate(
  fra: Element | null,
  akse: "x" | "y",
): HTMLElement | null {
  for (let e = fra?.parentElement ?? null; e; e = e.parentElement) {
    const s = getComputedStyle(e);
    const o = akse === "y" ? s.overflowY : s.overflowX;
    if (o !== "auto" && o !== "scroll") continue;
    if (
      akse === "y"
        ? e.scrollHeight > e.clientHeight
        : e.scrollWidth > e.clientWidth
    )
      return e;
  }
  return null;
}

/**
 * Pekeren under et drag. `dx`/`dy` er hvor langt den er flyttet siden
 * trykket, med rullingen regnet inn: står pekeren stille mens flaten ruller,
 * vokser de likevel.
 */
export type Peker = { x: number; y: number; dx: number; dy: number };

/**
 * Pekerløkka alt drag i appen går gjennom. Kalles fra onPointerDown.
 *
 * `start` kommer når pekeren har flyttet seg `terskel` px, `flytt` for hver
 * bevegelse (og hvert bilde flaten ruller), `slipp` når knappen slippes.
 * Esc eller en avbrutt peker gir `avbryt` i stedet; ble det aldri et drag,
 * kommer `klikk`.
 */
export function folgPeker(
  e: Trykk,
  o: {
    terskel?: number;
    /** hvilke akser flaten under skal rulle langs nær kanten */
    rull?: "x" | "y" | "begge" | "ingen";
    /** settes sann ved første bevegelse og usann like etter slipp */
    draget?: { current: boolean };
    start?: (p: Peker) => void;
    flytt: (p: Peker) => void;
    slipp: (p: Peker) => void;
    avbryt?: () => void;
    klikk?: () => void;
  },
): void {
  const terskel = o.terskel ?? TERSKEL;
  const rull = o.rull ?? "begge";
  const x0 = e.clientX;
  const y0 = e.clientY;
  let x = x0;
  let y = y0;
  let aktiv = false;
  let ramme = 0;
  const kilde = e.currentTarget as Element;
  const rx = rull === "x" || rull === "begge" ? rulleflate(kilde, "x") : null;
  const ry = rull === "y" || rull === "begge" ? rulleflate(kilde, "y") : null;
  const sx0 = rx?.scrollLeft ?? 0;
  const sy0 = ry?.scrollTop ?? 0;
  const peker = (): Peker => ({
    x,
    y,
    dx: x - x0 + (rx ? rx.scrollLeft - sx0 : 0),
    dy: y - y0 + (ry ? ry.scrollTop - sy0 : 0),
  });

  // Ruller så lenge pekeren står nær kanten, også når den står stille.
  const rullUt = () => {
    ramme = 0;
    if (!aktiv) return;
    let rullet = false;
    if (ry) {
      const r = ry.getBoundingClientRect();
      const v = rullefart(y, r.top, r.bottom);
      const f = ry.scrollTop;
      if (v) ry.scrollTop += v;
      rullet ||= ry.scrollTop !== f;
    }
    if (rx) {
      const r = rx.getBoundingClientRect();
      const v = rullefart(x, r.left, r.right);
      const f = rx.scrollLeft;
      if (v) rx.scrollLeft += v;
      rullet ||= rx.scrollLeft !== f;
    }
    if (rullet) o.flytt(peker());
    ramme = requestAnimationFrame(rullUt);
  };

  const flytt = (ev: PointerEvent) => {
    x = ev.clientX;
    y = ev.clientY;
    if (!aktiv) {
      if (Math.hypot(x - x0, y - y0) < terskel) return;
      aktiv = true;
      if (o.draget) o.draget.current = true;
      // Ingen tekstmarkering mens det dras.
      document.documentElement.dataset.drar = "";
      window.getSelection()?.removeAllRanges();
      o.start?.(peker());
      if (rx || ry) ramme = requestAnimationFrame(rullUt);
    }
    o.flytt(peker());
  };

  const rydd = () => {
    window.removeEventListener("pointermove", flytt);
    window.removeEventListener("pointerup", opp);
    window.removeEventListener("pointercancel", avbryt);
    window.removeEventListener("keydown", tast, true);
    if (ramme) cancelAnimationFrame(ramme);
    if (aktiv) delete document.documentElement.dataset.drar;
    // Klikket som kommer etter slippet, er ikke et klikk.
    if (o.draget) window.setTimeout(() => (o.draget!.current = false), 0);
  };

  function opp(ev: PointerEvent) {
    x = ev.clientX;
    y = ev.clientY;
    rydd();
    if (aktiv) o.slipp(peker());
    else o.klikk?.();
  }

  function avbryt() {
    rydd();
    if (aktiv) o.avbryt?.();
  }

  // Esc avbryter draget, og bare det: arket under skal ikke lukkes også.
  function tast(ev: KeyboardEvent) {
    if (ev.key !== "Escape" || !aktiv) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    avbryt();
  }

  window.addEventListener("pointermove", flytt);
  window.addEventListener("pointerup", opp);
  window.addEventListener("pointercancel", avbryt);
  window.addEventListener("keydown", tast, true);
}

export type Plass = { gruppe: number; nr: number };
/**
 * Hvor det dratte havner: foran eller etter plassen `nr` i `gruppe`. `bytt`:
 * gruppa er full, og de to bytter plass.
 */
export type Mal = { gruppe: number; nr: number; etter: boolean; bytt: boolean };

type Malt = { gruppe: number; nr: number; a: number; b: number };

/** Plassen det dratte får i gruppa si, når det slippes på `mal`. */
export function nyPlass(fra: Plass, mal: Mal): Plass {
  if (mal.bytt) return { gruppe: mal.gruppe, nr: mal.nr };
  const t = mal.etter ? mal.nr + 1 : mal.nr;
  if (mal.gruppe === fra.gruppe)
    return { gruppe: fra.gruppe, nr: t > fra.nr ? t - 1 : t };
  return { gruppe: mal.gruppe, nr: t };
}

/**
 * Hvor kortet havner, ut fra hvor kortet står, ikke pekeren. Mellom to
 * grupper avgjør midten av kortet. Rene tall, så regelen kan testes.
 */
export function finnMal(
  malt: Malt[],
  fra: Plass,
  d: number,
  full: (gruppe: number) => boolean = () => false,
): Mal | null {
  const egen = malt.find((m) => m.gruppe === fra.gruppe && m.nr === fra.nr);
  const andre = malt
    .filter((m) => !(m.gruppe === fra.gruppe && m.nr === fra.nr))
    .sort((x, y) => x.a - y.a);
  if (!egen || andre.length === 0) return null;
  const a = egen.a + d;
  const b = egen.b + d;
  const midt = (a + b) / 2;

  // Er gruppa kortet står over full, bytter de to plass (§4.10). Står
  // midten fortsatt på kortets egen plass, er det ingen å bytte med ennå.
  const over = andre.find((m) => midt >= m.a && midt < m.b);
  const hjemme = !over && midt >= egen.a && midt < egen.b;
  const under =
    over ??
    andre.reduce((best, m) =>
      Math.abs((m.a + m.b) / 2 - midt) < Math.abs((best.a + best.b) / 2 - midt)
        ? m
        : best,
    );
  if (!hjemme && under.gruppe !== fra.gruppe && full(under.gruppe))
    return { gruppe: under.gruppe, nr: under.nr, etter: false, bytt: true };

  // Hvor mange som står foran kortet nå.
  let foran = 0;
  for (const m of andre) {
    const lengde = m.b - m.a;
    const fraFor = m.a < egen.a;
    const erForan = fraFor
      ? !(a < m.b - lengde * DEKK)
      : b > m.a + lengde * DEKK;
    if (erForan) foran++;
    else break;
  }
  if (foran >= andre.length) {
    const siste = andre[andre.length - 1];
    return { gruppe: siste.gruppe, nr: siste.nr, etter: true, bytt: false };
  }
  const neste = andre[foran];
  const forrige = andre[foran - 1];
  if (
    forrige &&
    forrige.gruppe !== neste.gruppe &&
    midt < (forrige.b + neste.a) / 2
  )
    return { gruppe: forrige.gruppe, nr: forrige.nr, etter: true, bytt: false };
  return { gruppe: neste.gruppe, nr: neste.nr, etter: false, bytt: false };
}

/**
 * Hvor langt plassen `p` skal gli for å gi plass. Er alle like store, glir
 * den til nabplassen, målt: står noe fast imellom (lunsjen i timeplanen),
 * legger den seg ikke oppå det. Er de ulike store (feltene i tidslinjen),
 * glir den så langt det dratte er stort, med mellomrommet.
 */
export function forskyvning(
  malt: Malt[],
  fra: Plass,
  mal: Mal | null,
  p: Plass,
): number {
  if (!mal || mal.bytt) return 0;
  const t = mal.etter ? mal.nr + 1 : mal.nr;
  const { gruppe, nr } = p;
  let ny = nr;
  if (mal.gruppe === fra.gruppe) {
    if (gruppe !== fra.gruppe) return 0;
    if (t > fra.nr && nr > fra.nr && nr < t) ny = nr - 1;
    else if (t <= fra.nr && nr >= t && nr < fra.nr) ny = nr + 1;
  } else if (gruppe === fra.gruppe && nr > fra.nr) ny = nr - 1;
  else if (gruppe === mal.gruppe && nr >= t) ny = nr + 1;
  if (ny === nr) return 0;

  const egen = malt.find((m) => m.gruppe === fra.gruppe && m.nr === fra.nr);
  const lengde = egen ? egen.b - egen.a : 0;
  const her = malt.find((m) => m.gruppe === gruppe && m.nr === nr);
  const like = malt.every((m) => Math.abs(m.b - m.a - lengde) < 1);
  if (!like && egen && her) {
    // Mellomrommet mellom to naboer i gruppa.
    const i = malt.filter((m) => m.gruppe === gruppe).sort((x, y) => x.a - y.a);
    const k = i.indexOf(her);
    const nabo = i[k + 1] ?? i[k - 1];
    const glipe = nabo
      ? Math.max(0, nabo.a > her.a ? nabo.a - her.b : her.a - nabo.b)
      : 0;
    return (ny > nr ? 1 : -1) * (lengde + glipe);
  }
  const plass = (n: number) =>
    malt.find((m) => m.gruppe === gruppe && m.nr === n)?.a;
  const fraA = plass(nr);
  const tilA = plass(ny);
  if (fraA === undefined) return ny > nr ? lengde : -lengde;
  // Etter gruppas siste plass finnes ingen å måle: én lengde videre.
  return (tilA ?? fraA + lengde) - fraA;
}

/**
 * ⌥↑/↓ (⌥←/→ sideveis): plassen `fra` flyttes ett hakk. Forbi enden av
 * gruppa går den over i nabogruppa; er den full, byttes de to.
 */
export function tastMal(
  plasser: Plass[],
  fra: Plass,
  retning: 1 | -1,
  full: (gruppe: number) => boolean = () => false,
): Mal | null {
  const i = plasser.filter((p) => p.gruppe === fra.gruppe).map((p) => p.nr);
  if (retning < 0 && fra.nr > 0)
    return { gruppe: fra.gruppe, nr: fra.nr - 1, etter: false, bytt: false };
  if (retning > 0 && fra.nr < Math.max(...i))
    return { gruppe: fra.gruppe, nr: fra.nr + 1, etter: true, bytt: false };
  const grupper = [...new Set(plasser.map((p) => p.gruppe))]
    .filter((g) => (retning < 0 ? g < fra.gruppe : g > fra.gruppe))
    .sort((a, b) => a - b);
  const g = retning < 0 ? grupper[grupper.length - 1] : grupper[0];
  if (g === undefined) return null;
  const nr =
    retning < 0
      ? Math.max(...plasser.filter((p) => p.gruppe === g).map((p) => p.nr))
      : 0;
  if (full(g)) return { gruppe: g, nr, etter: false, bytt: true };
  return { gruppe: g, nr, etter: retning < 0, bytt: false };
}

export type Dra = { fra: Plass; d: number; lengde: number; mal: Mal | null };

export function useDra({
  akse = "y",
  full,
  nokkel,
  onSlipp,
}: {
  akse?: "x" | "y";
  /** om gruppa er full; da bytter kortet plass med det det slippes på */
  full?: (gruppe: number) => boolean;
  /** nøkkelen innholdet er merket med (`data-dra-innhold`), for glid ved slipp */
  nokkel: (p: Plass) => string | undefined;
  onSlipp: (fra: Plass, mal: Mal) => void;
}) {
  const [dra, setDra] = useState<Dra | null>(null);
  const el = useRef(new Map<string, HTMLElement>());
  const malt = useRef<Malt[]>([]);
  const draget = useRef(false);
  const sisteMal = useRef<Mal | null>(null);
  const slippet = useRef<{
    nokkel: string;
    pos: number;
    sone: HTMLElement | null;
    rullet: number;
  } | null>(null);
  // Raden som ble flyttet med ⌥↑/↓, skal ha fokus også etter flyttingen.
  const fokus = useRef<{ nokkel: string; til: number } | null>(null);
  // Det ferske, så lytterne under ikke ser en eldre render.
  const fersk = useRef({ full, nokkel, onSlipp });
  fersk.current = { full, nokkel, onSlipp };

  const y = akse === "y";
  const pos = (r: DOMRect) => (y ? [r.top, r.bottom] : [r.left, r.right]);
  const plass = (k: string): Plass => {
    const [gruppe, nr] = k.split(":").map(Number);
    return { gruppe, nr };
  };

  function reg(p: Plass) {
    const k = `${p.gruppe}:${p.nr}`;
    return (e: HTMLElement | null) => {
      if (e) el.current.set(k, e);
      else el.current.delete(k);
    };
  }

  /** Husk hvor innholdet står nå, så det kan gli derfra til plassen sin. */
  function husk(fra: Plass, sone: HTMLElement | null) {
    const k = fersk.current.nokkel(fra);
    const innhold =
      k !== undefined
        ? document.querySelector<HTMLElement>(
            `[data-dra-innhold="${CSS.escape(k)}"]`,
          )
        : null;
    if (k !== undefined && innhold)
      slippet.current = {
        nokkel: k,
        pos: pos(innhold.getBoundingClientRect())[0],
        sone,
        rullet: sone?.scrollTop ?? 0,
      };
  }

  /**
   * `fraFelt`: draget kan starte i et tekstfelt (tittelen i øktlista,
   * 16.4). Trykket får da gi skrivemarkør som vanlig; først når pekeren har
   * flyttet seg 4 px, blir det et drag, og feltet mister fokus.
   */
  function begynn(e: Trykk, fra: Plass, fraFelt = false) {
    if (e.button !== 0) return;
    if (
      !fraFelt &&
      (e.target as HTMLElement).closest(
        "[data-ikke-dra], input, textarea, select, [contenteditable]",
      )
    )
      return;
    // Ikke la trykket gi fokus til en knapp i raden. Flyttes raden med
    // fokus, ruller WebKit for å holde den synlig, og vinduet hoppet ved
    // slipp. Klikket kommer likevel, så knappen virker som før uten drag.
    if (!fraFelt) e.preventDefault();
    const felt = fraFelt
      ? (e.target as HTMLElement).closest<HTMLElement>("input, textarea")
      : null;
    let lengde = 0;
    // Flaten lista står i. Drar du mot kanten, ruller den (folgPeker), og
    // rullingen er regnet inn i `dy`: posisjonene ble målt før den begynte.
    const sone = rulleflate(e.currentTarget as Element, akse);

    folgPeker(e, {
      rull: akse,
      draget,
      start: () => {
        if (fraFelt) {
          felt?.blur();
          (document.activeElement as HTMLElement | null)?.blur();
        }
        malt.current = [...el.current].map(([k, e]) => {
          const [a, b] = pos(e.getBoundingClientRect());
          return { ...plass(k), a, b };
        });
        const egen = malt.current.find(
          (m) => m.gruppe === fra.gruppe && m.nr === fra.nr,
        );
        lengde = egen ? egen.b - egen.a : 0;
      },
      flytt: (p) => {
        const d = y ? p.dy : p.dx;
        const mal = finnMal(malt.current, fra, d, fersk.current.full);
        sisteMal.current = mal;
        setDra({ fra, d, lengde, mal });
      },
      slipp: () => {
        // Utføres her, ikke i en state-oppdatering: React kan kjøre dem to
        // ganger, og da ville det blitt flyttet to ganger.
        const mal = sisteMal.current;
        sisteMal.current = null;
        husk(fra, sone);
        setDra(null);
        if (mal) fersk.current.onSlipp(fra, mal);
      },
      // Esc: kortet glir tilbake dit det kom fra, og ingenting flyttes.
      avbryt: () => {
        sisteMal.current = null;
        husk(fra, sone);
        setDra(null);
      },
    });
  }

  /**
   * Tastaturveien (onKeyDown på raden): ⌥↑/↓, eller ⌥←/→ sideveis, flytter
   * raden ett hakk. Raden må kunne få fokus (tabIndex), og beholder det.
   */
  function tast(e: Tastetrykk, p: Plass) {
    const fram = y ? "ArrowDown" : "ArrowRight";
    const bak = y ? "ArrowUp" : "ArrowLeft";
    if (!e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key !== fram && e.key !== bak) return;
    if (
      (e.target as HTMLElement).closest(
        "input, textarea, select, [contenteditable]",
      )
    )
      return;
    const mal = tastMal(
      [...el.current.keys()].map(plass),
      p,
      e.key === fram ? 1 : -1,
      fersk.current.full,
    );
    e.preventDefault();
    if (!mal) return;
    const k = fersk.current.nokkel(p);
    husk(p, rulleflate(e.currentTarget as Element, akse));
    if (k !== undefined) fokus.current = { nokkel: k, til: Date.now() + 1500 };
    fersk.current.onSlipp(p, mal);
  }

  // Kortet som nettopp ble sluppet, glir fra der det sto til plassen sin.
  useLayoutEffect(() => {
    const f = fokus.current;
    if (f && Date.now() > f.til) fokus.current = null;
    else if (f)
      for (const [k, e] of el.current) {
        if (fersk.current.nokkel(plass(k)) !== f.nokkel) continue;
        if (document.activeElement !== e) {
          e.focus({ preventScroll: true });
          e.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        break;
      }
    const sl = slippet.current;
    if (!sl) return;
    slippet.current = null;
    // Når en rad flyttes, tar WebKit den ut før den settes inn igjen. Står
    // vinduet helt nederst, klemmes det da opp én rad og blir stående der.
    // Rulleposisjonen fra slippet settes tilbake før skjermen tegnes.
    if (sl.sone && sl.sone.scrollTop !== sl.rullet)
      sl.sone.scrollTop = sl.rullet;
    const e = document.querySelector<HTMLElement>(
      `[data-dra-innhold="${CSS.escape(sl.nokkel)}"]`,
    );
    if (!e) return;
    const d = sl.pos - pos(e.getBoundingClientRect())[0];
    if (Math.abs(d) < 1) return;
    const flytt = (v: number) =>
      y ? `translateY(${v}px)` : `translateX(${v}px)`;
    e.style.transition = "none";
    e.style.transform = flytt(d);
    e.getBoundingClientRect();
    e.style.transition = `transform ${DRATID}`;
    e.style.transform = "";
    const t = window.setTimeout(() => (e.style.transition = ""), 320);
    return () => window.clearTimeout(t);
  });

  const erDratt = (p: Plass) =>
    dra !== null && dra.fra.gruppe === p.gruppe && dra.fra.nr === p.nr;

  return {
    dra,
    reg,
    begynn,
    tast,
    /** sant rett etter et drag, så klikket som følger ikke teller */
    draget,
    erDratt,
    /** toppen (eller venstre kant) plassen hadde da draget begynte */
    startPos: (p: Plass) =>
      malt.current.find((m) => m.gruppe === p.gruppe && m.nr === p.nr)?.a,
    /** hele plassen (a til b) da draget begynte */
    startRom: (p: Plass) =>
      malt.current.find((m) => m.gruppe === p.gruppe && m.nr === p.nr),
    byttesMed: (p: Plass) =>
      !!dra?.mal?.bytt && dra.mal.gruppe === p.gruppe && dra.mal.nr === p.nr,
    /** plassen det dratte havner på, mens det dras */
    malPlass: dra ? (dra.mal ? nyPlass(dra.fra, dra.mal) : dra.fra) : null,
    forskyvning: (p: Plass) =>
      dra ? forskyvning(malt.current, dra.fra, dra.mal, p) : 0,
    /** transform for innholdet på plassen: følger pekeren, eller glir unna */
    stil(p: Plass): CSSProperties | undefined {
      if (!dra) return undefined;
      const t = (v: number) =>
        y ? `translateY(${v}px)` : `translateX(${v}px)`;
      if (erDratt(p)) return { transform: t(dra.d), transition: "none" };
      return {
        transform: t(forskyvning(malt.current, dra.fra, dra.mal, p)),
        transition: `transform ${DRATID}`,
      };
    },
  };
}

/**
 * Det som svever mens det dras til et mål. `x`/`y` er pekeren (ved landing:
 * punktet den glir til); kortets øvre venstre hjørne er `x - gx`, `y - gy`.
 */
export type Svev<T> = {
  id: string;
  x: number;
  y: number;
  /** hvor på kortet pekeren tok tak, fra øvre venstre hjørne */
  gx: number;
  gy: number;
  /** kortets størrelse da draget begynte */
  b: number;
  h: number;
  /** målet pekeren er over nå, eller null */
  mal: T | null;
  /** sluppet (eller avbrutt): kortet glir til plassen sin */
  lander: boolean;
};

/**
 * Dra noe over på et mål: et navn til en annen gruppe, et kort til en annen
 * plass, en periode inn på året. Kortet svever med pekeren; ved slipp lander
 * det der `land` sier, og først da utføres flyttingen. Esc lar det gli
 * tilbake dit det ble tatt fra.
 *
 * Kortet tegnes av skjermen selv, `position: fixed` på `hjorne(svev)`, med
 * `pointer-events: none` og klassen `dra-svev` (og `dra-lander` ved landing).
 */
export function useDraTil<T>({
  finn,
  land,
  onSlipp,
  onKlikk,
}: {
  /** målet under pekeren; `under` er elementet der */
  finn: (under: HTMLElement | null, p: Peker, id: string) => T | null;
  /**
   * Hvor kortet lander (øvre venstre hjørne på skjermen) når det slippes på
   * `mal`. Uten svar slippes det der det er.
   */
  land?: (id: string, mal: T | null) => { x: number; y: number } | undefined;
  onSlipp: (id: string, mal: T) => void;
  /** et trykk som aldri ble et drag */
  onKlikk?: (id: string) => void;
}) {
  const [svev, setSvev] = useState<Svev<T> | null>(null);
  const draget = useRef(false);
  const tid = useRef(0);
  const fersk = useRef({ finn, land, onSlipp, onKlikk });
  fersk.current = { finn, land, onSlipp, onKlikk };

  /** `kort`: elementet som svever, om det ikke er det som ble trykket på. */
  function begynn(e: Trykk, id: string, kort?: Element | null) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const r = (kort ?? (e.currentTarget as Element)).getBoundingClientRect();
    const x0 = e.clientX;
    const y0 = e.clientY;
    const gx = x0 - r.left;
    const gy = y0 - r.top;
    let mal: T | null = null;
    let siste: Svev<T> | null = null;
    const sett = (s: Svev<T> | null) => {
      siste = s;
      setSvev(s);
    };

    // Glir til (x, y) og gjør `etter` når det er landet. Målet blir stående
    // markert mens det lander; ved Esc er det ingen mål.
    const landPa = (x: number, y: number, m: T | null, etter: () => void) => {
      if (!siste) return etter();
      sett({ ...siste, x, y, mal: m, lander: true });
      window.clearTimeout(tid.current);
      tid.current = window.setTimeout(() => {
        sett(null);
        etter();
      }, LANDTID);
    };

    folgPeker(e, {
      draget,
      flytt: (p) => {
        const under = document.elementFromPoint(p.x, p.y) as HTMLElement | null;
        mal = fersk.current.finn(under, p, id);
        sett({
          id,
          x: p.x,
          y: p.y,
          gx,
          gy,
          b: r.width,
          h: r.height,
          mal,
          lander: false,
        });
      },
      slipp: () => {
        const m = mal;
        const til = fersk.current.land?.(id, m);
        const utfor = () => {
          if (m !== null) fersk.current.onSlipp(id, m);
        };
        if (til) landPa(til.x + gx, til.y + gy, m, utfor);
        else {
          sett(null);
          utfor();
        }
      },
      avbryt: () => landPa(x0, y0, null, () => {}),
      klikk: () => fersk.current.onKlikk?.(id),
    });
  }

  return {
    svev,
    begynn,
    /** sant rett etter et drag, så klikket som følger ikke teller */
    draget,
    /** øvre venstre hjørne for kortet som svever */
    hjorne: (s: Svev<T>) => ({ left: s.x - s.gx, top: s.y - s.gy }),
  };
}
