import {
  endreSamtaledag,
  slettSamtaledag,
  stokk,
  tildelTema,
  tilKlokke,
  tilMin,
  type Samtaledag,
} from "../../data/samtale";
import {
  eleveneI,
  iGrupper,
  oppsummering,
  type Tidsplandag,
  type Utlagtdag,
} from "../../data/tidsplan";
import { Bryter } from "../../ui/felles";
import { Velger } from "../../ui/Velger";
import { Klikkbar } from "../../ui/Klikkbar";
import type { Oktvalg } from "../../data/vurderinger";

/**
 * Tidsplangeneratoren (ARBEIDSLISTE 28.2b), felles for muntlig vurdering og
 * mentorsamtalene (29.6): dager, starttid, minutter per elev, pause, lunsj,
 * trukket eller alfabetisk rekkefølge. Alle tider regnes ut på nytt med en
 * gang.
 *
 * Med `gruppe` (muntlig, 34.2) kan samtalene holdes i grupper: rekkefølgen
 * er da plasser, og en plass er en elev eller en gruppe (data/tidsplan.ts).
 */

export type LagrePlan = (
  /** plassene i rekkefølge: elever, eller grupper */
  rekke: string[],
  /** oppgaven på plassen */
  tema: (plass: string) => string | null,
  dager?: Tidsplandag[],
  min?: number,
  pause?: number,
) => Promise<void>;

export type Plankilde = {
  dager: Samtaledag[];
  elever: { elevId: string; fornavn: string }[];
  rekke: string[];
  harPlan: boolean;
  min: number;
  pause: number;
  /** temaet (oppgaven) eleven har nå */
  tema: (elevId: string) => string | null;
};

export function tilTidsplandager(dager: Samtaledag[]): Tidsplandag[] {
  return dager.map((d) => ({
    id: d.id,
    dato: d.dato,
    fra: d.fra,
    lunsjFra: d.lunsjFra,
    lunsjMin: d.lunsjMin,
    oktId: d.oktId,
    til: d.til,
  }));
}

/** Alt generatoren gjør, uten tegningen: delt med muntligs oppsett (39.3). */
export type Planoppsett = Omit<
  Parameters<typeof Generator>[0],
  "tittel" | "utlagt" | "tom"
>;

/**
 * Handlingene i tidsplanen: dager, tider, lunsj, grupper, rekkefølge og
 * trekning. Hver endring skrives og legges ut på nytt med en gang.
 */
export function usePlanoppsett({
  kilde: k,
  lagrePlan,
  last,
  opprettDag,
  settTider: lagreTider,
  standardDato,
  trekk,
  okter,
  gruppe,
  sluttFor,
}: Planoppsett) {
  const tp = () => tilTidsplandager(k.dager);
  const storrelse = gruppe?.storrelse ?? 1;
  // En ny rekkefølge deles i grupper når samtalene holdes slik.
  const plasser = (elever: string[]) =>
    storrelse > 1 ? iGrupper(elever, storrelse) : elever;
  // Før planen finnes, står elevene én og én: da deles de først.
  const rekkeNa = () => (k.harPlan ? k.rekke : plasser(eleveneI(k.rekke)));

  const temaNa = (rekke: string[]) => {
    if (!trekk?.na) return k.tema;
    const kart = tildelTema(rekke, trekk.titler);
    return (id: string) => kart.get(id) ?? null;
  };
  /**
   * Planen finnes så snart det er dager (39.4): hver endring skriver den
   * ut på nytt med en gang, også før den er lagret første gang.
   */
  async function skriv(
    dager: Tidsplandag[],
    rekke = rekkeNa(),
    min?: number,
    pause?: number,
  ) {
    if (dager.length === 0) return last();
    await lagrePlan(
      rekke,
      k.harPlan ? k.tema : temaNa(rekke),
      dager,
      min,
      pause,
    );
  }

  async function settGruppe(n: number) {
    if (!gruppe) return;
    await gruppe.sett(n);
    // Elevene blir stående i rekkefølgen sin, og deles på nytt.
    await skriv(tp(), iGrupper(k.rekke, n));
  }
  const lunsj = k.dager.find((d) => d.lunsjFra) ?? null;
  const lunsjFra = lunsj?.lunsjFra ?? null;
  const lunsjMin = lunsj?.lunsjMin ?? 30;

  async function nyDag() {
    const siste = k.dager[k.dager.length - 1];
    const dato = siste?.dato ? plussDag(siste.dato) : standardDato;
    const fra = siste?.fra ?? "08:30";
    const ny = {
      dato,
      fra,
      lunsjFra,
      lunsjMin: lunsjFra ? lunsjMin : null,
      ...(sluttFor ? { til: sluttFor(fra) } : {}),
    };
    const id = await opprettDag(ny);
    // Første dag: elevene legges ut i rekkefølgen som står, alfabetisk.
    await skriv([...tp(), { id, ...ny }]);
  }

  async function endreDag(id: string, felter: Partial<Tidsplandag>) {
    await endreSamtaledag(id, {
      ...(felter.dato !== undefined && { dato: felter.dato }),
      ...(felter.fra !== undefined && { fra: felter.fra }),
    });
    await skriv(tp().map((d) => (d.id === id ? { ...d, ...felter } : d)));
  }

  async function iOkt(oktId: string) {
    if (!okter) return;
    const ny = await okter.leggI(oktId);
    if (!ny) return;
    await skriv([...tp(), ny]);
  }

  async function fjernDag(id: string) {
    const dag = k.dager.find((d) => d.id === id);
    // En dag i en økt løses fra økta, så vurderingen ikke henger igjen der.
    if (dag?.oktId && okter) await okter.fjern(id);
    else await slettSamtaledag(id);
    await skriv(tp().filter((d) => d.id !== id));
  }

  async function settLunsj(fra: string | null, min: number) {
    // En økt har ingen lunsj i seg.
    for (const d of k.dager.filter((x) => !x.oktId))
      await endreSamtaledag(d.id, {
        lunsj_fra: fra,
        lunsj_min: fra ? min : null,
      });
    await skriv(
      tp().map((d) => ({ ...d, lunsjFra: fra, lunsjMin: fra ? min : null })),
    );
  }

  async function settTider(min: number, pause: number) {
    await lagreTider(min, pause);
    await skriv(tp(), undefined, min, pause);
  }

  /** Ny, trukket rekkefølge; oppgavene trekkes med når de trekkes nå. */
  function trekkRekkefolge() {
    const rekke = plasser(stokk(k.elever.map((e) => e.elevId)));
    void lagrePlan(rekke, temaNa(rekke));
  }
  /** Elevene alfabetisk etter fornavn. */
  function alfabetisk() {
    const rekke = plasser(
      [...k.elever]
        .sort((a, b) => a.fornavn.localeCompare(b.fornavn, "nb"))
        .map((e) => e.elevId),
    );
    void lagrePlan(rekke, k.harPlan ? k.tema : temaNa(rekke));
  }
  /** Hver plass trekker en oppgave; rekkefølgen står. */
  function trekkOppgaver() {
    if (!trekk) return;
    const rekke = rekkeNa();
    const kart = tildelTema(rekke, trekk.titler);
    void lagrePlan(rekke, (id) => kart.get(id) ?? null);
  }
  async function settTrekkNa(na: boolean) {
    if (!trekk) return;
    await trekk.settNa(na);
    if (na && k.dager.length > 0 && trekk.titler.length > 0) {
      const rekke = rekkeNa();
      const kart = tildelTema(rekke, trekk.titler);
      await lagrePlan(rekke, (id) => k.tema(id) ?? kart.get(id) ?? null);
    }
  }

  /** En ferdig rekkefølge, som grupper fra et lagret gruppesett (41.4). */
  async function brukRekke(rekke: string[]) {
    await skriv(tp(), rekke);
  }

  return {
    storrelse,
    brukRekke,
    rekkeNa,
    lunsjFra,
    lunsjMin,
    nyDag,
    endreDag,
    iOkt,
    fjernDag,
    settLunsj,
    settTider,
    settGruppe,
    trekkRekkefolge,
    alfabetisk,
    trekkOppgaver,
    settTrekkNa,
  };
}

export function Generator({
  kilde: k,
  utlagt,
  tom,
  trekk,
  okter,
  tittel,
  gruppe,
  ...resten
}: {
  /**
   * Gruppesamtaler (muntlig): hvor mange som er inne samtidig, 1 =
   * enkeltvis. Utelates for mentorsamtaler.
   */
  gruppe?: { storrelse: number; sett: (n: number) => Promise<void> };
  /** slutttida en ny dag får (mentortidsplanen, 41.6); ellers ingen */
  sluttFor?: (fra: string) => string;
  /** «Planlegg mentorsamtaler», «Planlegg samtalene» */
  tittel: string;
  kilde: Plankilde;
  utlagt: Utlagtdag[];
  lagrePlan: LagrePlan;
  last: () => Promise<void>;
  /** lager en ny samtaledag og gir id-en */
  opprettDag: (d: Omit<Tidsplandag, "id">) => Promise<string>;
  settTider: (min: number, pause: number) => Promise<void>;
  /** datoen den første dagen får */
  standardDato: string;
  /** teksten når det ikke finnes dager */
  tom: string;
  /** oppgavene som trekkes (muntlig); utelates for mentorsamtaler */
  trekk?: {
    na: boolean;
    titler: string[];
    settNa: (na: boolean) => Promise<void>;
  };
  /**
   * Øktene i faget (muntlig): en dag legges i en økt, med øktas start og
   * slutt, og vurderingen knyttes til økta. Utelates for mentorsamtaler.
   */
  okter?: {
    valg: Oktvalg[];
    /** øktene vurderingen allerede er knyttet til */
    knyttet: string[];
    /** legger en samtaledag i økta og gir dagen, eller null uten klokkeslett */
    leggI: (oktId: string) => Promise<Tidsplandag | null>;
    fjern: (samtaledagId: string) => Promise<void>;
  };
}) {
  const {
    storrelse,
    lunsjFra,
    lunsjMin,
    nyDag,
    endreDag,
    iOkt,
    fjernDag,
    settLunsj,
    settTider,
    settGruppe,
    trekkRekkefolge,
    alfabetisk,
    trekkOppgaver,
    settTrekkNa,
  } = usePlanoppsett({ kilde: k, trekk, okter, gruppe, ...resten });
  const forste = k.dager.find((d) => d.dato) ?? k.dager[0];
  const sisteSlutt = [...utlagt].reverse().find((d) => d.slutt)?.slutt;
  const startOgSlutt = forste
    ? `${forste.fra}–${sisteSlutt ?? forste.fra}`
    : "–";
  const lunsjI = utlagt.find((d) => d.lunsj)?.lunsj;

  return (
    <section className="mb-4">
      <div className="mb-3.5 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-[calc(26px*var(--tekst-skala))] font-light tracking-[-.015em]">
          {tittel}
        </h2>
        <button
          disabled={k.dager.length === 0}
          onClick={trekkRekkefolge}
          className="h-[32px] rounded-vanlig border border-linje-sterk bg-ark px-3.5 text-[13px] hover:bg-flate disabled:opacity-40"
        >
          Trekk rekkefølge
        </button>
        {trekk && (
          <button
            disabled={!k.harPlan || trekk.titler.length === 0}
            title={
              trekk.titler.length === 0
                ? "Legg inn oppgaver under Oppgaver først"
                : storrelse > 1
                  ? "Hver gruppe trekker en oppgave. Rekkefølgen står."
                  : "Hver elev trekker en oppgave. Rekkefølgen står."
            }
            onClick={trekkOppgaver}
            className="h-[32px] rounded-vanlig border border-linje-sterk bg-ark px-3.5 text-[13px] hover:bg-flate disabled:opacity-40"
          >
            Trekk oppgaver
          </button>
        )}
        <button
          disabled={k.dager.length === 0}
          title="Legger elevene ut alfabetisk"
          onClick={alfabetisk}
          className="h-[32px] rounded-vanlig bg-aksent px-4 text-[13px] font-medium text-ark hover:bg-aksent-mork disabled:opacity-40"
        >
          {k.harPlan ? "Alfabetisk" : "Lag tidsplan"}
        </button>
      </div>

      <div className="grid grid-cols-[1.25fr_1fr_1fr] gap-6 rounded-[14px] bg-flate-svak px-[18px] py-4 shadow-[inset_0_0_0_1px_var(--color-linje-svak)]">
        <div className="min-w-0">
          <Kolonnetittel>Dager</Kolonnetittel>
          <div className="flex flex-wrap items-center gap-1.5">
            {k.dager.map((d) => (
              <Klikkbar
                key={d.id}
                tekst={
                  d.oktId ? (
                    <>
                      <b className="font-medium">Økt</b> {oktdato(d.dato)}
                    </>
                  ) : d.dato ? (
                    oktdato(d.dato)
                  ) : (
                    "uten dato"
                  )
                }
                brikke
              >
                <Dagmeny d={d} endreDag={endreDag} fjernDag={fjernDag} />
              </Klikkbar>
            ))}
            <Klikkbar tekst="+" brikke tittel="Legg til en dag">
              {(lukk) => (
                <Nydagmeny
                  dager={k.dager}
                  okter={okter}
                  iOkt={iOkt}
                  nyDag={nyDag}
                  lukk={lukk}
                />
              )}
            </Klikkbar>
          </div>
        </div>

        <div>
          <Kolonnetittel>Tid per samtale</Kolonnetittel>
          <Klikkbar
            tekst={
              <>
                <span className="text-[calc(24px*var(--tekst-skala))] font-light tabular-nums tracking-[-.01em] text-blekk">
                  {k.min} min
                </span>{" "}
                <span className="text-liten text-blekk-svak">
                  + {k.pause} min pause
                </span>
              </>
            }
          >
            <div className="flex flex-col gap-2.5 text-[13px]">
              <span className="flex items-center gap-2">
                <span className="w-16 text-blekk-dempet">
                  {storrelse > 1 ? "Per gruppe" : "Per elev"}
                </span>
                <Steg
                  verdi={`${k.min} min`}
                  onMinus={() =>
                    void settTider(Math.max(1, k.min - 1), k.pause)
                  }
                  onPluss={() => void settTider(k.min + 1, k.pause)}
                />
              </span>
              <span className="flex items-center gap-2">
                <span className="w-16 text-blekk-dempet">Pause</span>
                <Steg
                  verdi={`${k.pause} min`}
                  onMinus={() =>
                    void settTider(k.min, Math.max(0, k.pause - 1))
                  }
                  onPluss={() => void settTider(k.min, k.pause + 1)}
                />
              </span>
            </div>
          </Klikkbar>
        </div>

        <div>
          <Kolonnetittel>Start og slutt</Kolonnetittel>
          <Klikkbar
            tekst={
              <>
                <span className="text-[calc(24px*var(--tekst-skala))] font-light tabular-nums tracking-[-.01em] text-blekk">
                  {startOgSlutt}
                </span>{" "}
                <span className="text-liten text-blekk-svak">
                  {lunsjI
                    ? `lunsj ${lunsjI.fra}`
                    : k.dager.some((d) => d.oktId)
                      ? "i økta"
                      : ""}
                </span>
              </>
            }
          >
            <div className="flex flex-col gap-2.5 text-[13px]">
              <p className="text-liten text-blekk-svak">
                Starttida settes per dag under Dager. Lunsj gjelder dagene
                utenfor en økt.
              </p>
              {lunsjFra ? (
                <>
                  <span className="flex items-center gap-2">
                    <span className="w-16 text-blekk-dempet">Lunsj</span>
                    <Steg
                      verdi={lunsjFra}
                      onMinus={() =>
                        void settLunsj(
                          tilKlokke(tilMin(lunsjFra) - 5),
                          lunsjMin,
                        )
                      }
                      onPluss={() =>
                        void settLunsj(
                          tilKlokke(tilMin(lunsjFra) + 5),
                          lunsjMin,
                        )
                      }
                    />
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-16 text-blekk-dempet">Lengde</span>
                    <Steg
                      verdi={`${lunsjMin} min`}
                      onMinus={() =>
                        void settLunsj(lunsjFra, Math.max(5, lunsjMin - 5))
                      }
                      onPluss={() => void settLunsj(lunsjFra, lunsjMin + 5)}
                    />
                  </span>
                  <Lenke rod onKlikk={() => void settLunsj(null, lunsjMin)}>
                    Ingen lunsj
                  </Lenke>
                </>
              ) : (
                <Lenke onKlikk={() => void settLunsj("11:30", 30)}>
                  + Lunsj
                </Lenke>
              )}
            </div>
          </Klikkbar>
        </div>

        {gruppe && (
          <div className="col-span-3 -mt-1 flex flex-wrap items-center gap-2.5 border-t border-linje-svak pt-3">
            <span className="text-liten text-blekk-dempet">Samtalene er</span>
            <Bryter
              storrelse="liten"
              verdi={storrelse > 1 ? "gruppe" : "en"}
              settVerdi={(x) => void settGruppe(x === "gruppe" ? 2 : 1)}
              valg={[
                { id: "en", navn: "enkeltvis" },
                { id: "gruppe", navn: "i grupper" },
              ]}
            />
            {storrelse > 1 && (
              <>
                <Steg
                  verdi={`${storrelse} per gruppe`}
                  bred
                  onMinus={() => void settGruppe(Math.max(2, storrelse - 1))}
                  onPluss={() => void settGruppe(Math.min(6, storrelse + 1))}
                />
                <span className="text-liten text-blekk-svak">
                  Går det ikke opp, blir de siste gruppene én større. Dra et
                  navn i tidsplanen for å flytte en elev.
                </span>
              </>
            )}
          </div>
        )}
        {trekk && (
          <div className="col-span-3 -mt-1 flex items-center gap-2.5 border-t border-linje-svak pt-3">
            <span className="text-liten text-blekk-dempet">
              Oppgaven trekkes
            </span>
            <Bryter
              storrelse="liten"
              verdi={trekk.na ? "na" : "under"}
              settVerdi={(x) => void settTrekkNa(x === "na")}
              valg={[
                { id: "na", navn: "nå, for alle" },
                { id: "under", navn: "under samtalen" },
              ]}
            />
            <span className="ml-auto text-liten tabular-nums text-blekk-svak">
              {k.dager.length > 0 ? oppsummering(utlagt) : ""}
            </span>
          </div>
        )}
      </div>

      {k.dager.length === 0 && (
        <p className="mt-3 text-liten text-blekk-svak">{tom}</p>
      )}
      {utlagt.some((d) => d.forMange > 0) && (
        <p className="mt-3 text-liten text-feil">
          {utlagt
            .filter((d) => d.forMange > 0)
            .map(
              (d) =>
                `${d.forMange} ${
                  storrelse > 1
                    ? d.forMange === 1
                      ? "gruppe går"
                      : "grupper går"
                    : d.forMange === 1
                      ? "elev går"
                      : "elever går"
                } over økta ${oktdato(d.dag.dato)} (slutter ${d.dag.til})`,
            )
            .join(", ")}
          . Legg til en dag til, eller kort ned minuttene.
        </p>
      )}
    </section>
  );
}

/** Det som står i menyen til én dag: dato og start, eller økta. */
export function Dagmeny({
  d,
  endreDag,
  fjernDag,
}: {
  d: Samtaledag;
  endreDag: (id: string, felter: Partial<Tidsplandag>) => Promise<void>;
  fjernDag: (id: string) => Promise<void>;
}) {
  return (
    <>
      {d.oktId ? (
        <div className="text-[13px]">
          <p className="mb-2 tabular-nums">
            I økta {oktdato(d.dato)}, {d.fra}–{d.til}
          </p>
          <Lenke rod onKlikk={() => void fjernDag(d.id)}>
            Ta samtalene ut av økta
          </Lenke>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 text-[13px]">
          <label className="flex items-center gap-2">
            <span className="w-12 text-blekk-dempet">Dato</span>
            <input
              type="date"
              value={d.dato}
              onChange={(e) => void endreDag(d.id, { dato: e.target.value })}
              className="rounded-md bg-flate-svak px-2 py-1 tabular-nums outline-none"
            />
          </label>
          <span className="flex items-center gap-2">
            <span className="w-12 text-blekk-dempet">Starter</span>
            <Steg
              verdi={d.fra}
              onMinus={() =>
                void endreDag(d.id, {
                  fra: tilKlokke(tilMin(d.fra) - 5),
                })
              }
              onPluss={() =>
                void endreDag(d.id, {
                  fra: tilKlokke(tilMin(d.fra) + 5),
                })
              }
            />
          </span>
          <Lenke rod onKlikk={() => void fjernDag(d.id)}>
            Fjern dagen
          </Lenke>
        </div>
      )}
    </>
  );
}

/** Menyen for en ny dag: i en økt i faget, eller en egen dag. */
export function Nydagmeny({
  dager,
  okter,
  iOkt,
  nyDag,
  lukk,
}: {
  dager: Samtaledag[];
  okter?: Planoppsett["okter"];
  iOkt: (oktId: string) => Promise<void>;
  nyDag: () => Promise<void>;
  /** lukker menyen når dagen er lagt til */
  lukk?: () => void;
}) {
  const k = { dager };
  return (
    <div className="flex w-[260px] flex-col gap-2.5 text-[13px]">
      {okter && (
        <Velger
          verdi=""
          settVerdi={(id) => {
            void iOkt(id);
            lukk?.();
          }}
          plassholder="Legg i en økt …"
          bredde="w-full"
          etikett="Legg samtalene i en økt"
          valg={okter.valg
            .filter(
              (o) => o.klokkeslett && !k.dager.some((d) => d.oktId === o.id),
            )
            .sort(
              (a, b) =>
                Number(okter.knyttet.includes(b.id)) -
                Number(okter.knyttet.includes(a.id)),
            )
            .map((o) => ({
              verdi: o.id,
              tekst: `${oktdato(o.dato)} ${o.klokkeslett}${o.tema ? `, ${o.tema}` : ""}`,
              hint: okter.knyttet.includes(o.id) ? "knyttet" : undefined,
            }))}
        />
      )}
      <Lenke
        onKlikk={() => {
          void nyDag();
          lukk?.();
        }}
      >
        {okter ? "+ Egen dag, utenfor en økt" : "+ Ny dag"}
      </Lenke>
    </div>
  );
}

function Kolonnetittel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 text-[13px] font-semibold text-blekk">{children}</div>
  );
}

function Lenke({
  children,
  onKlikk,
  rod,
}: {
  children: React.ReactNode;
  onKlikk: () => void;
  rod?: boolean;
}) {
  return (
    <button
      onClick={onKlikk}
      className={`self-start text-[13px] hover:underline ${rod ? "text-blekk-svak hover:text-feil" : "text-aksent"}`}
    >
      {children}
    </button>
  );
}

/** − verdi + */
function Steg({
  verdi,
  onMinus,
  onPluss,
  bred,
}: {
  verdi: string;
  onMinus: () => void;
  onPluss: () => void;
  /** plass til en lengre tekst («3 per gruppe») */
  bred?: boolean;
}) {
  const k =
    "grid h-6 w-6 place-items-center rounded-full text-blekk-dempet hover:bg-flate hover:text-blekk";
  return (
    <span className="inline-flex items-center gap-0.5 rounded-vanlig bg-ark px-0.5 shadow-[inset_0_0_0_1px_var(--color-linje)]">
      <button onClick={onMinus} className={k} aria-label="Mindre">
        −
      </button>
      <span
        className={`${bred ? "min-w-[92px]" : "min-w-[46px]"} text-center text-[13px] tabular-nums`}
      >
        {verdi}
      </span>
      <button onClick={onPluss} className={k} aria-label="Mer">
        +
      </button>
    </span>
  );
}

/** «tor 5.11» */
export function oktdato(iso: string): string {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00`);
  const dag = d
    .toLocaleDateString("nb-NO", { weekday: "short" })
    .replace(".", "");
  return `${dag} ${d.getDate()}.${d.getMonth() + 1}`;
}

/** Neste skoledag: over helga. */
export function plussDag(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + 1);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function iDag(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
