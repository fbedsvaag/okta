-- 042_maal_status.sql — mål fra forrige samtale: Nådd / Pågår / Ikke nådd
-- (ARBEIDSLISTE 41.6).
--
-- `nadd` er fortsatt datoen målet ble nådd. `status` sier hvordan det gikk
-- når det ikke er nådd: 'pagar' eller 'ikke'. NULL = ikke vurdert ennå.
-- Et mål som ikke er nådd, står i Følg opp som før.
ALTER TABLE samtalemal ADD COLUMN status TEXT;
