import { useEffect, useState, type ReactNode } from "react";
import { confirm as bekreft } from "@tauri-apps/plugin-dialog";
import {
  endreVurdering,
  hentVurderingsskalaer,
  settFrist,
  type Vurdering,
  type Vurderingstype,
} from "../../data/vurderinger";
import { kortDag } from "../../data/vurderingsoversikt";
import type { Skala } from "../../skala";
import { Bryter, Fagfirkant } from "../../ui/felles";
import { Klikkbar } from "../../ui/Klikkbar";
import { Notat } from "../../ui/Notat";
import { Redigerbartnavn } from "../../ui/Redigerbartnavn";
import { TYPER } from "../Vurderingsfelter";

/**
 * Toppen av vurderingen (39.2, tegningen UnslopSamtaler): stien, tittelen
 * med fagfarge, «Muntlig · Karakter 1–6 · frist ons 16.9» der hver del
 * kan klikkes og endres, beskrivelsen rett under, og fanene. Det som før
 * sto i «Om vurderingen» nederst i Planlegg, endres her.
 */
export function Vurderingstopp({
  vurdering: v,
  sti,
  hoyre,
  faner,
  settFane,
  onEndret,
  ekstra,
}: {
  /** mer i meta-linja, etter fristen: økta vurderingen holdes i */
  ekstra?: ReactNode;
  vurdering: Vurdering;
  sti?: ReactNode;
  /** «0 av 32 ferdig», kopier-knappen og ⋯ */
  hoyre: ReactNode;
  /** fanene under, med gjeldende og bytte */
  faner: { verdi: string; valg: { id: string; navn: string }[] };
  settFane: (id: string) => void;
  onEndret: () => void;
}) {
  const [skalaer, setSkalaer] = useState<Skala[]>([]);
  useEffect(() => void hentVurderingsskalaer().then(setSkalaer), []);

  const type = TYPER.find((t) => t.verdi === v.type)?.navn ?? "Ingen type";
  const valgrad =
    "block w-full rounded-[8px] px-2.5 py-1.5 text-left text-brod hover:bg-flate";

  return (
    <header className="shrink-0 border-b border-linje-svak px-8 pt-4">
      {sti}
      <div className="mt-1.5 flex items-center gap-4">
        <span className="flex min-w-0 items-center gap-2.5 text-[calc(22px*var(--tekst-skala))] font-medium tracking-[-.01em]">
          <Fagfirkant farge={v.farge} storrelse={10} />
          <Redigerbartnavn
            verdi={v.tittel}
            klasse="min-w-0 truncate"
            tittel="Klikk for å endre tittelen"
            onLagre={async (tittel) => {
              await endreVurdering(v.id, { tittel });
              onEndret();
            }}
          />
        </span>
        <span className="flex-1" />
        {hoyre}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-1 text-[calc(13.5px*var(--tekst-skala))] text-blekk-dempet">
        <Klikkbar liten tittel="Type" tekst={type}>
          {(lukk) => (
            <div className="w-44">
              {TYPER.map((t) => (
                <button
                  key={t.verdi}
                  aria-pressed={t.verdi === v.type}
                  onClick={async () => {
                    lukk();
                    if (t.verdi === v.type) return;
                    await endreVurdering(v.id, {
                      type: t.verdi as Vurderingstype,
                    });
                    onEndret();
                  }}
                  className={`${valgrad} ${t.verdi === v.type ? "font-semibold" : ""}`}
                >
                  {t.navn}
                </button>
              ))}
            </div>
          )}
        </Klikkbar>
        <span aria-hidden className="-ml-1 text-blekk-svak">
          ,
        </span>
        <Klikkbar liten tittel="Skala" tekst={v.skalaNavn}>
          {(lukk) => (
            <div className="w-56">
              {skalaer.map((s) => (
                <button
                  key={s.id}
                  aria-pressed={s.id === v.skalaId}
                  onClick={async () => {
                    lukk();
                    if (s.id === v.skalaId) return;
                    if (
                      !(await bekreft(
                        "Bytte skala? Resultater som allerede er ført peker på verdier " +
                          "i den gamle skalaen og må føres på nytt.",
                      ))
                    )
                      return;
                    await endreVurdering(v.id, { skala_id: s.id });
                    onEndret();
                  }}
                  className={`${valgrad} ${s.id === v.skalaId ? "font-semibold" : ""}`}
                >
                  {s.navn}
                </button>
              ))}
            </div>
          )}
        </Klikkbar>
        <span aria-hidden className="-ml-1 text-blekk-svak">
          ,
        </span>
        <Klikkbar
          liten
          tittel="Frist"
          tekst={v.frist ? `frist ${kortDag(v.frist)}` : "ingen frist"}
        >
          {(lukk) => (
            <label className="flex items-center gap-2 text-[13px]">
              <span className="text-blekk-dempet">Frist</span>
              <input
                type="date"
                autoFocus
                defaultValue={v.frist ?? ""}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                onBlur={async (e) => {
                  const ny = e.target.value || null;
                  if (ny !== v.frist) {
                    // Økta følger fristen når det finnes en økt den dagen.
                    await settFrist(v.id, ny);
                    onEndret();
                  }
                  lukk();
                }}
                className="rounded-md bg-flate-svak px-2 py-1 tabular-nums outline-none"
              />
            </label>
          )}
        </Klikkbar>
        {ekstra && (
          <>
            <span aria-hidden className="-ml-1 text-blekk-svak">
              ,
            </span>
            {ekstra}
          </>
        )}
      </div>

      <div className="mt-0.5 max-w-[720px] text-[calc(13.5px*var(--tekst-skala))] text-blekk-svak">
        <Notat
          key={v.beskrivelse ?? ""}
          verdi={v.beskrivelse ?? ""}
          minHoyde={20}
          plassholder="Legg til en beskrivelse"
          onForlat={async (t) => {
            const ny = t.trim() || null;
            if (ny === (v.beskrivelse ?? null)) return;
            await endreVurdering(v.id, { beskrivelse: ny });
            onEndret();
          }}
        />
      </div>

      <div className="mt-3">
        <Bryter verdi={faner.verdi} settVerdi={settFane} valg={faner.valg} />
      </div>
    </header>
  );
}
