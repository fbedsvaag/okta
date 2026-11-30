import type { ReactNode } from "react";
import { oppsummering, type Utlagtdag } from "../../data/tidsplan";
import { Knapp } from "../../ui/felles";
import { oktdato, type LagrePlan } from "../tidsplan/Generator";
import type { Muntligdata } from "./MuntligArk";
import { Planlegg, useMuntligOppsett } from "./Planlegg";

/**
 * Planlegg-fanen (39.3): tidsplanen er hoveddelen til venstre, med
 * innstillingene i en smal kolonne til høyre.
 *
 * Får ikke alle plass i en økt (39.5), står det i selve tidsplanen: en rød
 * strek der økta slutter, med hvor mange som ikke får plass og to veier
 * videre, neste økt i faget eller én til per gruppe. Tidene etter streken
 * er røde.
 */
export function PlanleggSide({
  data,
  utlagt,
  lagrePlan,
  last,
  tidsplan,
  onLukk,
  onEndret,
}: {
  data: Muntligdata;
  utlagt: Utlagtdag[];
  lagrePlan: LagrePlan;
  last: () => Promise<void>;
  /** tidsplanen, med streken som skal stå der økta slutter */
  tidsplan: (grense: (d: Utlagtdag) => ReactNode) => ReactNode;
  onLukk: () => void;
  onEndret: () => void;
}) {
  const h = useMuntligOppsett(data, lagrePlan, last);
  const grupper = h.storrelse > 1;

  const grense = (d: Utlagtdag) => (
    <div className="flex max-w-[720px] flex-wrap items-center gap-3 border-t-[1.5px] border-feil py-2.5 pl-[116px] text-[calc(14px*var(--tekst-skala))]">
      <b className="font-medium text-feil">
        {d.forMange}{" "}
        {grupper
          ? d.forMange === 1
            ? "gruppe får"
            : "grupper får"
          : d.forMange === 1
            ? "elev får"
            : "elever får"}{" "}
        ikke plass i økta, som slutter {d.dag.til}.
      </b>
      {h.nesteOkt && (
        <Knapp onClick={() => void h.iOkt(h.nesteOkt!.id)}>
          Legg til {oktdato(h.nesteOkt.dato)}
        </Knapp>
      )}
      {grupper && h.storrelse < 6 && (
        <Knapp
          variant="stille"
          onClick={() => void h.settGruppe(h.storrelse + 1)}
        >
          {h.storrelse + 1} per gruppe
        </Knapp>
      )}
    </div>
  );

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-h-0 overflow-auto px-8 pb-10 pt-5">
        <div className="mb-3 flex max-w-[720px] items-baseline gap-3">
          <h2 className="text-[13px] font-semibold">Tidsplan</h2>
          {data.dager.length > 0 && (
            <span className="text-[13px] tabular-nums text-blekk-dempet">
              {oppsummering(utlagt)}
            </span>
          )}
        </div>
        {tidsplan(grense)}
      </div>
      <div className="min-h-0 overflow-auto border-l border-linje-svak px-7 pb-10 pt-5">
        <Planlegg data={data} h={h} onLukk={onLukk} onEndret={onEndret} />
      </div>
    </div>
  );
}
