/**
 * Hva feilen betyr når databasen ikke kan åpnes (ARBEIDSLISTE §0). Teksten
 * fra sqlx er skrevet for utviklere; her blir den til noe læreren kan
 * handle på. Den opprinnelige teksten vises fortsatt under «Detaljer».
 */
export type Databasefeil = {
  /** basen er laget med en nyere versjon av Økta */
  nyere: boolean;
  tittel: string;
  forklaring: string;
};

export function forklarDatabasefeil(feil: string): Databasefeil {
  // sqlx: «migration 41 was previously applied but is missing in the
  // resolved migrations». Basen har en migrasjon denne appen ikke kjenner.
  if (/previously applied but is missing/i.test(feil))
    return {
      nyere: true,
      tittel:
        "Denne databasen er laget med en nyere versjon av Økta. Oppdater appen.",
      forklaring:
        "Basen er ikke rørt. Når appen er oppdatert, åpnes den som før. Sikkerhetskopiene er trolig laget av den samme nyere versjonen. Trenger du å jobbe nå, kan du starte med en tom base; den gamle legges i backup-mappa og kan hentes tilbake når appen er oppdatert.",
    };
  return {
    nyere: false,
    tittel: "Økta fikk ikke åpnet databasen.",
    forklaring:
      "Prøv igjen først. Hjelper ikke det, kan du åpne en sikkerhetskopi, velge en annen database eller starte med en tom base. Basen som ikke ville åpnes, legges i backup-mappa før noe byttes.",
  };
}
