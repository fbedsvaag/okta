import { useEffect, useRef, useState } from "react";
import {
  fjernDagFraOkt,
  hentSamtaledager,
  medlemmerAv,
  leggDagIOkt,
  opprettSamtaledag,
  enhetId,
  tilKlokke,
  tilMin,
} from "../../data/samtale";
import {
  endreOppgavekort,
  hentRubrikkmaler,
  kopierRubrikk,
  lagreRubrikkmal,
  nyttOppgavekort,
  settMuntlig,
  slettOppgavekort,
  type Oppgavekort,
  type Rubrikk,
  type Rubrikkmal,
} from "../../data/muntlig";
import { nyId } from "../../db";
import { eleveneI } from "../../data/tidsplan";
import { hentOktvalg, type Oktvalg } from "../../data/vurderinger";
import { Bryter, Steg } from "../../ui/felles";
import { Velger } from "../../ui/Velger";
import { hentGruppesett, type Gruppesett } from "../../data/klassekart";
import { Klikkbar } from "../../ui/Klikkbar";
import type { Muntligdata } from "./MuntligArk";
import {
  Dagmeny,
  iDag,
  plussDag,
  Nydagmeny,
  oktdato,
  usePlanoppsett,
  type LagrePlan,
} from "../tidsplan/Generator";

/**
 * Handlingene i tidsplanen for en muntlig vurdering (usePlanoppsett), med
 * øktene i faget. Brukes av kolonnen og av streken i tidsplanen (39.5).
 */
export function useMuntligOppsett(
  data: Muntligdata,
  lagrePlan: LagrePlan,
  last: () => Promise<void>,
) {
  // Øktene i faget: samtalene kan legges i dem (én plass å velge økt).
  const [okter, setOkter] = useState<Oktvalg[]>([]);
  useEffect(() => {
    void hentOktvalg(data.vurdering.skolearFagId).then(setOkter);
  }, [data.vurdering.skolearFagId, data.dager.length]);
  const titler = data.kort.map((k) => k.tittel).filter((t) => t.trim());
  const okterValg = {
    valg: okter,
    knyttet: data.vurdering.oktIder,
    leggI: async (oktId: string) => {
      const id = await leggDagIOkt(data.skolearId, oktId, data.vurdering.id);
      if (!id) return null;
      const d = (await hentSamtaledager(data.skolearId)).find(
        (x) => x.id === id,
      );
      return d
        ? {
            id: d.id,
            dato: d.dato,
            fra: d.fra,
            til: d.til,
            oktId: d.oktId,
            lunsjFra: null,
            lunsjMin: null,
          }
        : null;
    },
    fjern: fjernDagFraOkt,
  };
  const h = usePlanoppsett({
    kilde: {
      dager: data.dager,
      elever: data.elever,
      rekke: data.rekke,
      harPlan: data.harPlan,
      min: data.oppsett.samtaleMin,
      pause: data.oppsett.pauseMin,
      // Oppgaven hører til plassen; en gruppe har den samme.
      tema: (plass) => data.samtale.get(medlemmerAv(plass)[0])?.tema ?? null,
    },
    gruppe: {
      storrelse: data.oppsett.gruppe,
      sett: (n) => settMuntlig(data.vurdering.id, { gruppe: n }),
    },
    lagrePlan,
    last,
    opprettDag: (d) =>
      opprettSamtaledag(data.skolearId, {
        skolearFagId: data.vurdering.skolearFagId,
        vurderingId: data.vurdering.id,
        til: d.fra,
        ...d,
      }),
    settTider: (min, pause) =>
      settMuntlig(data.vurdering.id, { samtaleMin: min, pauseMin: pause }),
    // Uten økt og frist: neste skoledag, ikke en dag som alt er i gang.
    standardDato:
      data.vurdering.oktDato ?? data.vurdering.frist ?? plussDag(iDag()),
    okter: okterValg,
    trekk: {
      na: data.oppsett.trekkNa,
      titler,
      settNa: (na) => settMuntlig(data.vurdering.id, { trekkNa: na }),
    },
  });
  // Neste økt i faget etter den siste dagen, som ikke alt er brukt.
  const sisteDato = data.dager[data.dager.length - 1]?.dato ?? "";
  const nesteOkt =
    okter
      .filter(
        (o) =>
          o.klokkeslett &&
          o.dato > sisteDato &&
          !data.dager.some((d) => d.oktId === o.id),
      )
      .sort((x, y) => x.dato.localeCompare(y.dato))[0] ?? null;
  return { ...h, okterValg, nesteOkt };
}

export type MuntligOppsett = ReturnType<typeof useMuntligOppsett>;

/**
 * Innstillingene til tidsplanen i Planlegg (39.3, tegningen UnslopSamtaler):
 * en smal kolonne til høyre, i den rekkefølgen de fylles ut. Når (dager,
 * samtale, pause), Hvem (én og én eller i grupper, rekkefølge), Oppgaver,
 * Slik vurderer du, og til slutt sletting. Tidsplanen selv står til venstre.
 */
export function Planlegg({
  data,
  h,
}: {
  data: Muntligdata;
  h: MuntligOppsett;
}) {
  // Lagrede grupper fra Plasser og grupper (41.4).
  const [gruppesett, setGruppesett] = useState<Gruppesett[]>([]);
  useEffect(() => {
    void hentGruppesett("fag", data.vurdering.skolearFagId).then(setGruppesett);
  }, [data.vurdering.skolearFagId]);
  const okterValg = h.okterValg;
  const min = data.oppsett.samtaleMin;
  const pause = data.oppsett.pauseMin;
  const egneDager = data.dager.some((d) => !d.oktId);
  // Står elevene alfabetisk etter fornavn? Ellers er rekkefølgen trukket
  // (eller dratt for hånd).
  const fornavn = new Map(data.elever.map((e) => [e.elevId, e.fornavn]));
  const ider = eleveneI(data.rekke);
  const alfabetisk = ider.every(
    (id, i) =>
      i === 0 ||
      (fornavn.get(ider[i - 1]) ?? "").localeCompare(
        fornavn.get(id) ?? "",
        "nb",
      ) <= 0,
  );

  return (
    <div>
      <Del tittel="Når">
        {data.dager.map((d) => (
          <div key={d.id} className="flex h-9 items-center gap-2.5">
            <span className="min-w-0 flex-1 truncate">
              <Klikkbar
                liten
                tekst={
                  d.dato ? (
                    <span className="inline-block first-letter:uppercase">
                      {oktdato(d.dato)}
                    </span>
                  ) : (
                    "Uten dato"
                  )
                }
              >
                <Dagmeny d={d} endreDag={h.endreDag} fjernDag={h.fjernDag} />
              </Klikkbar>
              <small className="ml-1.5 text-[13px] tabular-nums text-blekk-dempet">
                {d.oktId ? "i økta " : ""}
                {d.fra}
                {d.til && d.oktId ? `–${d.til}` : ""}
              </small>
            </span>
            <button
              onClick={() => void h.fjernDag(d.id)}
              aria-label="Fjern dagen"
              title={d.oktId ? "Ta samtalene ut av økta" : "Fjern dagen"}
              className="grid h-6 w-6 place-items-center rounded text-blekk-svak hover:bg-flate hover:text-blekk"
            >
              ×
            </button>
          </div>
        ))}
        <Klikkbar
          liten
          tekst={<span className="text-aksent">+ Legg til dag</span>}
        >
          {(lukk) => (
            <Nydagmeny
              dager={data.dager}
              okter={okterValg}
              iOkt={h.iOkt}
              nyDag={h.nyDag}
              lukk={lukk}
            />
          )}
        </Klikkbar>
        {data.dager.length === 0 && (
          <p className={hint}>
            Legg til en dag, så legges de {data.elever.length} elevene i{" "}
            {data.vurdering.fagKode} ut med tider.
          </p>
        )}
        <div className={felt}>
          <span>{h.storrelse > 1 ? "Per gruppe" : "Samtale"}</span>
          <Steg
            verdi={`${min} min`}
            minus={min > 1}
            onMinus={() => void h.settTider(Math.max(1, min - 1), pause)}
            onPluss={() => void h.settTider(min + 1, pause)}
          />
          <span>Pause etter</span>
          <Steg
            verdi={`${pause} min`}
            minus={pause > 0}
            onMinus={() => void h.settTider(min, Math.max(0, pause - 1))}
            onPluss={() => void h.settTider(min, pause + 1)}
          />
          {egneDager && (
            <>
              <span>Lunsj</span>
              {h.lunsjFra ? (
                <span className="flex flex-wrap items-center gap-2">
                  <Steg
                    verdi={h.lunsjFra}
                    onMinus={() =>
                      void h.settLunsj(
                        tilKlokke(tilMin(h.lunsjFra!) - 5),
                        h.lunsjMin,
                      )
                    }
                    onPluss={() =>
                      void h.settLunsj(
                        tilKlokke(tilMin(h.lunsjFra!) + 5),
                        h.lunsjMin,
                      )
                    }
                  />
                  <Steg
                    verdi={`${h.lunsjMin} min`}
                    minus={h.lunsjMin > 5}
                    onMinus={() =>
                      void h.settLunsj(h.lunsjFra, Math.max(5, h.lunsjMin - 5))
                    }
                    onPluss={() => void h.settLunsj(h.lunsjFra, h.lunsjMin + 5)}
                  />
                  <button
                    onClick={() => void h.settLunsj(null, h.lunsjMin)}
                    className="text-[13px] text-blekk-svak hover:text-feil"
                  >
                    Ingen
                  </button>
                </span>
              ) : (
                <button
                  onClick={() => void h.settLunsj("11:30", 30)}
                  className="justify-self-start text-aksent hover:underline"
                >
                  + Lunsj
                </button>
              )}
            </>
          )}
        </div>
      </Del>

      <Del tittel="Hvem">
        <Bryter
          verdi={h.storrelse > 1 ? "gruppe" : "en"}
          settVerdi={(x) => void h.settGruppe(x === "gruppe" ? 2 : 1)}
          valg={[
            { id: "en", navn: "Én og én" },
            { id: "gruppe", navn: "I grupper" },
          ]}
        />
        {h.storrelse > 1 && (
          <>
            <div className={felt}>
              <span>Gruppe</span>
              <Steg
                verdi={`${h.storrelse} elever`}
                bredde={84}
                minus={h.storrelse > 2}
                pluss={h.storrelse < 6}
                onMinus={() => void h.settGruppe(Math.max(2, h.storrelse - 1))}
                onPluss={() => void h.settGruppe(Math.min(6, h.storrelse + 1))}
              />
            </div>
            <p className={hint}>
              Går det ikke opp, blir de siste gruppene én større.
            </p>
            {gruppesett.length > 0 && (
              <div className={felt}>
                <span>Bruk grupper</span>
                <Velger
                  verdi=""
                  plassholder="Fra Plasser og grupper"
                  settVerdi={async (id) => {
                    const sett = gruppesett.find((x) => x.id === id);
                    if (!sett) return;
                    // Bare elevene i vurderingen; de som mangler i settet,
                    // legges i den minste gruppa.
                    const med = new Set(data.elever.map((e) => e.elevId));
                    const g = sett.grupper
                      .map((x) => x.filter((id) => med.has(id)))
                      .filter((x) => x.length > 0);
                    const brukt = new Set(g.flat());
                    for (const e of data.elever)
                      if (!brukt.has(e.elevId) && g.length > 0)
                        g.reduce((a, b) => (b.length < a.length ? b : a)).push(
                          e.elevId,
                        );
                    await settMuntlig(data.vurdering.id, {
                      gruppe: Math.max(2, ...g.map((x) => x.length)),
                    });
                    await h.brukRekke(g.map((x) => enhetId(x)));
                  }}
                  valg={gruppesett.map((x) => ({
                    verdi: x.id,
                    tekst: `${x.navn}, ${x.grupper.length} grupper`,
                  }))}
                />
              </div>
            )}
          </>
        )}
        <div className={felt}>
          <span>Rekkefølge</span>
          <span className="flex flex-wrap items-center gap-x-3">
            <Bryter
              verdi={alfabetisk ? "alfa" : "trukket"}
              settVerdi={(x) =>
                x === "alfa" ? h.alfabetisk() : h.trekkRekkefolge()
              }
              valg={[
                { id: "alfa", navn: "Alfabetisk" },
                { id: "trukket", navn: "Trukket" },
              ]}
            />
            {!alfabetisk && (
              <button
                onClick={h.trekkRekkefolge}
                className="text-aksent hover:underline"
              >
                Trekk på nytt
              </button>
            )}
          </span>
        </div>
      </Del>

      <Oppgaver
        data={data}
        trekkNa={data.oppsett.trekkNa}
        settTrekkNa={(na) => void h.settTrekkNa(na)}
        trekkOppgaver={data.dager.length > 0 ? h.trekkOppgaver : undefined}
      />
      <Del tittel="Slik vurderer du">
        <SlikVurdererDu
          vurdering={data.vurdering}
          oppsett={data.oppsett}
          smal
        />
      </Del>
    </div>
  );
}

/** En del av kolonnen: overskrift, innhold, og en strek under. */
function Del({
  tittel,
  tall,
  children,
}: {
  tittel: string;
  /** lite tall etter overskriften: hvor mange oppgaver */
  tall?: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-[22px] border-b border-linje-svak pb-[22px] text-[calc(14px*var(--tekst-skala))]">
      <h3 className="mb-3 flex items-baseline gap-2 font-semibold">
        {tittel}
        {tall !== undefined && (
          <small className="text-[13px] font-normal text-blekk-svak">
            {tall}
          </small>
        )}
      </h3>
      {children}
    </section>
  );
}

const felt =
  "mt-3.5 grid grid-cols-[110px_auto] items-center gap-y-2.5 [&>span:nth-child(odd)]:text-blekk-dempet";
const hint = "mt-2 text-[13px] leading-[19px] text-blekk-svak";

// ------------------------------------------------------ slik vurderer du

export function SlikVurdererDu({
  vurdering: v,
  oppsett,
  smal,
}: {
  vurdering: { id: string; tittel: string };
  oppsett: { rubrikk: Rubrikk; form: "kriterier" | "rubrikk" };
  /** i kolonnen i Planlegg (39.3): ingen boks, alt under hverandre */
  smal?: boolean;
}) {
  const [r, setR] = useState<Rubrikk>(oppsett.rubrikk);
  const [form, setForm] = useState(oppsett.form);
  const [maler, setMaler] = useState<Rubrikkmal[]>([]);
  const [malApen, setMalApen] = useState(false);
  const [malNavn, setMalNavn] = useState<string | null>(null);
  const [lagret, setLagret] = useState(false);
  const venter = useRef<number | null>(null);
  const siste = useRef(r);

  useEffect(() => void hentRubrikkmaler().then(setMaler), []);
  // Lagres litt etter siste tastetrykk, og når arket lukkes.
  useEffect(
    () => () => {
      if (venter.current !== null) {
        window.clearTimeout(venter.current);
        void settMuntlig(v.id, { rubrikk: siste.current });
      }
    },
    [v.id],
  );
  function endre(ny: Rubrikk) {
    setR(ny);
    siste.current = ny;
    if (venter.current !== null) window.clearTimeout(venter.current);
    venter.current = window.setTimeout(() => {
      venter.current = null;
      void settMuntlig(v.id, { rubrikk: ny });
    }, 600);
  }
  const krit = (i: number, f: (k: Rubrikk["kriterier"][number]) => void) => {
    const ny = structuredClone(r);
    f(ny.kriterier[i]);
    endre(ny);
  };

  const bryter = (
    <Bryter
      verdi={form}
      settVerdi={(f) => {
        const ny = f === "rubrikk" ? "rubrikk" : "kriterier";
        setForm(ny);
        void settMuntlig(v.id, { form: ny });
      }}
      valg={[
        { id: "kriterier", navn: "Kriterier" },
        { id: "rubrikk", navn: "Rubrikk" },
      ]}
    />
  );
  const malKnapper = (
    <>
      <span className="relative">
        <button
          onClick={() => setMalApen((a) => !a)}
          className="h-[30px] rounded-vanlig border border-linje-sterk bg-ark px-3 text-[13px] hover:bg-flate"
        >
          Lagrede rubrikker{" "}
          <span className="text-[11px] text-blekk-svak">⌄</span>
        </button>
        {malApen && (
          <div className="glass-meny absolute right-0 top-9 z-[60] w-[280px] rounded-[14px] p-1.5">
            {maler.length === 0 && (
              <p className="px-2 py-2 text-liten text-blekk-svak">
                Ingen lagrede rubrikker ennå.
              </p>
            )}
            {maler.map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  endre(kopierRubrikk(m.rubrikk));
                  setForm("rubrikk");
                  void settMuntlig(v.id, { form: "rubrikk" });
                  setMalApen(false);
                }}
                className="block w-full rounded-[9px] px-2.5 py-1.5 text-left hover:bg-flate"
              >
                <b className="block text-[13px] font-medium">{m.navn}</b>
                <small className="text-liten text-blekk-svak">
                  {m.rubrikk.kriterier.length} kriterier,{" "}
                  {m.rubrikk.nivaer.length} nivåer
                </small>
              </button>
            ))}
            <p className="px-2 pb-0.5 pt-1.5 text-liten text-blekk-svak">
              Velg for å bruke en kopi her. Malen endres ikke.
            </p>
          </div>
        )}
      </span>
      {malNavn === null ? (
        <button
          onClick={() => setMalNavn(v.tittel)}
          className="h-[30px] rounded-vanlig border border-linje-sterk bg-ark px-3 text-[13px] hover:bg-flate"
        >
          {lagret ? "Lagret som mal ✓" : "Lagre som mal"}
        </button>
      ) : (
        <input
          autoFocus
          value={malNavn}
          onChange={(e) => setMalNavn(e.target.value)}
          onBlur={() => setMalNavn(null)}
          onKeyDown={async (e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setMalNavn(null);
            }
            if (e.key === "Enter" && malNavn.trim()) {
              await lagreRubrikkmal(malNavn.trim(), r);
              setMalNavn(null);
              setLagret(true);
              setMaler(await hentRubrikkmaler());
            }
          }}
          placeholder="Navn på malen ↵"
          className="h-[30px] w-48 rounded-full bg-ark px-3 text-[13px] shadow-[inset_0_0_0_1.5px_var(--color-aksent)] outline-none"
        />
      )}
    </>
  );

  return (
    <section className={smal ? "" : "mb-5 rounded-[14px] bg-flate-svak p-4"}>
      {smal ? (
        <div className="mb-1">{bryter}</div>
      ) : (
        <div className="mb-2.5 flex flex-wrap items-center gap-2.5">
          <h3 className="text-[13px] font-semibold">Slik vurderer du</h3>
          {bryter}
          <span className="flex-1" />
          {malKnapper}
        </div>
      )}
      {form === "rubrikk" && smal ? (
        // Smal: ett kriterium om gangen, nivåene under hverandre.
        <div className="mt-2 flex flex-col gap-4">
          <div className="flex flex-wrap gap-1">
            {r.nivaer.map((n, i) => (
              <input
                key={n.id}
                value={n.navn}
                aria-label="Nivå"
                onChange={(e) => {
                  const ny = structuredClone(r);
                  ny.nivaer[i].navn = e.target.value;
                  endre(ny);
                }}
                className="w-[96px] min-w-0 rounded-md bg-transparent px-1.5 py-1 text-[13px] text-blekk-dempet outline-none shadow-[inset_0_0_0_1px_var(--color-linje-svak)] focus:shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
              />
            ))}
          </div>
          {r.kriterier.map((k, i) => (
            <div key={k.id} className="flex flex-col gap-1.5">
              <div className="flex items-start gap-1.5">
                <textarea
                  value={k.tekst}
                  placeholder="Kriterium"
                  rows={2}
                  onChange={(e) => krit(i, (x) => (x.tekst = e.target.value))}
                  className={`${celle} min-h-0 flex-1 font-medium`}
                />
                <Fjern
                  onKlikk={() =>
                    endre({
                      ...r,
                      kriterier: r.kriterier.filter((x) => x.id !== k.id),
                    })
                  }
                />
              </div>
              {r.nivaer.map((n) => (
                <label key={n.id} className="ml-3 block">
                  <span className="text-[12.5px] text-blekk-svak">
                    {n.navn}
                  </span>
                  <textarea
                    value={k.celler[n.id] ?? ""}
                    placeholder="Beskriv nivået"
                    rows={2}
                    onChange={(e) =>
                      krit(i, (x) => (x.celler[n.id] = e.target.value))
                    }
                    className={`${celle} block w-full`}
                  />
                </label>
              ))}
            </div>
          ))}
          <div className="flex flex-wrap gap-3.5">
            <button
              onClick={() =>
                endre({
                  ...r,
                  kriterier: [
                    ...r.kriterier,
                    { id: nyId(), tekst: "", celler: {} },
                  ],
                })
              }
              className="text-aksent hover:underline"
            >
              + Kriterium
            </button>
            <button
              onClick={() =>
                endre({
                  ...r,
                  nivaer: [...r.nivaer, { id: nyId(), navn: "Nytt nivå" }],
                })
              }
              className="text-aksent hover:underline"
            >
              + Nivå
            </button>
            {r.nivaer.length > 2 && (
              <button
                onClick={() => endre({ ...r, nivaer: r.nivaer.slice(0, -1) })}
                className="text-blekk-svak hover:text-feil"
              >
                − Siste nivå
              </button>
            )}
          </div>
          <p className="text-[13px] text-blekk-svak">
            Nivåene står fra lavest til høyest.
          </p>
        </div>
      ) : form === "rubrikk" ? (
        <div>
          <div
            className="grid items-center gap-1.5"
            style={{
              gridTemplateColumns: `130px repeat(${r.nivaer.length}, minmax(0,1fr)) 22px`,
            }}
          >
            <span />
            {r.nivaer.map((n, i) => (
              <input
                key={n.id}
                value={n.navn}
                onChange={(e) => {
                  const ny = structuredClone(r);
                  ny.nivaer[i].navn = e.target.value;
                  endre(ny);
                }}
                className="min-w-0 rounded-md bg-transparent px-1.5 py-1 text-etikettfelt text-blekk-svak outline-none hover:bg-ark focus:bg-ark focus:shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
              />
            ))}
            <span />
            {r.kriterier.map((k, i) => (
              <Rad key={k.id}>
                <textarea
                  value={k.tekst}
                  placeholder="Kriterium"
                  rows={3}
                  onChange={(e) => krit(i, (x) => (x.tekst = e.target.value))}
                  className={`${celle} font-medium`}
                />
                {r.nivaer.map((n) => (
                  <textarea
                    key={n.id}
                    value={k.celler[n.id] ?? ""}
                    placeholder="Beskriv nivået"
                    rows={3}
                    onChange={(e) =>
                      krit(i, (x) => (x.celler[n.id] = e.target.value))
                    }
                    className={celle}
                  />
                ))}
                <Fjern
                  onKlikk={() =>
                    endre({
                      ...r,
                      kriterier: r.kriterier.filter((x) => x.id !== k.id),
                    })
                  }
                />
              </Rad>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-3.5">
            <button
              onClick={() =>
                endre({
                  ...r,
                  kriterier: [
                    ...r.kriterier,
                    { id: nyId(), tekst: "", celler: {} },
                  ],
                })
              }
              className="text-[13px] text-aksent hover:underline"
            >
              + Kriterium
            </button>
            <button
              onClick={() =>
                endre({
                  ...r,
                  nivaer: [...r.nivaer, { id: nyId(), navn: "Nytt nivå" }],
                })
              }
              className="text-[13px] text-aksent hover:underline"
            >
              + Nivå
            </button>
            {r.nivaer.length > 2 && (
              <button
                onClick={() => endre({ ...r, nivaer: r.nivaer.slice(0, -1) })}
                className="text-[13px] text-blekk-svak hover:text-feil"
              >
                − Siste nivå
              </button>
            )}
            <span className="text-liten text-blekk-svak">
              Nivåene står fra lavest til høyest.
            </span>
          </div>
        </div>
      ) : (
        <div>
          {r.kriterier.map((k, i) => (
            <div key={k.id} className="flex items-center gap-1.5">
              <span className="w-4 text-center text-blekk-svakest">☐</span>
              <input
                value={k.tekst}
                placeholder="Kriterium"
                onChange={(e) => krit(i, (x) => (x.tekst = e.target.value))}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  const ny = structuredClone(r);
                  ny.kriterier.splice(i + 1, 0, {
                    id: nyId(),
                    tekst: "",
                    celler: {},
                  });
                  endre(ny);
                  fokusEtter(`[data-krit="${i + 1}"]`);
                }}
                data-krit={i}
                className={inn}
              />
              <Fjern
                onKlikk={() =>
                  endre({
                    ...r,
                    kriterier: r.kriterier.filter((x) => x.id !== k.id),
                  })
                }
              />
            </div>
          ))}
          <button
            onClick={() =>
              endre({
                ...r,
                kriterier: [
                  ...r.kriterier,
                  { id: nyId(), tekst: "", celler: {} },
                ],
              })
            }
            className="ml-[22px] mt-1.5 text-[12.5px] text-aksent hover:underline"
          >
            + Kriterium
          </button>
          <p
            className={
              smal
                ? "mt-2 text-[13px] leading-[19px] text-blekk-svak"
                : "ml-[22px] mt-1.5 text-liten text-blekk-svak"
            }
          >
            {smal
              ? "Krysses av for hver elev under samtalen. Velg Rubrikk for å beskrive nivåer."
              : "Krysses av for hver elev. Bytt til Rubrikk for å beskrive nivåer."}
          </p>
        </div>
      )}
      {smal && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {malKnapper}
        </div>
      )}
    </section>
  );
}

const celle =
  "min-h-[52px] min-w-0 resize-none rounded-lg bg-ark px-2 py-1.5 text-[12.5px] leading-snug outline-none shadow-[inset_0_0_0_1px_var(--color-linje-svak)] placeholder:text-blekk-svakest focus:shadow-[inset_0_0_0_1.5px_var(--color-aksent)]";
const inn =
  "min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-[3px] text-[13px] outline-none placeholder:text-blekk-svakest hover:bg-flate-svak focus:bg-ark focus:shadow-[inset_0_0_0_1.5px_var(--color-aksent)]";

function Rad({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function Fjern({ onKlikk, tittel }: { onKlikk: () => void; tittel?: string }) {
  return (
    <button
      onClick={onKlikk}
      title={tittel ?? "Fjern"}
      className="px-1 text-[15px] text-blekk-svakest hover:text-feil"
    >
      ×
    </button>
  );
}

function fokusEtter(velger: string) {
  window.setTimeout(
    () => document.querySelector<HTMLInputElement>(velger)?.focus(),
    30,
  );
}

// -------------------------------------------------------------- oppgaver

function Oppgaver({
  data,
  trekkNa,
  settTrekkNa,
  trekkOppgaver,
}: {
  data: Muntligdata;
  trekkNa: boolean;
  settTrekkNa: (na: boolean) => void;
  /** «Trekk oppgaver»: hver plass trekker en; uten den, ingen knapp */
  trekkOppgaver?: () => void;
}) {
  const v = data.vurdering;
  const [kort, setKort] = useState<Oppgavekort[]>(data.kort);
  const [flere, setFlere] = useState(data.oppsett.trekkFlere);
  const venter = useRef(new Map<string, number>());

  // Nye kort fra basen (et nytt kort er lagt til) tas inn, uten å
  // overskrive det som skrives.
  useEffect(() => {
    setKort((k) => data.kort.map((d) => k.find((x) => x.id === d.id) ?? d));
  }, [data.kort]);

  function endre(id: string, f: (k: Oppgavekort) => Oppgavekort) {
    setKort((alle) => {
      const ny = alle.map((k) => (k.id === id ? f(k) : k));
      const k = ny.find((x) => x.id === id)!;
      const t = venter.current.get(id);
      if (t) window.clearTimeout(t);
      venter.current.set(
        id,
        window.setTimeout(() => {
          venter.current.delete(id);
          void endreOppgavekort(id, k);
        }, 500),
      );
      return ny;
    });
  }
  // Det som venter, lagres når arket lukkes.
  const ferske = useRef(kort);
  ferske.current = kort;
  useEffect(
    () => () => {
      for (const [id, t] of venter.current) {
        window.clearTimeout(t);
        const k = ferske.current.find((x) => x.id === id);
        if (k) void endreOppgavekort(id, k);
      }
    },
    [],
  );

  const nyOppgave = async () => {
    const id = await nyttOppgavekort(v.id, kort.length + 1);
    setKort((a) => [
      ...a,
      { id, nr: a.length + 1, tittel: "", beskrivelse: "", sporsmal: [""] },
    ]);
  };
  const harTitler = kort.some((k) => k.tittel.trim());

  return (
    <Del tittel="Oppgaver" tall={kort.length}>
      <Bryter
        verdi={trekkNa ? "na" : "under"}
        settVerdi={(x) => settTrekkNa(x === "na")}
        valg={[
          { id: "na", navn: "Trekkes nå" },
          { id: "under", navn: "Trekkes under samtalen" },
        ]}
      />
      {kort.length === 0 && (
        <p className="mb-2 mt-2.5 text-blekk-dempet">
          Ingen oppgaver ennå. Hver elev trekker én, og spørsmålene står klare
          under samtalen.
        </p>
      )}
      <div className="mt-3 flex flex-col gap-3">
        {kort.map((k, ki) => (
          <div
            key={k.id}
            className="rounded-[14px] bg-ark px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-linje-svak)]"
          >
            <div className="flex items-center gap-2">
              <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[7px] bg-flate text-[11.5px] font-semibold text-blekk-dempet">
                {ki + 1}
              </span>
              <input
                value={k.tittel}
                placeholder="Tittel på oppgaven"
                onChange={(e) =>
                  endre(k.id, (x) => ({ ...x, tittel: e.target.value }))
                }
                className={`${inn} text-[14px] font-semibold`}
              />
              <Fjern
                tittel="Fjern oppgaven"
                onKlikk={async () => {
                  setKort((a) => a.filter((x) => x.id !== k.id));
                  await slettOppgavekort(k.id);
                }}
              />
            </div>
            <input
              value={k.beskrivelse}
              placeholder="Kort om caset (valgfritt)"
              onChange={(e) =>
                endre(k.id, (x) => ({ ...x, beskrivelse: e.target.value }))
              }
              className={`${inn} mb-2 ml-[30px] mt-0.5 w-[calc(100%-30px)] text-blekk-dempet`}
            />
            <p className="mb-1 ml-[30px] text-liten text-blekk-svak">
              Spørsmål du kan stille
            </p>
            {k.sporsmal.map((q, qi) => (
              <div key={qi} className="ml-6 flex items-center gap-1.5">
                <span className="w-4 text-center text-[12px] text-blekk-svakest">
                  ?
                </span>
                <input
                  value={q}
                  placeholder="Nytt spørsmål"
                  data-q={`${k.id}-${qi}`}
                  onChange={(e) =>
                    endre(k.id, (x) => ({
                      ...x,
                      sporsmal: x.sporsmal.map((s, i) =>
                        i === qi ? e.target.value : s,
                      ),
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    endre(k.id, (x) => {
                      const s = [...x.sporsmal];
                      s.splice(qi + 1, 0, "");
                      return { ...x, sporsmal: s };
                    });
                    fokusEtter(`[data-q="${k.id}-${qi + 1}"]`);
                  }}
                  className={inn}
                />
                <Fjern
                  onKlikk={() =>
                    endre(k.id, (x) => ({
                      ...x,
                      sporsmal: x.sporsmal.filter((_, i) => i !== qi),
                    }))
                  }
                />
              </div>
            ))}
            <button
              onClick={() => {
                endre(k.id, (x) => ({ ...x, sporsmal: [...x.sporsmal, ""] }));
                fokusEtter(`[data-q="${k.id}-${k.sporsmal.length}"]`);
              }}
              className="ml-[30px] mt-1 text-[12.5px] text-aksent hover:underline"
            >
              + Spørsmål
            </button>
          </div>
        ))}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4">
        <button onClick={nyOppgave} className="text-aksent hover:underline">
          + Ny oppgave
        </button>
        {trekkOppgaver && harTitler && (
          <button
            onClick={trekkOppgaver}
            title={
              data.oppsett.gruppe > 1
                ? "Hver gruppe trekker en oppgave. Rekkefølgen står."
                : "Hver elev trekker en oppgave. Rekkefølgen står."
            }
            className="text-aksent hover:underline"
          >
            Trekk oppgaver
          </button>
        )}
      </div>
      <label className="mt-3 flex cursor-pointer select-none items-center gap-2.5">
        <input
          type="checkbox"
          checked={flere}
          onChange={(e) => {
            setFlere(e.target.checked);
            void settMuntlig(v.id, { trekkFlere: e.target.checked });
          }}
          className="h-4 w-4 accent-[var(--color-aksent)]"
        />
        Samme oppgave kan trekkes flere ganger
      </label>
    </Del>
  );
}
