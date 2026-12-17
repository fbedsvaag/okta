import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  INNFORINGER,
  harSkala,
  lagKolonne,
  settCelle,
  type Innforing,
} from "../data/egenkolonne";
import type { Karakterresultat, Karaktervurdering } from "../data/karakterer";
import { hentVurderingsskalaer } from "../data/vurderinger";
import type { Skala } from "../skala";
import { Felt, Knapp } from "../ui/felles";
import { Velger } from "../ui/Velger";
import { visToast } from "../ui/Toast";

/**
 * Kolonner du fører inn selv i Karakterer (ARBEIDSLISTE 43.1–43.3, lerretet
 * UnslopKarakterer): vinduet ved «+», og cellene som redigeres der de står.
 */

/** Karakter 1–6, den vanlige skalaen for en ny kolonne. */
const KARAKTER = "5ca1a000-0000-4000-8000-000000000004";

/** «Ny kolonne»: vinduet ved knappen + etter siste kolonne (43.1). */
export function NyKolonne({
  x,
  y,
  skolearFagId,
  onLaget,
  onLukk,
}: {
  x: number;
  y: number;
  skolearFagId: string;
  onLaget: () => void;
  onLukk: () => void;
}) {
  const [navn, setNavn] = useState("");
  const [dato, setDato] = useState(new Date().toLocaleDateString("sv-SE"));
  const [innforing, setInnforing] = useState<Innforing>("karakter");
  const [skalaer, setSkalaer] = useState<Skala[]>([]);
  const [skalaId, setSkalaId] = useState(KARAKTER);
  const [teller, setTeller] = useState(true);
  const [vekt, setVekt] = useState(1);
  const [kalender, setKalender] = useState(false);
  const boks = useRef<HTMLDivElement>(null);
  const [plass, setPlass] = useState({ x, y });

  useEffect(() => {
    void hentVurderingsskalaer().then(setSkalaer);
  }, []);
  useLayoutEffect(() => {
    const el = boks.current;
    if (!el) return;
    setPlass({
      x: Math.max(8, Math.min(x, window.innerWidth - el.offsetWidth - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - el.offsetHeight - 8)),
    });
  }, [x, y]);
  useEffect(() => {
    const ut = (e: MouseEvent) => {
      if (!boks.current?.contains(e.target as Node)) onLukk();
    };
    const tast = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onLukk();
    };
    window.addEventListener("mousedown", ut);
    window.addEventListener("keydown", tast, true);
    return () => {
      window.removeEventListener("mousedown", ut);
      window.removeEventListener("keydown", tast, true);
    };
  }, [onLukk]);

  const skala = harSkala(innforing);
  async function lag() {
    if (!navn.trim()) return;
    await lagKolonne({
      skolearFagId,
      tittel: navn.trim(),
      dato: dato || null,
      innforing,
      skalaId: skala ? skalaId : KARAKTER,
      vekt: skala && teller ? vekt : 0,
      visIKalender: kalender,
    });
    onLaget();
    onLukk();
  }

  return createPortal(
    <div
      ref={boks}
      role="dialog"
      aria-label="Ny kolonne"
      data-esc-forst
      onKeyDown={(e) => {
        if (e.key === "Enter" && !(e.target as HTMLElement).closest("button"))
          void lag();
      }}
      style={{ left: plass.x, top: plass.y }}
      className="glass-meny fixed z-50 w-[320px] rounded-[14px] p-4 text-brod"
    >
      <h3 className="mb-3 text-[calc(14px*var(--tekst-skala))] font-semibold">
        Ny kolonne
      </h3>
      <div className="flex flex-col gap-3">
        <Felt etikett="Navn" verdi={navn} settVerdi={setNavn} autoFocus />
        <Felt etikett="Dato" type="date" verdi={dato} settVerdi={setDato} />
        <div>
          <span className="mb-1 block text-etikettfelt text-blekk-dempet">
            Hva skal føres inn
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {INNFORINGER.map((t) => (
              <button
                key={t.id}
                onClick={() => setInnforing(t.id)}
                className={`rounded-[8px] px-2.5 py-2 text-left ${
                  innforing === t.id
                    ? "bg-valgt shadow-[inset_0_0_0_1.5px_var(--color-aksent)]"
                    : "bg-flate-svak hover:bg-flate"
                }`}
              >
                <span className="block font-medium">{t.navn}</span>
                <span className="block text-etikett text-blekk-svak">
                  {t.hint}
                </span>
              </button>
            ))}
          </div>
        </div>
        {skala && (
          <>
            <label className="block">
              <span className="mb-1 block text-etikettfelt text-blekk-dempet">
                Skala
              </span>
              <Velger
                verdi={skalaId}
                settVerdi={setSkalaId}
                valg={skalaer.map((s) => ({ verdi: s.id, tekst: s.navn }))}
              />
            </label>
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={teller}
                onChange={(e) => setTeller(e.target.checked)}
                className="mt-1 accent-[var(--color-aksent)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block">Teller i karaktergrunnlaget</span>
                <span className="block text-etikett text-blekk-svak">
                  Tas med når «Beregnet» regnes ut.
                </span>
              </span>
            </label>
            {teller && (
              <div className="ml-6 flex items-center gap-2 text-blekk-dempet">
                Vekt
                <button
                  onClick={() => setVekt((w) => Math.max(1, w - 1))}
                  aria-label="Teller mindre"
                  className="grid h-6 w-6 place-items-center rounded-full hover:bg-flate"
                >
                  −
                </button>
                <span className="w-4 text-center tabular-nums text-blekk">
                  {vekt}
                </span>
                <button
                  onClick={() => setVekt((w) => Math.min(5, w + 1))}
                  aria-label="Teller mer"
                  className="grid h-6 w-6 place-items-center rounded-full hover:bg-flate"
                >
                  +
                </button>
              </div>
            )}
          </>
        )}
        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={kalender}
            onChange={(e) => setKalender(e.target.checked)}
            className="mt-1 accent-[var(--color-aksent)]"
          />
          <span className="min-w-0 flex-1">
            <span className="block">Vis i kalenderen</span>
            <span className="block text-etikett text-blekk-svak">
              Som en hendelse bare du ser. Den sendes ikke til elevene.
            </span>
          </span>
        </label>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Knapp variant="stille" onClick={onLukk}>
          Avbryt
        </Knapp>
        <Knapp
          variant="primar"
          disabled={!navn.trim()}
          onClick={() => void lag()}
        >
          Lag kolonne ↵
        </Knapp>
      </div>
    </div>,
    document.body,
  );
}

/**
 * En celle i en kolonne du fører inn selv (43.3): skrives der den står.
 * ↵ og ↓ går til samme kolonne hos neste elev, ↑ til forrige.
 */
export function Egencelle({
  v,
  r,
  elevId,
  rad,
  onLagret,
}: {
  v: Karaktervurdering;
  r: Karakterresultat | undefined;
  elevId: string;
  rad: number;
  onLagret: () => void;
}) {
  const nokkel = (i: number, del = "a") => `${v.id}:${i}:${del}`;
  const flytt = (el: HTMLElement, retning: 1 | -1, del: string) => {
    el.blur();
    document
      .querySelector<HTMLElement>(
        `[data-celle="${nokkel(rad + retning, del)}"]`,
      )
      ?.focus();
  };
  const taster = (del: string) => (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      flytt(e.currentTarget, 1, del);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      flytt(e.currentTarget, -1, del);
    } else if (e.key === "Escape") e.currentTarget.blur();
  };
  const felt =
    "rounded-md bg-transparent px-1 py-1 outline-none placeholder:text-blekk-svakest hover:bg-flate-svak focus:bg-ark focus:shadow-[inset_0_0_0_1.5px_var(--color-aksent)]";

  /** Svaret er false når karakteren ikke finnes på skalaen. */
  async function lagre(endring: Parameters<typeof settCelle>[2]) {
    const ok = await settCelle(v.id, elevId, endring);
    if (!ok) visToast(`«${endring.kode}» finnes ikke på skalaen`);
    onLagret();
    return ok;
  }

  if (v.innforing === "avkrysning")
    return (
      <input
        type="checkbox"
        data-celle={nokkel(rad)}
        aria-label={v.tittel}
        checked={r?.leveranse === "levert"}
        onChange={(e) => void lagre({ avkrysset: e.target.checked })}
        onKeyDown={taster("a")}
        className="accent-[var(--color-aksent)]"
      />
    );

  const karakter = (
    <input
      key={`k-${r?.kode ?? ""}`}
      data-celle={nokkel(rad)}
      aria-label={`${v.tittel}, karakter`}
      defaultValue={r?.kode ?? ""}
      placeholder="–"
      onBlur={(e) => {
        const felt = e.target;
        const ny = felt.value.trim();
        if (ny === (r?.kode ?? "")) return;
        // Det som ikke ble lagret, skal ikke bli stående som om det var det.
        void lagre({ kode: ny }).then((ok) => {
          if (!ok) felt.value = r?.kode ?? "";
        });
      }}
      onKeyDown={taster("a")}
      className={`${felt} w-10 text-center text-[14px] font-semibold tabular-nums`}
    />
  );
  const tekst = (del: string, bredde: string, plassholder: string) => (
    <input
      key={`t-${r?.kommentar ?? ""}`}
      data-celle={nokkel(rad, del)}
      aria-label={`${v.tittel}, ${plassholder.toLowerCase()}`}
      defaultValue={r?.kommentar ?? ""}
      placeholder={plassholder}
      onBlur={(e) => {
        const ny = e.target.value.trim();
        if (ny !== (r?.kommentar ?? "")) void lagre({ kommentar: ny });
      }}
      onKeyDown={taster(del)}
      className={`${felt} ${bredde} text-[13px]`}
    />
  );

  if (v.innforing === "tekst") return tekst("a", "w-[150px]", "Skriv …");
  if (v.innforing === "karakter_kommentar")
    return (
      <span className="inline-flex items-center gap-1">
        {karakter}
        {tekst("b", "w-[150px]", "Skriv kommentar")}
      </span>
    );
  return karakter;
}
