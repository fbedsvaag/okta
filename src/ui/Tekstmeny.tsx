import { useEffect, useRef, useState } from "react";
import { Kontekstmeny, Menyskille, Menyvalg } from "./felles";
import { visToast } from "./Toast";
import { tast } from "./taster";
import { NOTATFORMER, notatEditor } from "./Notat";

/**
 * Høyreklikk der ingen skjerm har sin egen meny (§33.2).
 *
 * - I et tekstfelt eller i notat-editoren: appens meny med Klipp ut,
 *   Kopier, Lim inn og Lim inn som ren tekst, ikke systemmenyen.
 * - I notat-editoren også «Gjør til ›» (overskrift, lister, sjekkliste),
 *   og der avkryssingsbokser blir gjøremål (øktlogg, elevnotat): «Gjør til
 *   gjøremål på I dag» (33.9).
 * - Ellers, i den ferdige appen: ingen meny. Nettleserens «Inspiser» og
 *   «Last inn på nytt» hører ikke hjemme i Økta. Under utvikling står den.
 *
 * En skjerm som har sin egen meny, kaller `preventDefault()`, og da lar
 * denne den være. Monteres én gang, i App.
 */
export function Tekstmeny() {
  const [meny, setMeny] = useState<{ x: number; y: number } | null>(null);
  // Feltet og markeringen, så de kan settes tilbake etter at menyen har
  // tatt fokus.
  const felt = useRef<{
    el: HTMLElement;
    start?: number | null;
    slutt?: number | null;
    range?: Range;
  } | null>(null);

  useEffect(() => {
    const hk = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const el = (e.target as HTMLElement).closest?.<HTMLElement>(
        "input, textarea, [contenteditable=true], [contenteditable='']",
      );
      if (el) {
        e.preventDefault();
        const s = window.getSelection();
        felt.current = {
          el,
          start:
            "selectionStart" in el
              ? (el as HTMLInputElement).selectionStart
              : null,
          slutt:
            "selectionEnd" in el ? (el as HTMLInputElement).selectionEnd : null,
          range: s && s.rangeCount ? s.getRangeAt(0).cloneRange() : undefined,
        };
        setMeny({ x: e.clientX, y: e.clientY });
      } else if (import.meta.env.PROD) e.preventDefault();
    };
    window.addEventListener("contextmenu", hk);
    return () => window.removeEventListener("contextmenu", hk);
  }, []);

  if (!meny) return null;

  /** Fokus og markering tilbake i feltet, så kommandoen virker der. */
  function tilbake() {
    const f = felt.current;
    if (!f) return null;
    f.el.focus({ preventScroll: true });
    if (f.start != null && "setSelectionRange" in f.el)
      (f.el as HTMLInputElement).setSelectionRange(f.start, f.slutt ?? f.start);
    else if (f.range) {
      const s = window.getSelection();
      s?.removeAllRanges();
      s?.addRange(f.range);
    }
    return f.el;
  }

  async function limInn(renTekst: boolean) {
    const el = tilbake();
    if (!el) return;
    try {
      if (!renTekst && "read" in navigator.clipboard) {
        const deler = await navigator.clipboard.read();
        const html = deler.find((d) => d.types.includes("text/html"));
        if (html && el.isContentEditable) {
          const data = new DataTransfer();
          data.setData(
            "text/html",
            await (await html.getType("text/html")).text(),
          );
          const tekst = deler.find((d) => d.types.includes("text/plain"));
          if (tekst)
            data.setData(
              "text/plain",
              await (await tekst.getType("text/plain")).text(),
            );
          const lim = new ClipboardEvent("paste", {
            clipboardData: data,
            bubbles: true,
            cancelable: true,
          });
          // Editoren tar limingen selv, med formatering.
          if (!el.dispatchEvent(lim)) return;
        }
      }
      const tekst = await navigator.clipboard.readText();
      document.execCommand("insertText", false, tekst);
    } catch {
      visToast(`Lim inn med ${tast("⌘V")}`);
    }
  }

  const harMarkering = (() => {
    const f = felt.current;
    if (!f) return false;
    if (f.start != null) return f.start !== f.slutt;
    return !!f.range && !f.range.collapsed;
  })();

  // Notat-editoren under pekeren, om det er den. Kommandoene går via
  // editoren, som husker markeringen selv om menyen har tatt fokus.
  const notat = felt.current ? notatEditor(felt.current.el) : undefined;

  return (
    <Kontekstmeny x={meny.x} y={meny.y} onLukk={() => setMeny(null)}>
      {harMarkering && (
        <>
          <Menyvalg
            tast={tast("⌘X")}
            onKlikk={() => {
              tilbake();
              document.execCommand("cut");
            }}
          >
            Klipp ut
          </Menyvalg>
          <Menyvalg
            tast={tast("⌘C")}
            onKlikk={() => {
              tilbake();
              document.execCommand("copy");
            }}
          >
            Kopier
          </Menyvalg>
        </>
      )}
      <Menyvalg tast={tast("⌘V")} onKlikk={() => void limInn(false)}>
        Lim inn
      </Menyvalg>
      <Menyvalg tast={tast("⌘⇧V")} onKlikk={() => void limInn(true)}>
        Lim inn som ren tekst
      </Menyvalg>
      {notat && (
        <>
          <Menyskille />
          <Menyvalg
            undermeny={NOTATFORMER.map((v) => (
              <Menyvalg
                key={v.id}
                tast={v.hint || undefined}
                onKlikk={() => v.gjor(notat.editor)}
              >
                {v.navn}
              </Menyvalg>
            ))}
          >
            Gjør til
          </Menyvalg>
          {notat.gjoremal && (
            <Menyvalg
              hint="krysses av på I dag"
              onKlikk={() => {
                if (!notat.editor.isActive("taskList"))
                  notat.editor.chain().focus().toggleTaskList().run();
              }}
            >
              Gjør til gjøremål på I dag
            </Menyvalg>
          )}
        </>
      )}
      <Menyskille />
      <Menyvalg
        tast={tast("⌘A")}
        onKlikk={() => {
          const el = tilbake();
          if (el && "select" in el) (el as HTMLInputElement).select();
          else document.execCommand("selectAll");
        }}
      >
        Merk alt
      </Menyvalg>
    </Kontekstmeny>
  );
}
