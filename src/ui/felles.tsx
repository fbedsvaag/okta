import { fagfarge } from "./farger";
import { Glideflate } from "./Glideflate";
import { useInngang } from "./bevegelse";
import { Hovermarkor } from "./Hovermarkor";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/**
 * Referansen er den norske klassejournalen: linjert, tett, uten pynt (§13).
 * Alt her er nedtonet med vilje — trafikklyset skal være det eneste stedet i
 * appen med mettet farge.
 */

/**
 * Felles høyde på alt som står på en verktøylinje.
 *
 * Knapper, søkefelt og nedtrekkslister sto før med hver sin padding, og da
 * flukter de ikke — det var en stor del av det som leste som hjemmesnekra.
 * Høyden er satt i `em` så den følger tekststørrelsen (§4.8).
 */
export const KONTROLL = "h-[2.2em] leading-none";

export function Knapp({
  children,
  onClick,
  variant = "vanlig",
  disabled,
  type = "button",
  tittel,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "vanlig" | "primar" | "stille" | "farlig";
  disabled?: boolean;
  type?: "button" | "submit";
  tittel?: string;
}) {
  const stil = {
    // Kanten er `linje-sterk`, ikke `linje`. Den siste er en hårstrek laget
    // for tabellrader, og en knapp med den kanten har ingenting å stå på.
    vanlig:
      "border-linje-sterk bg-ark text-blekk hover:bg-flate active:bg-flate-svak",
    primar:
      "border-aksent bg-aksent text-ark hover:bg-aksent-mork active:bg-aksent-dyp",
    stille:
      "border-transparent text-blekk-dempet hover:bg-flate hover:text-blekk active:bg-flate-svak",
    farlig:
      "border-transparent text-feil hover:bg-feil-flate active:bg-feil-flate",
  }[variant];

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={tittel}
      /*
       * `inline-flex` med sentrering, ikke bare en høyde: med `leading-none`
       * og fast høyde satt teksten høyt i knappen, og det er det som leser
       * som hjemmesnekra mer enn noe annet.
       *
       * `rounded-vanlig` er appens egen radius. Tailwinds `rounded` ga
       * knappene andre hjørner enn alle andre flater.
       */
      className={`${KONTROLL} inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-vanlig border px-3 text-brod font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 ${stil}`}
    >
      {children}
    </button>
  );
}

/**
 * Tegnede symboler, ikke emoji.
 *
 * Emoji tegnes av systemet i sin egen stil og farge, og bryter med alt annet
 * på skjermen — DESIGN.md forbyr dem. Disse arver `currentColor` og
 * tekststørrelsen, så de hører til der de står.
 */
export function Ikon({
  navn,
  klasse = "",
}: {
  navn:
    | "las"
    | "las-fylt"
    | "apen-las"
    | "kryss"
    | "hake"
    | "pil"
    | "markor"
    | "vinkel"
    | "opp"
    | "ned"
    | "motte-ikke"
    | "notat"
    | "notat-fylt";
  klasse?: string;
}) {
  const felles = {
    "aria-hidden": true,
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: `inline-block h-[1em] w-[1em] ${klasse}`,
  };

  switch (navn) {
    case "las":
      return (
        <svg {...felles}>
          <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" />
          <path d="M5.5 7V4.8a2.5 2.5 0 0 1 5 0V7" />
        </svg>
      );
    case "las-fylt":
      return (
        <svg {...felles}>
          <rect
            x="3.5"
            y="7"
            width="9"
            height="6.5"
            rx="1.2"
            fill="currentColor"
          />
          <path d="M5.5 7V4.8a2.5 2.5 0 0 1 5 0V7" />
        </svg>
      );
    case "notat":
      // Et ark med linjer: notatet fra samtalen.
      return (
        <svg {...felles}>
          <path d="M4 2.5h6l2.5 2.5v8.5H4z" />
          <path d="M6 7.5h4.5M6 10h3" />
        </svg>
      );
    case "notat-fylt":
      return (
        <svg {...felles}>
          <path
            d="M4 2.5h6l2.5 2.5v8.5H4z"
            fill="currentColor"
            fillOpacity={0.18}
          />
          <path d="M6 7.5h4.5M6 10h3" />
        </svg>
      );
    case "motte-ikke":
      // Sirkel med skråstrek: samtalen ble ikke noe av.
      return (
        <svg {...felles}>
          <circle cx="8" cy="8" r="5.5" />
          <path d="M4.2 11.8l7.6-7.6" />
        </svg>
      );
    case "apen-las":
      return (
        <svg {...felles}>
          <rect x="3.5" y="7" width="9" height="6.5" rx="1.2" />
          <path d="M5.5 7V4.8a2.5 2.5 0 0 1 4.8-.9" />
        </svg>
      );
    case "kryss":
      return (
        <svg {...felles}>
          <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
        </svg>
      );
    case "hake":
      return (
        <svg {...felles}>
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      );
    case "pil":
      return (
        <svg {...felles}>
          <path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" />
        </svg>
      );
    case "opp":
      return (
        <svg {...felles}>
          <path d="M8 12.5v-9M4.5 7L8 3.5 11.5 7" />
        </svg>
      );
    case "ned":
      return (
        <svg {...felles}>
          <path d="M8 3.5v9M4.5 9L8 12.5 11.5 9" />
        </svg>
      );
    case "vinkel":
      return (
        <svg {...felles}>
          <path d="M4.5 6.5L8 10l3.5-3.5" />
        </svg>
      );
    case "markor":
      return (
        <svg {...felles} fill="currentColor" stroke="none">
          <path d="M5.5 3.5l6 4.5-6 4.5z" />
        </svg>
      );
  }
}

export function Felt({
  etikett,
  verdi,
  settVerdi,
  plassholder,
  type = "text",
  bredde = "w-full",
  autoFocus,
  onEnter,
}: {
  etikett?: string;
  verdi: string;
  settVerdi: (v: string) => void;
  plassholder?: string;
  type?: "text" | "date";
  bredde?: string;
  autoFocus?: boolean;
  onEnter?: () => void;
}) {
  return (
    <label className={`block ${bredde}`}>
      {etikett && (
        <span className="mb-1 block text-etikettfelt text-blekk-dempet">
          {etikett}
        </span>
      )}
      <input
        type={type}
        value={verdi}
        autoFocus={autoFocus}
        placeholder={plassholder}
        onChange={(e) => settVerdi(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
        className="felt w-full"
      />
    </label>
  );
}

/**
 * Et lite felt inne i en setning (41.5–41.6): «Samtalene varer [20] min med
 * [5] min pause mellom.» Tall lagres ved Enter og når feltet forlates; tomt
 * felt gir null.
 */
export function Setningsfelt({
  verdi,
  settVerdi,
  enhet,
  plassholder,
  bredde = "3ch",
  etikett,
}: {
  verdi: number | null;
  settVerdi: (v: number | null) => void;
  enhet?: string;
  plassholder?: string;
  /** bredden på tallet, i CSS */
  bredde?: string;
  /** for skjermlesere, når setningen rundt ikke sier det */
  etikett: string;
}) {
  const [tekst, setTekst] = useState(verdi === null ? "" : String(verdi));
  useEffect(() => setTekst(verdi === null ? "" : String(verdi)), [verdi]);
  function lagre() {
    const t = tekst.trim().replace(",", ".");
    const n = t === "" ? null : Number(t);
    if (n !== null && !Number.isFinite(n)) {
      setTekst(verdi === null ? "" : String(verdi));
      return;
    }
    if (n !== verdi) settVerdi(n);
  }
  return (
    <label className="felt i-setning cursor-text">
      <input
        value={tekst}
        inputMode="decimal"
        aria-label={etikett}
        placeholder={plassholder}
        onChange={(e) => setTekst(e.target.value)}
        onBlur={lagre}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            lagre();
            (e.target as HTMLInputElement).blur();
          }
        }}
        style={{ width: bredde }}
        className="bg-transparent text-right tabular-nums outline-none placeholder:text-blekk-svak"
      />
      {enhet && <span className="ml-1 text-blekk-dempet">{enhet}</span>}
    </label>
  );
}

export function Tomtilstand({
  tekst,
  handling,
}: {
  tekst: string;
  handling?: ReactNode;
}) {
  return (
    <div className="border border-dashed border-linje px-4 py-8 text-center text-brod text-blekk-dempet">
      <p>{tekst}</p>
      {handling && <div className="mt-3 flex justify-center">{handling}</div>}
    </div>
  );
}

/**
 * Faget som en liten firkant i fagfargen — samme form som rutene i
 * heatmapet og feltene i logoen (DESIGN.md §4). 8 px i lister, 10–12 px ved
 * titler. Aldri som strek i venstremarg, aldri som flate.
 *
 * Står firkanten ved en tittel med fag over eller under, skal den ligge i
 * egen kolonne på linje med tittelen — ikke skyves inn i tekstlinja.
 */
export function Fagfirkant({
  farge,
  storrelse = 8,
  klasse = "",
}: {
  farge: string | null;
  storrelse?: 8 | 10 | 12;
  klasse?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 rounded-[2px] ${klasse}`}
      style={{
        width: storrelse,
        height: storrelse,
        background: farge ? fagfarge(farge) : "var(--color-linje-sterk)",
      }}
    />
  );
}

/**
 * Fagkoden som merke: nøytral brikke med fagets lille firkant foran
 * (ARBEIDSLISTE 20.2). Farge betyr data: bare trafikklyset er mettet, så
 * faget får ikke flate eller tekst i sin farge.
 */
export function Fagmerke({
  kode,
  farge,
  liten,
}: {
  kode: string;
  farge: string | null;
  liten?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-stor bg-flate font-medium text-blekk-dempet ${
        liten ? "px-1 py-0 text-etikett" : "px-1.5 py-0.5 text-liten"
      }`}
    >
      <Fagfirkant farge={farge} />
      {kode}
    </span>
  );
}

/**
 * Av/på for kolonner i en tabell. Valget hører til brukeren, ikke til dataene,
 * men lagres i `innstilling` slik at det følger databasen til en annen maskin.
 */
export function Kolonnevelger({
  valgbare,
  vis,
  onEndre,
}: {
  valgbare: readonly { id: string; navn: string }[];
  vis: ReadonlySet<string>;
  onEndre: (id: string, pa: boolean) => void;
}) {
  const [apen, setApen] = useState(false);

  return (
    <div className="relative">
      <Knapp variant="stille" onClick={() => setApen((v) => !v)}>
        Kolonner
      </Knapp>
      {apen && (
        <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded border border-linje bg-ark p-2 shadow-lg">
          {valgbare.map((k) => (
            <label
              key={k.id}
              className="flex items-center gap-2 py-0.5 text-brod hover:bg-flate"
            >
              <input
                type="checkbox"
                checked={vis.has(k.id)}
                onChange={(e) => onEndre(k.id, e.target.checked)}
              />
              {k.navn}
            </label>
          ))}
          <button
            onClick={() => setApen(false)}
            className="mt-1 w-full border-t border-linje-medium pt-1 text-liten text-blekk-dempet"
          >
            Lukk
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Fagfilter som knapperad i stedet for rullegardin.
 *
 * En enkeltlærer har tre–fire fag. Da er en nedtrekksliste to klikk og et
 * søk etter noe man allerede vet navnet på, mens knappene viser alle valgene
 * samtidig — og fargen gjør at man kjenner igjen faget uten å lese koden.
 *
 * Tom streng betyr «alle fag», og er alltid første knapp.
 */
export function Fagfiltre({
  fag,
  valgt,
  settValgt,
  alleTekst = "Alle fag",
}: {
  fag: { id: string; kode: string; farge: string | null }[];
  valgt: string;
  settValgt: (id: string) => void;
  alleTekst?: string;
}) {
  if (fag.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Fagknapp aktiv={valgt === ""} farge={null} onClick={() => settValgt("")}>
        {alleTekst}
      </Fagknapp>
      {fag.map((f) => (
        <Fagknapp
          key={f.id}
          aktiv={valgt === f.id}
          farge={f.farge}
          // Et nytt klikk på det valgte faget slår filteret av igjen, så man
          // slipper å sikte på «Alle fag» for å komme tilbake.
          onClick={() => settValgt(valgt === f.id ? "" : f.id)}
        >
          {f.kode}
        </Fagknapp>
      ))}
    </div>
  );
}

/**
 * Fagfilter med flere valg, og AND/OR mellom dem.
 *
 * Deler knappene med `Fagfiltre` over. Bryteren vises først når to fag er
 * valgt — med ett fag betyr «alle» og «minst ett» det samme, og et valg som
 * ikke gjør noe er verre enn ingen.
 */
export function Fagflervalg({
  fag,
  valgte,
  settValgte,
  modus,
  settModus,
  utenFag,
  settUtenFag,
  antallUtenFag,
}: {
  fag: { id: string; kode: string; farge: string | null }[];
  valgte: ReadonlySet<string>;
  settValgte: (v: Set<string>) => void;
  modus: "alle" | "minstEtt";
  settModus: (m: "alle" | "minstEtt") => void;
  /** «Uten fag»: elevene som ikke er koblet til noe fag. Valgfritt. */
  utenFag?: boolean;
  settUtenFag?: (pa: boolean) => void;
  antallUtenFag?: number;
}) {
  if (fag.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Fagknapp
        aktiv={valgte.size === 0 && !utenFag}
        farge={null}
        onClick={() => {
          settValgte(new Set());
          settUtenFag?.(false);
        }}
      >
        Alle fag
      </Fagknapp>
      {fag.map((f) => (
        <Fagknapp
          key={f.id}
          aktiv={valgte.has(f.id)}
          farge={f.farge}
          onClick={() => {
            const ny = new Set(valgte);
            if (ny.has(f.id)) ny.delete(f.id);
            else ny.add(f.id);
            settValgte(ny);
          }}
        >
          {f.kode}
        </Fagknapp>
      ))}

      {settUtenFag && (
        <Fagknapp
          aktiv={!!utenFag}
          farge={null}
          onClick={() => settUtenFag(!utenFag)}
        >
          Uten fag
          {antallUtenFag !== undefined && (
            <span className="ml-1 tabular-nums text-blekk-svak">
              {antallUtenFag}
            </span>
          )}
        </Fagknapp>
      )}

      {valgte.size > 1 && (
        <Bryter
          storrelse="liten"
          verdi={modus}
          settVerdi={(v) => settModus(v as typeof modus)}
          valg={[
            {
              id: "alle",
              navn: "har alle",
              tittel: "Eleven må ha samtlige valgte fag",
            },
            {
              id: "minstEtt",
              navn: "minst ett",
              tittel: "Eleven må ha minst ett av de valgte fagene",
            },
          ]}
        />
      )}
    </div>
  );
}

/**
 * Tekst som kuttes når plassen tar slutt — og som alltid kan leses likevel.
 *
 * `truncate` alene gjør teksten uleselig: «Norrøn litteratur og sagatra…» og
 * så er resten borte for godt. Her følger hele verdien med som `title`, så
 * den ligger ett sekunds peking unna. Poenget med komponenten er at de to
 * tingene ikke kan skilles ad ved et uhell.
 */
export function Kappet({
  verdi,
  tom = "–",
  klasse = "",
}: {
  verdi: string | null | undefined;
  tom?: string;
  klasse?: string;
}) {
  if (verdi == null || verdi === "")
    return <span className={`truncate text-blekk-svak ${klasse}`}>{tom}</span>;
  return (
    <span title={verdi} className={`truncate ${klasse}`}>
      {verdi}
    </span>
  );
}

/**
 * Valg mellom noen få visninger: Enkel · Full, Høst · Vår, Planlegg ·
 * Gjennomfør (ARBEIDSLISTE 38.5, lerretet UnslopRetning). Understrekede
 * faner, ikke en segmentvelger med tommel. Det valgte står i 600 med en
 * strek under i aksenten; streken glir til det nye valget.
 *
 * **Ingen layout shift:** hver fane har bredden til den fete utgaven
 * reservert (en usynlig kopi i 600 i samme rute), så ordene ved siden av
 * ikke flytter seg når valget bytter.
 *
 * Én komponent overalt; fantes før åtte steder håndskrevet.
 */
export function Bryter({
  valg,
  verdi,
  settVerdi,
  storrelse = "vanlig",
  fyll = false,
  usikker = false,
}: {
  /** `antall` står svakt etter navnet: «Rød sist 6» (41.2) */
  valg: { id: string; navn: ReactNode; tittel?: string; antall?: number }[];
  /** valget er gjettet og ikke bekreftet: streken er stiplet */
  usikker?: boolean;
  verdi: string;
  settVerdi: (id: string) => void;
  storrelse?: "vanlig" | "liten";
  /** full bredde, med like brede valg */
  fyll?: boolean;
}) {
  const tekst = storrelse === "liten" ? "text-liten" : "text-brod";
  const beholder = useRef<HTMLSpanElement>(null);
  const knapper = useRef(new Map<string, HTMLButtonElement>());
  const [mal, setMal] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setMal(knapper.current.get(verdi) ?? null);
  }, [verdi, valg.length]);

  return (
    <span
      ref={beholder}
      role="tablist"
      className={`${fyll ? "flex w-full" : "inline-flex"} relative items-center ${
        storrelse === "liten" ? "gap-4" : "gap-5"
      }`}
    >
      <Glideflate
        beholder={beholder}
        mal={mal}
        akse="x"
        klasse={
          usikker
            ? "border-b-2 border-dashed border-aksent/60"
            : "shadow-[inset_0_-2px_0_var(--color-aksent)]"
        }
      />
      {valg.map((v) => {
        const pa = verdi === v.id;
        return (
          <button
            key={v.id}
            ref={(el) => {
              if (el) knapper.current.set(v.id, el);
              else knapper.current.delete(v.id);
            }}
            role="tab"
            onClick={() => settVerdi(v.id)}
            aria-pressed={pa}
            aria-selected={pa}
            title={v.tittel}
            className={`${fyll ? "flex-1 justify-items-center" : ""} relative z-[1] inline-grid py-1.5 ${tekst} whitespace-nowrap transition-colors ${
              pa
                ? "font-semibold text-blekk"
                : "text-blekk-dempet hover:text-blekk"
            }`}
          >
            <span className="[grid-area:1/1]">
              {v.navn}
              {v.antall !== undefined && (
                <span className="ml-1.5 font-normal tabular-nums text-blekk-svak">
                  {v.antall}
                </span>
              )}
            </span>
            {/* Bredden til den fete utgaven, så ingenting hopper. */}
            <span
              aria-hidden
              className="invisible h-0 overflow-hidden font-semibold [grid-area:1/1]"
            >
              {v.navn}
              {v.antall !== undefined && (
                <span className="ml-1.5 font-normal">{v.antall}</span>
              )}
            </span>
          </button>
        );
      })}
    </span>
  );
}

/**
 * Status som et farget ord (38.5): «pågår», «utkast», «nådd», «følges opp».
 * Ikke en pille. Fargen sier hva slags status; ordet sier resten.
 */
export function Statusord({
  tone = "dempet",
  sterk = false,
  klasse = "",
  tittel,
  children,
}: {
  tone?: "aksent" | "god" | "varsel" | "feil" | "dempet" | "svak";
  /** 500 i stedet for 400, til det som haster mest (en økt som pågår) */
  sterk?: boolean;
  klasse?: string;
  tittel?: string;
  children: ReactNode;
}) {
  const farge = {
    aksent: "text-aksent",
    god: "text-god",
    varsel: "text-varsel",
    feil: "text-feil",
    dempet: "text-blekk-dempet",
    svak: "text-blekk-svak",
  }[tone];
  return (
    <span
      title={tittel}
      className={`shrink-0 whitespace-nowrap tabular-nums ${farge} ${sterk ? "font-medium" : ""} ${klasse}`}
    >
      {children}
    </span>
  );
}

/**
 * Et filter som understreket tekst (38.5): fag, typer, «Mentorelever».
 * Valgt står i blekk med strek under; ellers dempet. Ingen ramme, ingen
 * flate. `fyllt` gjør det valgte mørkt, til «Alle»-valget der det trengs.
 */
export function Filterlenke({
  pa,
  onKlikk,
  tittel,
  children,
}: {
  pa: boolean;
  onKlikk: () => void;
  tittel?: string;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onKlikk}
      aria-pressed={pa}
      title={tittel}
      className={`inline-grid h-7 items-center whitespace-nowrap text-[calc(13.5px*var(--tekst-skala))] transition-colors ${
        pa
          ? "font-medium text-blekk shadow-[inset_0_-2px_0_var(--color-aksent)]"
          : "text-blekk-dempet hover:text-blekk"
      }`}
    >
      <span className="inline-flex items-center gap-1.5 [grid-area:1/1]">
        {children}
      </span>
      {/* Bredden til den fete utgaven, så rekka ikke hopper. */}
      <span
        aria-hidden
        className="invisible inline-flex h-0 items-center gap-1.5 overflow-hidden font-medium [grid-area:1/1]"
      >
        {children}
      </span>
    </button>
  );
}

/**
 * Kvadratisk ikonknapp — kryss, pluss, pil. Fantes i tre ulike størrelser og
 * former. Treffflaten er 24px selv om symbolet er mindre.
 */
export function Ikonknapp({
  onClick,
  tittel,
  disabled,
  children,
}: {
  onClick?: () => void;
  tittel: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={tittel}
      aria-label={tittel}
      disabled={disabled}
      className="grid h-6 w-6 shrink-0 place-items-center rounded-liten text-blekk-svak transition-colors hover:bg-flate hover:text-blekk disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function Fagknapp({
  aktiv,
  farge,
  onClick,
  children,
}: {
  aktiv: boolean;
  farge: string | null;
  onClick: () => void;
  children: React.ReactNode;
}) {
  // Understreket tekst med fagfirkant (20.2, 38.5).
  return (
    <Filterlenke pa={aktiv} onKlikk={onClick}>
      {farge && <Fagfirkant farge={farge} />}
      {children}
    </Filterlenke>
  );
}

/**
 * Kontekstmeny ved musepekeren, den ene i hele appen (§33, tegningen
 * Hoyreklikk). Tegnet i appen, ikke systemmenyen.
 *
 * - Åpnes ved pekeren og snus ved kanten.
 * - Esc, et klikk utenfor eller rulling lukker. Esc lukker bare menyen,
 *   ikke arket under (`data-esc-forst`).
 * - ↑↓ flytter, ↵ velger, → åpner en undermeny og ← lukker den.
 * - `tittel`: overskrift med navnet når menyen gjelder én ting.
 * - Farlige valg står nederst i rødt, uten «Er du sikker?»: den som kaller,
 *   viser «Angre» i toasten (8 s).
 * - ctrl-klikk på Mac gir samme `contextmenu` som høyreklikk.
 */
export function Kontekstmeny({
  x,
  y,
  tittel,
  onLukk,
  children,
}: {
  x: number;
  y: number;
  tittel?: string;
  onLukk: () => void;
  children: ReactNode;
}) {
  const meny = useRef<HTMLDivElement>(null);
  const [plass, setPlass] = useState({ venstre: x, topp: y });
  const inne = useInngang();

  useLayoutEffect(() => {
    const el = meny.current;
    if (!el) return;
    // offsetWidth, ikke getBoundingClientRect: menyen står krympet i
    // inngangen (10.1), og da ville den målt seg for smal og havnet ute i
    // kanten av vinduet.
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    setPlass({
      venstre: Math.max(8, Math.min(x, window.innerWidth - width - 8)),
      topp: Math.max(8, Math.min(y, window.innerHeight - height - 8)),
    });
  }, [x, y]);

  // Tastaturet: fokus i menyen med en gang, og tilbake dit det var etterpå.
  useEffect(() => {
    const for_ = document.activeElement as HTMLElement | null;
    meny.current?.focus({ preventScroll: true });
    return () => for_?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    const lukk = () => onLukk();
    // Et trykk utenfor lukker — på mousedown, ikke click. Lyttet vi på
    // click, kunne klikket som åpnet menyen nå fram hit og lukke den i samme
    // øyeblikk. I WebKit (appens motor) skjedde nettopp det med Årsplan-
    // knappen: menyen åpnet og lukket seg før den ble tegnet.
    const utenfor = (e: MouseEvent) => {
      if (!meny.current?.contains(e.target as Node)) onLukk();
    };
    const tast = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onLukk();
    };
    window.addEventListener("mousedown", utenfor);
    // capture på rulling: den bobler ikke fra en rullesone lenger inne.
    window.addEventListener("scroll", lukk, true);
    window.addEventListener("keydown", tast, true);
    return () => {
      window.removeEventListener("mousedown", utenfor);
      window.removeEventListener("scroll", lukk, true);
      window.removeEventListener("keydown", tast, true);
    };
  }, [onLukk]);

  // Rett i <body>: inne i et ark med glass (backdrop-filter) eller
  // transform blir «fixed» regnet fra arket og ikke fra vinduet, og ⋯-menyen
  // i elevkortet havnet utenfor arket, usynlig.
  return createPortal(
    <div
      ref={meny}
      role="menu"
      tabIndex={-1}
      aria-label={tittel}
      data-esc-forst
      // Et valg i menyen lukker den, etter at valget selv har gjort sitt.
      // Et valg med undermeny holder den åpen (`data-holder`).
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("[data-holder]")) return;
        onLukk();
      }}
      onKeyDown={(e) => menytaster(e, onLukk)}
      style={{ left: plass.venstre, top: plass.topp }}
      data-inngang="meny"
      data-inne={inne}
      className="glass-meny fixed z-50 min-w-40 rounded-[14px] p-[5px] outline-none"
    >
      {/*
        Hover glir fra valg til valg (10.3), med samme glass, rader og
        markør som nedtrekksmenyen (15.9).
      */}
      <Hovermarkor beholder={meny} klasse="markor-meny" />
      {tittel && (
        <div className="relative z-[1] truncate px-[9px] pb-1 pt-1.5 text-[calc(12.5px*var(--tekst-skala))] font-semibold text-blekk">
          {tittel}
        </div>
      )}
      {children}
    </div>,
    document.body,
  );
}

/**
 * ↑↓ mellom valgene i menyen der fokus står (ikke i en undermeny under),
 * → åpner en undermeny, ← lukker den. ↵ er knappens egen.
 */
function menytaster(e: React.KeyboardEvent, onLukk: () => void) {
  const her = (e.target as HTMLElement).closest<HTMLElement>("[role=menu]");
  if (!her) return;
  const valg = [
    ...her.querySelectorAll<HTMLButtonElement>("[role=menuitem]"),
  ].filter((b) => b.closest("[role=menu]") === her && !b.disabled);
  const i = valg.indexOf(document.activeElement as HTMLButtonElement);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    e.stopPropagation();
    const ny =
      e.key === "ArrowDown"
        ? valg[(i + 1) % valg.length]
        : valg[(i - 1 + valg.length) % valg.length];
    ny?.focus();
  } else if (e.key === "ArrowRight" && i >= 0) {
    const b = valg[i];
    if (b.getAttribute("aria-haspopup")) {
      e.preventDefault();
      e.stopPropagation();
      b.click();
      window.setTimeout(
        () =>
          b.parentElement
            ?.querySelector<HTMLElement>("[role=menu] [role=menuitem]")
            ?.focus(),
        0,
      );
    }
  } else if (e.key === "ArrowLeft") {
    const ytre = her.parentElement?.closest<HTMLElement>("[role=menu]");
    if (ytre) {
      e.preventDefault();
      e.stopPropagation();
      const eier =
        her.parentElement?.querySelector<HTMLElement>("[aria-haspopup]");
      eier?.click();
      eier?.focus();
    }
  } else if (e.key === "Tab") {
    e.preventDefault();
    onLukk();
  }
}

export function Menyvalg({
  onKlikk,
  farlig,
  tast,
  hint,
  farge,
  undermeny,
  children,
}: {
  onKlikk?: () => void;
  /** rødt, for det som ikke kan angres med ett klikk; står nederst */
  farlig?: boolean;
  /** hurtigtasten til høyre: «⌘D», «1» */
  tast?: string;
  /** liten forklaring under: «datoen står, innholdet skyves» */
  hint?: string;
  /** en prikk eller fargeprøve foran navnet */
  farge?: string;
  /** valgene i undermenyen; åpnes med → eller et klikk */
  undermeny?: ReactNode;
  children: ReactNode;
}) {
  const [apen, setApen] = useState(false);
  const knapp = (
    <button
      role="menuitem"
      aria-haspopup={undermeny ? "menu" : undefined}
      aria-expanded={undermeny ? apen : undefined}
      data-holder={undermeny ? "" : undefined}
      onClick={() => (undermeny ? setApen((a) => !a) : onKlikk?.())}
      onMouseEnter={() => undermeny && setApen(true)}
      className={`menyrad ${farlig ? "text-feil" : ""} ${apen ? "bg-flate" : ""}`}
    >
      {farge !== undefined && (
        <span
          aria-hidden
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{
            background: farge || "transparent",
            boxShadow: farge
              ? undefined
              : "inset 0 0 0 1px var(--color-linje-sterk)",
          }}
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="block">{children}</span>
        {hint && (
          <span className="block text-[calc(12px*var(--tekst-skala))] text-blekk-svak">
            {hint}
          </span>
        )}
      </span>
      {tast && <span className="menyrad-hint">{tast}</span>}
      {undermeny && (
        <span aria-hidden className="menyrad-hint">
          ›
        </span>
      )}
    </button>
  );
  if (!undermeny) return knapp;
  return (
    <div className="relative" onMouseLeave={() => setApen(false)}>
      {knapp}
      {apen && (
        <div
          role="menu"
          className="glass-meny absolute left-full top-[-5px] z-[51] ml-1 min-w-40 rounded-[14px] p-[5px]"
        >
          {undermeny}
        </div>
      )}
    </div>
  );
}

/** En linje i ⋯-menyen: navnet, en forklaring under og tasten til høyre. */
export function Menylinje({
  tast,
  under,
  children,
}: {
  tast?: string;
  under?: string;
  children: ReactNode;
}) {
  return (
    <span className="flex w-64 items-center gap-2.5 whitespace-normal">
      <span className="min-w-0 flex-1">
        <span className="block">{children}</span>
        {under && (
          <span className="block text-etikett text-blekk-dempet">{under}</span>
        )}
      </span>
      {tast && <span className="text-etikett text-blekk-svak">{tast}</span>}
    </span>
  );
}

export function Menyskille() {
  return <div className="mx-2 my-1 h-px bg-linje-medium" />;
}

/**
 * Stien øverst på en side (39.1): «Vurderinger og samtaler / HIS3». Delene
 * med `onKlikk` er lenker tilbake; den siste er der du står.
 */
export function Sti({
  deler,
}: {
  deler: { tekst: string; onKlikk?: () => void }[];
}) {
  return (
    <nav className="flex items-center gap-1.5 text-liten text-blekk-svak">
      {deler.map((d, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden>/</span>}
          {d.onKlikk ? (
            <button
              onClick={d.onKlikk}
              className="text-blekk-dempet hover:text-blekk"
            >
              {d.tekst}
            </button>
          ) : (
            <span>{d.tekst}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

/**
 * − verdi + (39.6): én ramme med to knapper og verdien imellom, ikke en
 * pille i en pille. Verdien har fast bredde, så den ikke hopper.
 */
export function Steg({
  verdi,
  onMinus,
  onPluss,
  minus = true,
  pluss = true,
  bredde = 72,
}: {
  verdi: ReactNode;
  onMinus: () => void;
  onPluss: () => void;
  /** om knappene kan trykkes */
  minus?: boolean;
  pluss?: boolean;
  /** bredden på verdien, px */
  bredde?: number;
}) {
  const knapp =
    "grid h-8 w-[30px] place-items-center text-blekk-dempet enabled:hover:bg-flate enabled:hover:text-blekk disabled:opacity-35";
  return (
    <span className="inline-flex h-8 w-max items-center rounded-vanlig shadow-[inset_0_0_0_1px_var(--color-linje)]">
      <button
        onClick={onMinus}
        disabled={!minus}
        aria-label="Mindre"
        className={`${knapp} rounded-l-vanlig`}
      >
        −
      </button>
      <span className="text-center tabular-nums" style={{ minWidth: bredde }}>
        {verdi}
      </span>
      <button
        onClick={onPluss}
        disabled={!pluss}
        aria-label="Mer"
        className={`${knapp} rounded-r-vanlig`}
      >
        +
      </button>
    </span>
  );
}

/** Ett valg i ⋯-menyen, eller en skillelinje. */
export type Merval =
  | {
      tekst: string;
      onKlikk: () => void;
      /** liten forklaring under */
      hint?: string;
      tast?: string;
      /** slett og annet som ikke kan angres med ett klikk; står nederst */
      farlig?: boolean;
    }
  | "skille";

/** Valgene, så ⋯-menyen og høyreklikk viser det samme (41.9). */
export function Mervalgene({ valg }: { valg: Merval[] }) {
  return (
    <>
      {valg.map((v, i) =>
        v === "skille" ? (
          <Menyskille key={`s${i}`} />
        ) : (
          <Menyvalg
            key={v.tekst}
            farlig={v.farlig}
            tast={v.tast}
            hint={v.hint}
            onKlikk={v.onKlikk}
          >
            {v.tekst}
          </Menyvalg>
        ),
      )}
    </>
  );
}

/**
 * «⋯» ytterst i en topp (41.9): det som sjelden brukes, og alle Slett-
 * handlinger, ligger her og på høyreklikk, aldri som løs grå tekst nederst.
 */
export function Mermeny({
  valg,
  tittel = "Mer",
}: {
  valg: Merval[];
  /** for skjermlesere og som hjelpetekst: «Mer: Slett vurderingen» */
  tittel?: string;
}) {
  const [meny, setMeny] = useState<{ x: number; y: number } | null>(null);
  if (valg.length === 0) return null;
  return (
    <>
      <button
        aria-label={tittel}
        title={tittel}
        aria-expanded={!!meny}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setMeny(meny ? null : { x: r.right - 280, y: r.bottom + 6 });
        }}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-vanlig text-blekk-dempet hover:bg-flate ${
          meny ? "bg-flate" : ""
        }`}
      >
        ⋯
      </button>
      {meny && (
        <Kontekstmeny x={meny.x} y={meny.y} onLukk={() => setMeny(null)}>
          <Mervalgene valg={valg} />
        </Kontekstmeny>
      )}
    </>
  );
}
