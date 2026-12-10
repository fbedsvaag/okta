import { hentFagIAr } from "../data/fag";
import { Sammenleggknapp, useApen } from "../ui/Sammenleggbar";
import { Elevfoto } from "../ui/Elevfoto";
import { Utfold } from "../ui/Utfold";
import { useEffect, useState } from "react";
import { Tidslinjedato, Tidslinjestrek } from "../ui/Tidslinje";
import { Markdownfelt } from "../ui/Notattekst";
import { useArk } from "../ui/Arkstabel";
import { endreOkt } from "../data/okter";
import { ukesfarge } from "../data/dashbord";
import {
  hentArForFag,
  hentFagslogg,
  type Fagslogg as FagsloggRad,
} from "../data/fagportal";
import {
  lytt,
  lyttElever,
  lyttOktvisning,
  lyttVurderinger,
} from "../data/endringer";
import { confirm as bekreft } from "@tauri-apps/plugin-dialog";
import {
  hentFagElever,
  hentFagVurderinger,
  hentNokkeltall,
  type FagElev,
  type FagNokkeltall,
  type FagVurdering,
} from "../data/fagportal";
import {
  endreFag,
  endreFagIAr,
  fjernFagFraAr,
  slettFagHelt,
  tellForFag,
} from "../data/fag";
import { hentOkter, type Okt } from "../data/okter";
import { hentVurderingsskalaer } from "../data/vurderinger";
import { fasteTider, oppramsing } from "../data/fagside";
import {
  annenGruppe,
  endreGruppe,
  hentGrupper,
  kopierPlan,
  leggTilGruppe,
  settFellesPlan,
  type Gruppe,
} from "../data/grupper";
import { visToast } from "../ui/Toast";
import { idag } from "../db";
import {
  frakobleFag,
  hentElever,
  hentKlasser,
  koblePaFag,
  type Klasse,
  opprettElev,
  tellSkaringerIFag,
  type ElevRad,
} from "../data/elever";
import {
  Fagfirkant,
  Kappet,
  Knapp,
  KONTROLL,
  Mermeny,
  Setningsfelt,
} from "../ui/felles";
import { finnFag, type GrepFag } from "../data/grep";
import { hentDekkedeMal } from "../data/perioder";
import type { FagIAr } from "../data/fag";
import { TRAFIKKLYS } from "../ui/farger";
import { bruktAv, Fargevelger, Fargeutvalg } from "../ui/Fargevelger";
import { hentInnstilling } from "../data/skolear";
import { LAERERNAVN } from "../data/arsplanark";
import { Velger } from "../ui/Velger";
import { hentSkalaer, type Skala } from "../skala";

/**
 * Fagportalen — faget sett ovenfra.
 *
 * Progressbaren står her, per fag, der tallet betyr noe. Forsiden kan vise
 * dem samlet senere; §13 advarer mot å gjøre startskjermen til et dashboard.
 */
export function FagPanel({
  fag,
  skolearId,
  onLukk,
  onEndret,
  onApneElev,
  onApneVurdering,
  onApneVurderinger,
  onLimInn,
  onApneGruppe,
}: {
  /** en annen gruppe i samme fag: dens egen side */
  onApneGruppe?: (skolearFagId: string) => void;
  fag: FagIAr;
  skolearId: string;
  onLukk: () => void;
  /** ber skjermen laste fagene på nytt, uten å laste hele appen */
  onEndret: () => void;
  /** eleven, og klasselista kortet kan bla gjennom */
  onApneElev: (elevId: string, liste: string[]) => void;
  onApneVurdering: (vurderingId: string) => void;
  onApneVurderinger: () => void;
  /** lim inn en ny klasseliste for faget */
  onLimInn: () => void;
}) {
  // De andre fagene i året, så fargene de bruker vises dempet (17.3).
  const [andreFag, setAndreFag] = useState<FagIAr[]>([]);
  useEffect(() => {
    void hentFagIAr(skolearId).then(setAndreFag);
  }, [skolearId]);
  const [tall, setTall] = useState<FagNokkeltall | null>(null);
  const [elever, setElever] = useState<FagElev[]>([]);
  const [vurderinger, setVurderinger] = useState<FagVurdering[]>([]);
  const [laererNavn, setLaererNavn] = useState<string | null>(null);
  const [endrerGruppe, setEndrerGruppe] = useState(false);
  const [vurderingsskalaer, setVurderingsskalaer] = useState<Skala[]>([]);
  const [alleOkter, setAlleOkter] = useState<Okt[]>([]);
  const okterIFag = alleOkter.filter((x) => x.skolearFagId === fag.id);
  // Gruppene i faget (SPEC §3.2.1) og klassene de kan være i.
  const [grupper, setGrupper] = useState<Gruppe[]>([]);
  const [klasseliste, setKlasseliste] = useState<Klasse[]>([]);
  const [gruppeversjon, setGruppeversjon] = useState(0);
  useEffect(() => {
    void hentVurderingsskalaer().then(setVurderingsskalaer);
    void hentOkter(skolearId).then(setAlleOkter);
    void hentGrupper(fag.id).then(setGrupper);
    void hentKlasser(skolearId).then(setKlasseliste);
  }, [skolearId, fag.id, gruppeversjon]);
  useEffect(() => lyttElever(() => setGruppeversjon((v) => v + 1)), []);
  // Dagene faget faktisk har økter, når ingenting er satt.
  const fraOkter = [
    ...new Set(
      okterIFag.map(
        (x) => ((new Date(`${x.dato}T12:00:00`).getDay() + 6) % 7) + 1,
      ),
    ),
  ];
  // Telles opp når en elev endres et annet sted, så elevlista hentes på nytt.
  const [elevversjon, setElevversjon] = useState(0);

  useEffect(() => lyttElever(() => setElevversjon((v) => v + 1)), []);
  useEffect(() => lyttVurderinger(() => setElevversjon((v) => v + 1)), []);

  useEffect(() => {
    void hentInnstilling(LAERERNAVN).then(setLaererNavn);
  }, []);

  useEffect(() => {
    let avbrutt = false;
    (async () => {
      const [t, e, v] = await Promise.all([
        hentNokkeltall(fag.id),
        hentFagElever(fag.id, skolearId),
        hentFagVurderinger(fag.id),
      ]);
      if (avbrutt) return;
      setTall(t);
      setElever(e);
      setVurderinger(v);
    })();
    return () => {
      avbrutt = true;
    };
  }, [fag.id, skolearId, elevversjon]);

  useEffect(() => {
    const paEsc = (e: KeyboardEvent) => e.key === "Escape" && onLukk();
    window.addEventListener("keydown", paEsc);
    return () => window.removeEventListener("keydown", paEsc);
  }, [onLukk]);

  if (!tall) return null;

  const tal = (v: number | null) =>
    v !== null && v > 0 ? Math.round(v) : null;
  const klasser = [
    ...new Set(elever.map((e) => e.klasse).filter(Boolean) as string[]),
  ].sort((a, b) => a.localeCompare(b, "nb"));
  const dager = fag.ukedager ?? fraOkter;
  const lagreIAr = async (felter: Parameters<typeof endreFagIAr>[1]) => {
    await endreFagIAr(fag.id, felter);
    onEndret();
  };

  return (
    // Innstillinger for faget (41.5, lerretet UnslopFagside): én side i den
    // rekkefølgen man fyller den ut. Erstatter «Rediger fag», «Fag i dette
    // skoleåret» og arket med faginnstillinger. Alt lagres når feltet
    // forlates.
    <div className="flex h-full flex-col bg-ark">
      <div className="flex shrink-0 items-center gap-3 px-8 pt-5">
        <span className="flex items-center gap-2.5 text-[calc(22px*var(--tekst-skala))] font-medium">
          <Fagfirkant farge={fag.farge} storrelse={12} />
          {fag.navn}
        </span>
        <span className="text-[calc(14px*var(--tekst-skala))] text-blekk-dempet">
          {[
            fag.kode,
            `${elever.length} ${elever.length === 1 ? "elev" : "elever"}`,
          ].join(", ")}
        </span>
        <span className="flex-1" />
        <Mermeny
          tittel="Mer for faget"
          valg={[
            {
              tekst: "Ta faget ut av dette skoleåret…",
              hint: "øktene blir liggende",
              onKlikk: async () => {
                if (
                  !(await bekreft(
                    `Fjerne ${fag.kode} fra dette skoleåret?\n\nØktene, perioder og vurderinger blir liggende. Faget står fortsatt i fagbanken.`,
                  ))
                )
                  return;
                await fjernFagFraAr(fag.id);
                onLukk();
                onEndret();
              },
            },
            "skille",
            {
              tekst: "Slett faget fra fagbanken…",
              farlig: true,
              onKlikk: async () => {
                const n = await tellForFag(fag.fagId);
                const ok = await bekreft(
                  `Slette ${fag.kode} fra fagbanken?\n\n` +
                    `Dette gjelder alle ${n.ar} skoleår faget er brukt i, og ` +
                    `fjerner ${n.okter} økter, ${n.skaringer} skåringer, ` +
                    `${n.perioder} perioder og ${n.vurderinger} vurderinger.\n\n` +
                    "Elevene blir stående. De lever på tvers av fag.",
                );
                if (!ok) return;
                await slettFagHelt(fag.fagId);
                onLukk();
                onEndret();
              },
            },
          ]}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-8 pb-10 pt-2">
        <Seksjon tittel="Faget">
          <Linje etikett="Navn">
            <Skrivefelt
              verdi={fag.navn}
              bredde="w-[360px]"
              lagre={async (v) => {
                if (!v) return;
                await endreFag(fag.fagId, { navn: v });
                onEndret();
              }}
            />
          </Linje>
          <Linje
            etikett="Kort navn"
            hint="Står i menyen, på øktene og i kalenderen."
          >
            <Skrivefelt
              verdi={fag.grunnkode}
              bredde="w-[140px]"
              lagre={async (v) => {
                if (!v) return;
                await endreFag(
                  fag.fagId,
                  fag.alias ? { alias: v } : { kode: v },
                );
                onEndret();
              }}
            />
          </Linje>
          <Linje etikett="Fagkode hos Udir">
            <span className="flex flex-wrap items-center gap-3">
              <Skrivefelt
                verdi={fag.grepKode}
                plassholder="MFL1001"
                bredde="w-[160px]"
                lagre={async (v) => {
                  await endreFag(fag.fagId, { grep_kode: v });
                  onEndret();
                }}
              />
              <span className="text-[calc(14px*var(--tekst-skala))] text-blekk-dempet">
                {fag.grepKode
                  ? "Kompetansemålene hentes herfra."
                  : "Uten kode skrives målene som fritekst under Årsplanen."}
              </span>
            </span>
          </Linje>
          <Linje etikett="Farge">
            <span>
              <Fargeutvalg
                farge={fag.farge}
                brukt={bruktAv(andreFag, fag.id)}
                onVelg={async (farge) => {
                  await endreFag(fag.fagId, { farge });
                  onEndret();
                }}
              />
              <span className="mt-1 flex items-center gap-2 text-[calc(13px*var(--tekst-skala))] text-blekk-svak">
                Dempet er brukt av et annet fag. Flere farger:
                <Fargevelger
                  farge={fag.farge}
                  brukt={bruktAv(andreFag, fag.id)}
                  onVelg={async (farge) => {
                    await endreFag(fag.fagId, { farge });
                    onEndret();
                  }}
                />
              </span>
            </span>
          </Linje>
        </Seksjon>

        {/*
          Grupper (41.5, SPEC §3.2.1): én rad per klasse eller gruppe, med
          elever, dager og tid, rom og årsplan. «Endre» på denne gruppa
          åpner feltene her; på en annen åpner den gruppas egen side.
        */}
        <Seksjon tittel="Grupper">
          <div className="grid grid-cols-[minmax(0,1fr)_64px_minmax(0,1.3fr)_80px_minmax(0,1fr)_70px] items-center gap-4 border-b border-linje-medium pb-2 text-[calc(13px*var(--tekst-skala))] text-blekk-dempet">
            <span>Gruppe</span>
            <span>Elever</span>
            <span>Dager og tid</span>
            <span>Rom</span>
            <span>Årsplan</span>
            <span />
          </div>
          {grupper.map((gr) => {
            const her = gr.id === fag.id;
            const t = fasteTider(
              alleOkter.filter((o) => o.skolearFagId === gr.id),
              idag(),
            );
            const folger = grupper.find((x) => x.id === gr.fellesPlanId);
            return (
              <div key={gr.id}>
                <div
                  className={`grid min-h-[48px] grid-cols-[minmax(0,1fr)_64px_minmax(0,1.3fr)_80px_minmax(0,1fr)_70px] items-center gap-4 border-b border-linje-svak text-[calc(14px*var(--tekst-skala))] ${
                    her && grupper.length > 1 ? "bg-flate-svak" : ""
                  }`}
                >
                  <span className="truncate font-medium">
                    {gr.gruppe ||
                      (klasser.length ? oppramsing(klasser) : fag.grunnkode)}
                  </span>
                  <span className="tabular-nums">{gr.elever}</span>
                  <span className="truncate text-blekk-dempet">{t || "–"}</span>
                  <span className="text-blekk-dempet">{gr.rom ?? "–"}</span>
                  <span className="truncate text-blekk-dempet">
                    {folger ? `følger ${folger.gruppe}` : "egen"}
                  </span>
                  <button
                    onClick={() =>
                      her
                        ? setEndrerGruppe(!endrerGruppe)
                        : onApneGruppe?.(gr.id)
                    }
                    className="justify-self-end text-aksent hover:underline"
                  >
                    {her && endrerGruppe ? "Ferdig" : "Endre"}
                  </button>
                </div>
                {her && endrerGruppe && (
                  <div className="border-b border-linje-svak py-3">
                    {grupper.length > 1 && (
                      <Linje etikett="Navn på gruppa">
                        <Skrivefelt
                          verdi={gr.gruppe}
                          bredde="w-[200px]"
                          lagre={async (v) => {
                            if (!v || v === gr.gruppe) return;
                            if (grupper.some((x) => x.gruppe === v)) {
                              visToast(
                                `Faget har alt en gruppe som heter ${v}.`,
                              );
                              return;
                            }
                            await endreGruppe(gr.id, { gruppe: v });
                            onEndret();
                          }}
                        />
                      </Linje>
                    )}
                    <Linje
                      etikett="Klasse"
                      hint="Har du faget i en klasse, står klassen alltid i navnet: «ENG 1STA»."
                    >
                      <Velger
                        verdi={gr.klasseId ?? ""}
                        settVerdi={async (v) => {
                          const k = klasseliste.find((x) => x.id === v);
                          const navn =
                            k &&
                            !grupper.some(
                              (x) => x.id !== gr.id && x.gruppe === k.navn,
                            )
                              ? k.navn
                              : gr.gruppe;
                          await endreGruppe(gr.id, {
                            klasse_id: v || null,
                            gruppe: navn,
                          });
                          onEndret();
                        }}
                        valg={[
                          {
                            verdi: "",
                            tekst: "Ingen, en gruppe",
                            dempet: true,
                          },
                          ...klasseliste.map((k) => ({
                            verdi: k.id,
                            tekst: k.navn,
                          })),
                        ]}
                      />
                    </Linje>
                    <Linje etikett="Dager">
                      <span className="flex gap-1">
                        {DAGER.map((d, i) => {
                          const pa = dager.includes(i + 1);
                          return (
                            <button
                              key={d}
                              aria-pressed={pa}
                              onClick={() =>
                                void lagreIAr({
                                  ukedager: pa
                                    ? dager.filter((x) => x !== i + 1)
                                    : [...dager, i + 1],
                                })
                              }
                              className={`h-9 w-11 rounded-vanlig text-[calc(14px*var(--tekst-skala))] ${
                                pa
                                  ? "bg-valgt font-medium text-aksent"
                                  : "text-blekk-dempet hover:bg-flate"
                              }`}
                            >
                              {d}
                            </button>
                          );
                        })}
                      </span>
                    </Linje>
                    <Linje etikett="Lengde på øktene">
                      <Velger
                        verdi={String(fag.standardVarighetMin ?? "")}
                        settVerdi={(v) =>
                          void lagreIAr({
                            standard_varighet_min: v ? Number(v) : null,
                          })
                        }
                        valg={[
                          {
                            verdi: "",
                            tekst: "Som i innstillingene",
                            dempet: true,
                          },
                          ...[
                            ...new Set([
                              ...LENGDER,
                              ...(fag.standardVarighetMin
                                ? [fag.standardVarighetMin]
                                : []),
                            ]),
                          ]
                            .sort((a, b) => a - b)
                            .map((m) => ({
                              verdi: String(m),
                              tekst: `${m} min`,
                            })),
                        ]}
                      />
                    </Linje>
                    <Linje
                      etikett="Rom"
                      hint="Brukes av klassekartet og nye økter."
                    >
                      <Skrivefelt
                        verdi={fag.rom}
                        plassholder="R204"
                        bredde="w-[140px]"
                        lagre={(v) => lagreIAr({ rom: v })}
                      />
                    </Linje>
                    {grupper.length > 1 && (
                      <Linje
                        etikett="Årsplan"
                        hint="«Følger» betyr at temaene og øktene kopieres fra den andre gruppa når du henter dem. Du skårer, logger og vurderer hver gruppe for seg."
                      >
                        <span className="flex flex-wrap items-center gap-3">
                          <Velger
                            verdi={gr.fellesPlanId ?? ""}
                            settVerdi={async (v) => {
                              try {
                                await settFellesPlan(gr.id, v || null);
                              } catch (e) {
                                visToast((e as Error).message);
                                return;
                              }
                              setGruppeversjon((x) => x + 1);
                              onEndret();
                            }}
                            valg={[
                              { verdi: "", tekst: "Egen" },
                              ...grupper
                                .filter(
                                  (x) => x.id !== gr.id && !x.fellesPlanId,
                                )
                                .map((x) => ({
                                  verdi: x.id,
                                  tekst: `Følger ${x.gruppe}`,
                                })),
                            ]}
                          />
                          {folger && (
                            <Knapp
                              onClick={async () => {
                                const r = await kopierPlan(folger.id, gr.id);
                                visToast(
                                  `Hentet fra ${folger.gruppe}: ${r.okter} økter, ${r.perioder} perioder, ${r.vurderinger} vurderinger` +
                                    (r.igjen
                                      ? `. ${r.igjen} økter fikk ikke plass`
                                      : ""),
                                );
                                onEndret();
                              }}
                            >
                              Hent endringene fra {folger.gruppe}
                            </Knapp>
                          )}
                        </span>
                      </Linje>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[calc(14px*var(--tekst-skala))]">
            <button
              onClick={async () => {
                const id = await leggTilGruppe(fag.id);
                const forste = grupper[0];
                const navnNa = (await hentGrupper(fag.id)).find(
                  (x) => x.id === id,
                )?.gruppe;
                const forsteNavn = (await hentGrupper(fag.id)).find(
                  (x) => x.id === forste?.id,
                )?.gruppe;
                // Spør én gang om felles årsplan (36.5).
                if (
                  forste &&
                  (await bekreft(
                    `Skal ${navnNa} følge samme årsplan som ${forsteNavn}?\n\nPerioder, temaer og vurderinger kopieres når ${navnNa} har økter. Skåring, logg og elever er alltid hver gruppes egne.`,
                  ))
                ) {
                  await settFellesPlan(id, forste.id);
                  await kopierPlan(forste.id, id);
                }
                setGruppeversjon((x) => x + 1);
                onEndret();
              }}
              className="text-aksent hover:underline"
            >
              + Legg til en gruppe til
            </button>
            {grupper.length <= 1 && (
              <span className="text-blekk-dempet">
                Har du faget med flere elevgrupper samme år, for eksempel Gruppe
                1 og Gruppe 2 eller 1STA og 1STB? Hver gruppe får egne elever,
                dager, rom og økter.
              </span>
            )}
          </p>
        </Seksjon>

        <Seksjon tittel="Timer og økter">
          <p className="leading-[2.6] text-[calc(14px*var(--tekst-skala))]">
            Faget har
            <Setningsfelt
              etikett="Årstimer"
              verdi={fag.arstimetall}
              plassholder="–"
              settVerdi={(v) => void lagreIAr({ arstimetall: tal(v) })}
            />
            timer i året. Etter
            <Setningsfelt
              etikett="Pause etter, minutter"
              verdi={fag.pauseEtterMin}
              plassholder="–"
              settVerdi={(v) => void lagreIAr({ pause_etter_min: tal(v) })}
            />
            minutter har øktene
            <Setningsfelt
              etikett="Pause, minutter"
              verdi={fag.pauseMin}
              plassholder="ingen"
              bredde="5ch"
              settVerdi={(v) => void lagreIAr({ pause_min: tal(v) })}
            />
            minutter pause. Hver økt teller
            <Setningsfelt
              etikett="Teller høyst, minutter per økt"
              verdi={fag.tellendeMin}
              plassholder="hele økta"
              bredde="9ch"
              enhet={fag.tellendeMin ? "min" : undefined}
              settVerdi={(v) => void lagreIAr({ tellende_min: tal(v) })}
            />
            mot årstimene.
          </p>
          <p className="mt-1 text-[calc(13px*var(--tekst-skala))] text-blekk-svak">
            Klikk et felt for å endre. Tøm pausefeltene hvis faget ikke har
            pause. {tall.avholdte} av {tall.okter} økter er holdt
            {fag.arstimetall !== null &&
              `, ${Math.round((tall.minutter / 60) * 10) / 10} timer planlagt (${avvik(
                Math.round((tall.minutter / 60) * 10) / 10,
                fag.arstimetall,
              )})`}
            .
          </p>
        </Seksjon>

        <Seksjon tittel="Vurdering">
          <Linje etikett="Skåring i øktene">
            <Skaringsskala fag={fag} onEndret={onEndret} />
          </Linje>
          <Linje etikett="Ny vurdering får">
            <Velger
              verdi={fag.vurderingsskalaId ?? ""}
              settVerdi={(v) =>
                void lagreIAr({ vurderingsskala_id: v || null })
              }
              valg={[
                {
                  verdi: "",
                  tekst: vurderingsskalaer[0]?.navn ?? "Første skala",
                  dempet: true,
                },
                ...vurderingsskalaer.map((x) => ({
                  verdi: x.id,
                  tekst: x.navn,
                })),
              ]}
            />
          </Linje>
        </Seksjon>

        <Seksjon tittel="Årsplanen">
          <Linje etikett="Faglærer">
            <Skrivefelt
              verdi={fag.laerer}
              plassholder={laererNavn ?? "Navnet ditt"}
              bredde="w-[320px]"
              lagre={(v) => lagreIAr({ laerer: v })}
            />
          </Linje>
          <Linje etikett="Tekst på årsplanen">
            <Skrivefelt
              verdi={fag.arknotat}
              plassholder="Vurderingsordning, lærebok, beskjeder til elevene"
              bredde="w-[480px]"
              rader={3}
              lagre={(v) => lagreIAr({ arknotat: v })}
            />
          </Linje>
          {!fag.grepKode && (
            <Linje etikett="Kompetansemål">
              <Skrivefelt
                verdi={fag.kompetansemal}
                plassholder="Ett mål per linje"
                bredde="w-[480px]"
                rader={4}
                lagre={(v) => lagreIAr({ kompetansemal: v })}
              />
            </Linje>
          )}
          {fag.grepKode && (
            <div className="mt-2">
              <OmFaget grepKode={fag.grepKode} />
              <Kompetansemaal grepKode={fag.grepKode} skolearFagId={fag.id} />
            </div>
          )}
        </Seksjon>

        <Klasseliste
          fag={fag}
          skolearId={skolearId}
          elever={elever}
          onApneElev={onApneElev}
          onLimInn={onLimInn}
        />

        <Bolk
          tittel="Vurderinger"
          nokkel="fagkort-vurderinger"
          handling={
            <button
              onClick={onApneVurderinger}
              className="text-liten text-aksent hover:underline"
            >
              Åpne Vurderinger
            </button>
          }
        >
          {vurderinger.length === 0 ? (
            <Stille>Ingen vurderinger planlagt i {fag.kode}.</Stille>
          ) : (
            <table className="w-full text-brod">
              <tbody>
                {vurderinger.map((v) => (
                  <tr key={v.id} className="border-b border-linje-svak">
                    <td className="py-1.5">
                      <button
                        onClick={() => onApneVurdering(v.id)}
                        className="text-left hover:text-aksent hover:underline"
                      >
                        {v.tittel}
                      </button>
                    </td>
                    <td className="w-20 py-1.5 text-blekk-dempet">
                      {v.type ?? ""}
                    </td>
                    <td className="w-28 py-1.5 tabular-nums text-blekk-dempet">
                      {v.frist ? kort(v.frist) : "ingen frist"}
                    </td>
                    <td className="w-14 py-1.5 text-right tabular-nums text-blekk-dempet">
                      {v.fort === 0 ? "–" : `${v.fort}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Bolk>

        <Fagslogg fag={fag} skolearId={skolearId} />

        <div className="mt-8 flex items-baseline gap-3 border-t border-linje-medium pt-5">
          {fag.arkivert ? (
            <>
              <span className="text-[calc(14px*var(--tekst-skala))] text-blekk-dempet">
                Arkivert {fag.arkivert.split("-").reverse().join(".")}
              </span>
              <button
                onClick={() => void lagreIAr({ arkivert: null })}
                className="text-[calc(14px*var(--tekst-skala))] text-aksent hover:underline"
              >
                Hent tilbake
              </button>
            </>
          ) : (
            <>
              <Knapp
                onClick={async () => {
                  if (
                    !(await bekreft(
                      `Arkivere ${fag.kode}? Faget forsvinner fra menyen. Elever, økter og vurderinger blir liggende, og du kan hente det tilbake i Innstillinger › Fag.`,
                    ))
                  )
                    return;
                  await lagreIAr({ arkivert: idag() });
                  onLukk();
                }}
              >
                Arkiver faget
              </Knapp>
              <span className="text-[calc(14px*var(--tekst-skala))] text-blekk-dempet">
                Faget og øktene blir liggende i skoleåret, men forsvinner fra
                menyen.
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const DAGER = ["ma", "ti", "on", "to", "fr"];
const LENGDER = [45, 60, 75, 90, 120, 135, 180, 240];

/** En seksjon på fagsiden: overskrift og linjer under. */
function Seksjon({
  tittel,
  children,
}: {
  tittel: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-[calc(16px*var(--tekst-skala))] font-semibold">
        {tittel}
      </h2>
      {children}
    </section>
  );
}

/** Etiketten til venstre, feltet til høyre, og en hjelpetekst under. */
function Linje({
  etikett,
  hint,
  children,
}: {
  etikett: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[200px_minmax(0,1fr)] items-start gap-4 py-2">
      <span className="pt-[8px] text-[calc(14px*var(--tekst-skala))] text-blekk-dempet">
        {etikett}
      </span>
      <div className="min-w-0">
        {children}
        {hint && (
          <p className="mt-1 text-[calc(13px*var(--tekst-skala))] text-blekk-svak">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

/** Tekstfelt i skjemafelt-stil (41.5) som lagrer når det forlates. */
function Skrivefelt({
  verdi,
  plassholder,
  bredde = "w-full",
  rader,
  lagre,
}: {
  verdi: string | null;
  plassholder?: string;
  bredde?: string;
  rader?: number;
  lagre: (v: string | null) => Promise<void> | void;
}) {
  const felles = {
    defaultValue: verdi ?? "",
    placeholder: plassholder,
    onBlur: (e: { target: { value: string } }) => {
      const ny = e.target.value.trim() || null;
      if (ny !== verdi) void lagre(ny);
    },
  };
  return rader ? (
    <textarea
      key={verdi ?? ""}
      rows={rader}
      {...felles}
      className={`felt ${bredde} max-w-full`}
    />
  ) : (
    <input
      key={verdi ?? ""}
      {...felles}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={`felt ${bredde} max-w-full`}
    />
  );
}

/**
 * Klasselista i faget, rett til å rette i.
 *
 * «Ta ut» kobler eleven fra faget — den sletter ingenting. Eleven blir
 * stående under Elever, eventuelt uten fag, og slettes der om det er
 * meningen. Skåringene blir liggende og kommer tilbake om eleven kobles
 * på igjen.
 *
 * Feltet nederst finner elever som ikke er i faget, på navn eller klasse.
 * Finnes ingen, kan eleven opprettes rett her.
 */
function Klasseliste({
  fag,
  skolearId,
  elever,
  onApneElev,
  onLimInn,
}: {
  fag: FagIAr;
  skolearId: string;
  elever: FagElev[];
  onApneElev: (elevId: string, liste: string[]) => void;
  onLimInn: () => void;
}) {
  const [alle, setAlle] = useState<ElevRad[]>([]);
  const [sok, setSok] = useState("");
  const [markert, setMarkert] = useState(0);

  useEffect(() => {
    const last = () => void hentElever(skolearId).then(setAlle);
    last();
    return lyttElever(last);
  }, [skolearId]);

  const iFaget = new Set(elever.map((e) => e.elevId));
  const ord = sok.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const treff =
    ord.length === 0
      ? []
      : alle
          .filter((e) => !iFaget.has(e.id))
          .filter((e) => {
            const tekst =
              `${e.fornavn} ${e.etternavn} ${e.klasseNavn ?? ""}`.toLowerCase();
            return ord.every((o) => tekst.includes(o));
          })
          .slice(0, 6);
  // Ny elev krever fornavn og etternavn, og at ingen allerede heter det.
  const kanOpprette = ord.length >= 2 && treff.length === 0;

  async function leggTil(elevId: string) {
    // Høyst én gruppe per fag per år (SPEC §3.2.1): spør om eleven flyttes.
    const fra = await annenGruppe(elevId, fag.id);
    if (fra) {
      if (
        !(await bekreft(
          `Eleven står alt i ${fra.navn}. Flytte eleven hit til ${fag.kode}?\n\nSkåringene i ${fra.navn} blir liggende der.`,
        ))
      )
        return;
      await frakobleFag(elevId, fra.id);
    }
    await koblePaFag(elevId, fag.id);
    setSok("");
    setMarkert(0);
  }

  async function opprett() {
    const deler = sok.trim().split(/\s+/);
    const etternavn = deler.pop()!;
    const id = await opprettElev(deler.join(" "), etternavn);
    await leggTil(id);
  }

  async function taUt(e: FagElev) {
    const n = await tellSkaringerIFag(e.elevId, fag.id);
    const ok = await bekreft(
      `Ta ${e.fornavn} ${e.etternavn} ut av ${fag.kode}?\n\n` +
        "Eleven slettes ikke. Hen blir stående under Elever (uten fag, " +
        "om dette var det eneste) og kan slettes der." +
        (n > 0
          ? `\n\n${n} skåringer blir liggende og kommer tilbake om eleven ` +
            "legges i faget igjen."
          : ""),
    );
    if (ok) await frakobleFag(e.elevId, fag.id);
  }

  return (
    <Bolk
      tittel={`Elever · ${elever.length}`}
      nokkel="fagkort-elever"
      handling={
        <button
          onClick={onLimInn}
          className="text-liten text-blekk-dempet hover:text-aksent"
        >
          Lim inn ny liste …
        </button>
      }
    >
      {elever.length === 0 ? (
        <Stille>Ingen elever i {fag.kode} ennå. Legg dem til under.</Stille>
      ) : (
        <table className="w-full text-brod">
          <tbody>
            {elever.map((e) => (
              <tr key={e.elevId} className="group border-b border-linje-svak">
                <td className="py-1.5">
                  <button
                    onClick={() =>
                      onApneElev(
                        e.elevId,
                        elever.map((x) => x.elevId),
                      )
                    }
                    className="flex items-center gap-2 text-left hover:text-aksent"
                  >
                    <Elevfoto elevId={e.elevId} storrelse={20} />
                    <span className="hover:underline">
                      {e.fornavn} {e.etternavn}
                    </span>
                  </button>
                </td>
                <td className="w-16 py-1.5 tabular-nums text-blekk-dempet">
                  {e.klasse ?? ""}
                </td>
                <td className="w-40 py-1.5">
                  <Fordeling elev={e} />
                </td>
                <td className="w-14 py-1.5 text-right tabular-nums text-blekk-dempet">
                  {e.talt || "–"}
                </td>
                <td className="w-16 py-1.5 text-right">
                  <button
                    onClick={() => void taUt(e)}
                    className="text-liten text-blekk-svak opacity-0 hover:text-feil focus:opacity-100 group-hover:opacity-100"
                  >
                    Ta ut
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="relative mt-2 max-w-md">
        <input
          value={sok}
          onChange={(e) => {
            setSok(e.target.value);
            setMarkert(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setMarkert((i) => Math.min(i + 1, treff.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setMarkert((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (treff[markert]) void leggTil(treff[markert].id);
              else if (kanOpprette) void opprett();
            } else if (e.key === "Escape" && sok) {
              e.stopPropagation();
              setSok("");
            }
          }}
          placeholder="+ Legg til elev: skriv navn eller klasse"
          className={`${KONTROLL} w-full rounded border border-linje bg-ark px-2 text-brod outline-none focus:border-aksent`}
        />
        {(treff.length > 0 || kanOpprette) && (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-clip rounded-vanlig border border-linje bg-ark shadow-[var(--shadow-ark)]">
            {treff.map((e, i) => (
              <li key={e.id}>
                <button
                  onMouseDown={(ev) => ev.preventDefault()}
                  onClick={() => void leggTil(e.id)}
                  className={`flex w-full items-baseline gap-2 px-2 py-1 text-left text-brod ${
                    i === markert ? "bg-valgt" : "hover:bg-flate"
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {e.fornavn} {e.etternavn}
                  </span>
                  <span className="shrink-0 text-liten text-blekk-svak">
                    {[e.klasseNavn, ...e.fagKoder]
                      .filter(Boolean)
                      .join(" · ") || "uten fag"}
                  </span>
                </button>
              </li>
            ))}
            {kanOpprette && (
              <li>
                <button
                  onMouseDown={(ev) => ev.preventDefault()}
                  onClick={() => void opprett()}
                  className="w-full bg-valgt px-2 py-1 text-left text-brod"
                >
                  Ny elev «{sok.trim()}»: Enter oppretter og legger i {fag.kode}
                </button>
              </li>
            )}
          </ul>
        )}
      </div>
    </Bolk>
  );
}

/**
 * Innsatsfordelingen som én stripe. Ikke et diagram — en tett strek som lar
 * deg se hvem som skiller seg ut når du scroller nedover.
 */
function Fordeling({ elev }: { elev: FagElev }) {
  if (elev.talt === 0)
    return (
      <span className="text-liten text-blekk-svakest">ingen skåringer</span>
    );

  const deler = [
    { antall: elev.gronn, farge: TRAFIKKLYS.gronn },
    { antall: elev.gul, farge: TRAFIKKLYS.gul },
    { antall: elev.rod, farge: TRAFIKKLYS.rod },
  ];

  return (
    <span
      title={`${elev.gronn} grønne, ${elev.gul} gule, ${elev.rod} røde`}
      className="flex h-2 w-32 overflow-clip rounded-full bg-flate"
    >
      {deler.map((d, i) => (
        <span
          key={i}
          style={{
            width: `${(d.antall / elev.talt) * 100}%`,
            background: d.farge,
          }}
        />
      ))}
    </span>
  );
}

function avvik(timer: number, arstimetall: number): string {
  const diff = Math.round((timer - arstimetall) * 10) / 10;
  if (diff === 0) return "i balanse";
  return diff > 0
    ? `${diff} timer over`
    : `${Math.abs(diff)} timer igjen å planlegge`;
}

/**
 * Det Udir sier om faget: relevans, kjerneelementer, tverrfaglige temaer og
 * grunnleggende ferdigheter.
 *
 * Sammenklappet, som kompetansemålene. Dette er tekst man leser én gang i
 * august og sjelden igjen — men når man leter etter den, skal den være her
 * og ikke i en nettleserfane.
 */
function OmFaget({ grepKode }: { grepKode: string | null }) {
  const [apen, setApen] = useState(false);
  const [grep, setGrep] = useState<GrepFag | null>(null);

  useEffect(() => {
    if (!grepKode) return;
    void finnFag(grepKode).then(setGrep);
  }, [grepKode]);

  if (!grep) return null;
  const harNoe =
    grep.beskrivelse ||
    grep.kjerneelementer.length > 0 ||
    grep.tverrfaglige.length > 0 ||
    grep.ferdigheter.length > 0;
  if (!harNoe) return null;

  return (
    <section className="mb-6">
      <button
        onClick={() => setApen((v) => !v)}
        className="flex w-full items-baseline gap-2 border-b border-linje-medium pb-1 text-left"
      >
        <span className="text-brod font-semibold text-blekk">Om faget</span>
        <span className="ml-auto text-liten text-blekk-svak">
          {apen ? "Skjul" : "Vis"}
        </span>
      </button>

      {apen && (
        <div className="mt-2 space-y-3 text-brod">
          {grep.beskrivelse && (
            <p className="text-blekk-dempet">{grep.beskrivelse}</p>
          )}

          {grep.kjerneelementer.length > 0 && (
            <div>
              <p className="text-liten font-medium">Kjerneelementer</p>
              <ul className="list-disc pl-4 text-blekk-dempet">
                {grep.kjerneelementer.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
            </div>
          )}

          {grep.tverrfaglige.map((x) => (
            <div key={x.tittel}>
              <p className="text-liten font-medium">{x.tittel}</p>
              {x.beskrivelse && (
                <p className="text-blekk-dempet">{x.beskrivelse}</p>
              )}
            </div>
          ))}

          {grep.ferdigheter.length > 0 && (
            <div>
              <p className="mb-1 text-liten font-medium">
                Grunnleggende ferdigheter
              </p>
              <div className="space-y-1.5">
                {grep.ferdigheter.map((x) => (
                  <div key={x.tittel}>
                    <p className="text-liten text-blekk-dempet">{x.tittel}</p>
                    {x.beskrivelse && (
                      <p className="text-blekk-dempet">{x.beskrivelse}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Kompetansemålene fra Udir, sammenklappet.
 *
 * Ligger lukket fordi et fag har mellom seks og tretti mål, og de er lange.
 * Åpnet er det en liste å lese gjennom når du planlegger — ikke noe som skal
 * dytte resten av kortet ned resten av tiden.
 */
function Kompetansemaal({
  grepKode,
  skolearFagId,
}: {
  grepKode: string | null;
  skolearFagId: string;
}) {
  const [apen, setApen] = useState(false);
  const [grep, setGrep] = useState<GrepFag | null>(null);
  const [dekket, setDekket] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!grepKode) return;
    void finnFag(grepKode).then(setGrep);
  }, [grepKode]);

  useEffect(() => {
    void hentDekkedeMal(skolearFagId).then(setDekket);
  }, [skolearFagId]);

  if (!grepKode) {
    return (
      <p className="mb-6 text-liten text-blekk-svak">
        Ingen fagkode fra Udir. Legg den inn over for å få kompetansemålene hit.
      </p>
    );
  }

  if (!grep) {
    return (
      <p className="mb-6 text-liten text-blekk-svak">
        Fant ikke {grepKode} i faglista.
      </p>
    );
  }

  const antallDekket = grep.kompetansemaal.filter((m) =>
    dekket.has(m.kode),
  ).length;
  const mangler = grep.kompetansemaal.length - antallDekket;

  return (
    <section className="mb-6">
      <button
        onClick={() => setApen((v) => !v)}
        className="flex w-full items-baseline gap-2 border-b border-linje-medium pb-1 text-left"
      >
        <span className="text-brod font-semibold text-blekk">
          Kompetansemål
        </span>
        <span className="tabular-nums text-liten text-blekk-svak">
          {antallDekket} av {grep.kompetansemaal.length} planlagt
        </span>
        <span className="ml-auto text-liten text-blekk-svak">
          {apen ? "Skjul" : "Vis"}
        </span>
      </button>

      {/*
        Hvor mye av faget som er plassert i en periode. Sier ikke noe om hva
        som er undervist — bare hva som er planlagt inn et sted, og dermed
        hva som ennå ikke har fått plass i året.
      */}
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-clip rounded-full bg-linje-medium">
          <div
            className="h-full rounded-full bg-aksent"
            style={{
              width: `${grep.kompetansemaal.length === 0 ? 0 : (antallDekket / grep.kompetansemaal.length) * 100}%`,
            }}
          />
        </div>
        <span className="shrink-0 text-liten tabular-nums text-blekk-dempet">
          {mangler === 0 ? "alle dekket" : `${mangler} mangler`}
        </span>
      </div>

      {apen && (
        <>
          <p className="mt-2 text-liten text-blekk-svak">
            {grep.navn} · {grep.laereplan}
          </p>
          <ul className="mt-1 space-y-1.5">
            {grep.kompetansemaal.map((m) => (
              <li key={m.kode} className="flex gap-2 text-brod">
                <span
                  aria-hidden
                  title={
                    dekket.has(m.kode)
                      ? "Plassert i en periode"
                      : "Ikke plassert"
                  }
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    dekket.has(m.kode) ? "bg-aksent" : "bg-linje-sterk"
                  }`}
                />
                <span className={dekket.has(m.kode) ? "" : "text-blekk-dempet"}>
                  {m.tekst}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Prikkens farge: klassens skåringer i økta, i trafikklysets fem trinn. */
const LOGGFARGE = {
  gronn: "var(--color-lys-gronn)",
  gronngul: "var(--color-lys-gronngul)",
  gul: "var(--color-lys-gul)",
  oransje: "var(--color-lys-oransje)",
  rod: "var(--color-lys-rod)",
} as const;

/** Hvor mange logger som står før «Vis alle». */
const LOGG_SYNLIGE = 8;

/**
 * Øktloggen i faget som tidslinje, som notatene på elevkortet: dato, tema
 * og loggen, nyeste først. Prikken har fargen til hvordan klassen ble skåret
 * den timen. Tema åpner økta; loggen kan rettes rett her. Har du hatt faget
 * flere år, kan du bla mellom dem.
 */
function Fagslogg({ fag, skolearId }: { fag: FagIAr; skolearId: string }) {
  const [ar, setAr] = useState(skolearId);
  const [arene, setArene] = useState<{ skolearId: string; navn: string }[]>([]);
  const [logg, setLogg] = useState<FagsloggRad[]>([]);
  const [alle, setAlle] = useState(false);
  const ark = useArk();

  useEffect(() => {
    void hentArForFag(fag.fagId).then(setArene);
  }, [fag.fagId]);

  useEffect(() => {
    const last = () => void hentFagslogg(fag.fagId, ar).then(setLogg);
    last();
    setAlle(false);
    // Skrives loggen i en økt over kortet, skal den stå her etterpå.
    const av = [lytt(last), lyttOktvisning(last)];
    return () => av.forEach((f) => f());
  }, [fag.fagId, ar]);

  const synlige = alle ? logg : logg.slice(0, LOGG_SYNLIGE);

  return (
    <Bolk
      tittel={logg.length > 0 ? `Øktlogg · ${logg.length}` : "Øktlogg"}
      nokkel="fagkort-oktlogg"
      handling={
        arene.length > 1 ? (
          <Velger
            verdi={ar}
            settVerdi={setAr}
            variant="liten"
            etikett="Skoleår"
            valg={arene.map((a) => ({ verdi: a.skolearId, tekst: a.navn }))}
          />
        ) : undefined
      }
    >
      {logg.length === 0 ? (
        <Stille>
          Ingen øktlogg i {fag.kode}
          {ar !== skolearId
            ? ` ${arene.find((a) => a.skolearId === ar)?.navn ?? ""}`
            : ""}{" "}
          ennå. Den skrives nederst i hver økt.
        </Stille>
      ) : (
        <div>
          {synlige.map((l, i) => {
            const f = ukesfarge(l);
            return (
              <div key={l.oktId} className="flex gap-3">
                <Tidslinjedato dato={l.dato} />
                <Tidslinjestrek
                  sist={i === synlige.length - 1}
                  farge={f ? LOGGFARGE[f] : null}
                  tittel={
                    f
                      ? `${l.gronn} grønne, ${l.gul} gule, ${l.rod} røde`
                      : "Ikke skåret"
                  }
                />
                <div className="min-w-0 flex-1 pb-4">
                  <button
                    onClick={() => ark.apneOkt(l.oktId)}
                    className="flex max-w-full items-baseline gap-2 text-left text-liten hover:text-aksent"
                  >
                    <Kappet
                      verdi={l.tema ?? "Uten tema"}
                      klasse={l.tema ? "text-blekk-dempet" : "text-blekk-svak"}
                    />
                    {l.klokkeslett && (
                      <span className="shrink-0 tabular-nums text-blekk-svak">
                        {l.klokkeslett}
                      </span>
                    )}
                  </button>
                  <div className="-mx-2">
                    <Markdownfelt
                      gjoremal
                      key={l.oktId}
                      verdi={l.logg}
                      onLagre={async (v) => {
                        await endreOkt(l.oktId, { logg: v });
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
          {logg.length > LOGG_SYNLIGE && (
            <button
              onClick={() => setAlle((v) => !v)}
              className="text-liten text-blekk-svak hover:text-blekk"
            >
              {alle ? "Vis færre" : `Vis alle ${logg.length}`}
            </button>
          )}
        </div>
      )}
    </Bolk>
  );
}

/** En bolk i fagkortet. Med nøkkel kan den legges sammen, og valget huskes. */
function Bolk({
  tittel,
  nokkel,
  handling,
  children,
}: {
  tittel: string;
  nokkel?: string;
  handling?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [apen, setApen] = useApen(nokkel);
  return (
    <section className="mb-6">
      <div
        className={`flex items-baseline justify-between border-b border-linje-medium pb-1 ${apen ? "mb-2" : ""}`}
      >
        {nokkel ? (
          <Sammenleggknapp
            tittel={tittel}
            apen={apen}
            onBytt={() => setApen(!apen)}
          />
        ) : (
          <h3 className="text-brod font-semibold text-blekk">{tittel}</h3>
        )}
        {apen && handling}
      </div>
      <Utfold apen={apen}>{children}</Utfold>
    </section>
  );
}

function Stille({ children }: { children: React.ReactNode }) {
  return <p className="py-1 text-brod text-blekk-svak">{children}</p>;
}

function kort(dato: string): string {
  return new Date(`${dato}T00:00:00`).toLocaleDateString("nb-NO", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

/**
 * Skalaen faget skåres med (ARBEIDSLISTE 22.7): skalaene for skåring eller
 * begge. Øktene som er skåret, beholder verdiene sine.
 */
function Skaringsskala({
  fag,
  onEndret,
}: {
  fag: FagIAr;
  onEndret: () => void;
}) {
  const [skalaer, setSkalaer] = useState<Skala[]>([]);
  useEffect(() => {
    void hentSkalaer().then((s) =>
      setSkalaer(s.filter((x) => x.bruksomrade !== "vurdering")),
    );
  }, []);
  const verdi =
    fag.skaringsskalaId ?? skalaer.find((s) => s.innebygd)?.id ?? "";
  return (
    <label className="block">
      <Velger
        verdi={verdi}
        etikett="Skåringsskala"
        valg={skalaer.map((s) => ({ verdi: s.id, tekst: s.navn }))}
        settVerdi={async (v) => {
          if (v === verdi) return;
          const ok = await bekreft(
            "Bytte skåringsskala for faget?\n\nØktene som er skåret, beholder " +
              "verdiene sine. Nye skåringer bruker den nye skalaen.",
          );
          if (!ok) return;
          await endreFagIAr(fag.id, { skaringsskala_id: v });
          onEndret();
        }}
      />
    </label>
  );
}
