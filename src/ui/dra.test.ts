import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  finnMal,
  folgPeker,
  forskyvning,
  nyPlass,
  rullefart,
  tastMal,
} from "./dra";

// Fire rader à 40 px i én gruppe: 0–40, 40–80, 80–120, 120–160.
const rader = [0, 1, 2, 3].map((nr) => ({
  gruppe: 0,
  nr,
  a: nr * 40,
  b: nr * 40 + 40,
}));
const fra = { gruppe: 0, nr: 0 };

describe("finnMal", () => {
  it("lar naboen stå til kortet dekker 30 % av den", () => {
    // 11 px ned dekker 11/40 < 30 % av rad 1.
    expect(finnMal(rader, fra, 11)).toMatchObject({ nr: 1, etter: false });
    // 13 px dekker over 30 %: kortet er forbi rad 1.
    expect(finnMal(rader, fra, 13)).toMatchObject({ nr: 2, etter: false });
  });

  it("havner etter den siste når kortet er dratt forbi alle", () => {
    expect(finnMal(rader, fra, 400)).toMatchObject({ nr: 3, etter: true });
  });

  it("bytter med det det står over når gruppa er full", () => {
    const to = [
      { gruppe: 0, nr: 0, a: 0, b: 40 },
      { gruppe: 1, nr: 0, a: 100, b: 140 },
    ];
    expect(finnMal(to, fra, 100, (g) => g === 1)).toMatchObject({
      gruppe: 1,
      nr: 0,
      bytt: true,
    });
  });

  it("virker likt vannrett, med ulike lengder", () => {
    // Feltene i tidslinjen: 0–100, 100–130, 130–190.
    const felt = [
      { gruppe: 0, nr: 0, a: 0, b: 100 },
      { gruppe: 0, nr: 1, a: 100, b: 130 },
      { gruppe: 0, nr: 2, a: 130, b: 190 },
    ];
    expect(finnMal(felt, fra, 8)).toMatchObject({ nr: 1 });
    expect(finnMal(felt, fra, 40)).toMatchObject({ nr: 2 });
  });
});

describe("nyPlass", () => {
  it("regner om til plassen i lista etter at det dratte er tatt ut", () => {
    expect(
      nyPlass(fra, { gruppe: 0, nr: 2, etter: false, bytt: false }),
    ).toEqual({ gruppe: 0, nr: 1 });
    expect(
      nyPlass(
        { gruppe: 0, nr: 3 },
        { gruppe: 0, nr: 1, etter: false, bytt: false },
      ),
    ).toEqual({
      gruppe: 0,
      nr: 1,
    });
    expect(
      nyPlass(fra, { gruppe: 0, nr: 3, etter: true, bytt: false }),
    ).toEqual({
      gruppe: 0,
      nr: 3,
    });
  });
});

describe("forskyvning", () => {
  it("lar radene mellom glir en plass opp", () => {
    const mal = { gruppe: 0, nr: 2, etter: true, bytt: false };
    expect(forskyvning(rader, fra, mal, { gruppe: 0, nr: 1 })).toBe(-40);
    expect(forskyvning(rader, fra, mal, { gruppe: 0, nr: 2 })).toBe(-40);
    expect(forskyvning(rader, fra, mal, { gruppe: 0, nr: 3 })).toBe(0);
  });

  it("flytter så langt det dratte er langt, når feltene er ulike", () => {
    const felt = [
      { gruppe: 0, nr: 0, a: 0, b: 100 },
      { gruppe: 0, nr: 1, a: 102, b: 132 },
    ];
    const mal = { gruppe: 0, nr: 1, etter: true, bytt: false };
    expect(forskyvning(felt, fra, mal, { gruppe: 0, nr: 1 })).toBe(-102);
  });

  it("står stille når de bytter plass", () => {
    const mal = { gruppe: 0, nr: 2, etter: false, bytt: true };
    expect(forskyvning(rader, fra, mal, { gruppe: 0, nr: 1 })).toBe(0);
  });
});

describe("bytte i en liste der hver rad er sin egen gruppe (Økter)", () => {
  const rader = [0, 1, 2].map((i) => ({
    gruppe: i,
    nr: 0,
    a: i * 30,
    b: i * 30 + 30,
  }));
  const fra = { gruppe: 1, nr: 0 };

  it("bytter ikke med noen så lenge midten står på egen plass", () => {
    expect(finnMal(rader, fra, 5, () => true)?.bytt).toBeFalsy();
    expect(finnMal(rader, fra, -10, () => true)?.bytt).toBeFalsy();
  });

  it("bytter med raden midten står over", () => {
    expect(finnMal(rader, fra, 20, () => true)).toMatchObject({
      gruppe: 2,
      bytt: true,
    });
    expect(finnMal(rader, fra, -20, () => true)).toMatchObject({
      gruppe: 0,
      bytt: true,
    });
  });
});

describe("tastMal (⌥↑/↓)", () => {
  const plasser = [
    { gruppe: 0, nr: 0 },
    { gruppe: 0, nr: 1 },
    { gruppe: 0, nr: 2 },
    { gruppe: 1, nr: 0 },
    { gruppe: 1, nr: 1 },
  ];

  it("flytter ett hakk innen gruppa", () => {
    const opp = tastMal(plasser, { gruppe: 0, nr: 1 }, -1)!;
    expect(nyPlass({ gruppe: 0, nr: 1 }, opp)).toEqual({ gruppe: 0, nr: 0 });
    const ned = tastMal(plasser, { gruppe: 0, nr: 1 }, 1)!;
    expect(nyPlass({ gruppe: 0, nr: 1 }, ned)).toEqual({ gruppe: 0, nr: 2 });
  });

  it("går over i nabogruppa forbi enden", () => {
    const ned = tastMal(plasser, { gruppe: 0, nr: 2 }, 1)!;
    expect(nyPlass({ gruppe: 0, nr: 2 }, ned)).toEqual({ gruppe: 1, nr: 0 });
    const opp = tastMal(plasser, { gruppe: 1, nr: 0 }, -1)!;
    expect(nyPlass({ gruppe: 1, nr: 0 }, opp)).toEqual({ gruppe: 0, nr: 3 });
  });

  it("står stille i enden av lista", () => {
    expect(tastMal(plasser, { gruppe: 0, nr: 0 }, -1)).toBeNull();
    expect(tastMal(plasser, { gruppe: 1, nr: 1 }, 1)).toBeNull();
  });

  it("bytter når nabogruppa er full", () => {
    expect(tastMal(plasser, { gruppe: 1, nr: 0 }, -1, () => true)).toEqual({
      gruppe: 0,
      nr: 2,
      etter: false,
      bytt: true,
    });
  });
});

describe("rullefart (autoscroll nær kanten)", () => {
  it("står stille inne på flaten", () => {
    expect(rullefart(300, 0, 600)).toBe(0);
  });

  it("ruller opp nær toppen og ned nær bunnen, raskere jo nærmere", () => {
    expect(rullefart(40, 0, 600)).toBeLessThan(0);
    expect(rullefart(5, 0, 600)).toBeLessThan(rullefart(40, 0, 600));
    expect(rullefart(590, 0, 600)).toBeGreaterThan(0);
  });

  it("har en øvre fart, også langt utenfor", () => {
    expect(rullefart(-5000, 0, 600)).toBe(-24);
    expect(rullefart(9000, 0, 600)).toBe(24);
  });

  it("ruller ikke en flate som er for lav til å ha to kanter", () => {
    expect(rullefart(5, 0, 100)).toBe(0);
  });
});

describe("folgPeker", () => {
  // En liten falsk nettleser: vinduet er en EventTarget, uten rulleflater.
  const ekte = { window: globalThis.window, document: globalThis.document };
  beforeEach(() => {
    vi.useFakeTimers();
    const vindu = Object.assign(new EventTarget(), {
      setTimeout: globalThis.setTimeout,
      getSelection: () => null,
    });
    Object.assign(globalThis, {
      window: vindu,
      document: { documentElement: { dataset: {} } },
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    Object.assign(globalThis, ekte);
  });

  const trykk = (x = 0, y = 0) =>
    ({
      clientX: x,
      clientY: y,
      button: 0,
      currentTarget: { parentElement: null },
    }) as unknown as Parameters<typeof folgPeker>[0];
  const peker = (type: string, x: number, y: number) =>
    window.dispatchEvent(
      Object.assign(new Event(type), { clientX: x, clientY: y }),
    );
  const tast = (key: string) =>
    window.dispatchEvent(Object.assign(new Event("keydown"), { key }));

  function logg() {
    const l: string[] = [];
    const draget = { current: false };
    folgPeker(trykk(), {
      draget,
      start: () => l.push("start"),
      flytt: (p) => l.push(`flytt ${p.dx},${p.dy}`),
      slipp: (p) => l.push(`slipp ${p.dx},${p.dy}`),
      avbryt: () => l.push("avbryt"),
      klikk: () => l.push("klikk"),
    });
    return { l, draget };
  }

  it("blir et drag først etter 4 px", () => {
    const { l } = logg();
    peker("pointermove", 2, 2);
    expect(l).toEqual([]);
    peker("pointermove", 4, 0);
    expect(l).toEqual(["start", "flytt 4,0"]);
  });

  it("et trykk uten bevegelse er et klikk", () => {
    const { l, draget } = logg();
    peker("pointerup", 1, 1);
    expect(l).toEqual(["klikk"]);
    expect(draget.current).toBe(false);
  });

  it("klikket rett etter et drag teller ikke", () => {
    const { l, draget } = logg();
    peker("pointermove", 0, 10);
    peker("pointerup", 0, 12);
    expect(l[l.length - 1]).toBe("slipp 0,12");
    expect(draget.current).toBe(true);
    vi.runAllTimers();
    expect(draget.current).toBe(false);
  });

  it("Esc avbryter, og slippet etterpå gjør ingenting", () => {
    const { l } = logg();
    peker("pointermove", 0, 20);
    tast("Escape");
    peker("pointermove", 0, 40);
    peker("pointerup", 0, 40);
    expect(l).toEqual(["start", "flytt 0,20", "avbryt"]);
  });

  it("Esc før det er blitt et drag, slipper gjennom", () => {
    const { l } = logg();
    tast("Escape");
    peker("pointerup", 0, 0);
    expect(l).toEqual(["klikk"]);
  });
});
