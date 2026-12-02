-- 043_grupper_i_fag.sql — flere klasser og grupper i samme fag (SPEC §3.2.1)
--
-- Hver klasse eller gruppe er sin egen rad i skolear_fag. `gruppe` er
-- navnet («1STA», «Gruppe 2»); '' = faget har bare én, slik alle fag som
-- fantes før har. `klasse_id` er satt når faget er i en klasse.
-- `felles_plan_id` peker på gruppa hvis årsplan denne følger.
--
-- Den unike nøkkelen (skolear_id, fag_id) står i tabelldefinisjonen, så
-- tabellen bygges på nytt med (skolear_id, fag_id, gruppe). Radene kopieres
-- over med samme id-er. Fremmednøklene sjekkes først når migrasjonen er
-- ferdig, så tabellene som peker hit, står urørt.
PRAGMA defer_foreign_keys = ON;

CREATE TABLE skolear_fag_kopi AS SELECT * FROM skolear_fag;

DROP TABLE skolear_fag;

CREATE TABLE skolear_fag (
  id                    TEXT PRIMARY KEY,
  skolear_id            TEXT NOT NULL REFERENCES skolear(id),
  fag_id                TEXT NOT NULL REFERENCES fag(id),
  skaringsskala_id      TEXT REFERENCES skala(id),
  standard_varighet_min INTEGER,
  arstimetall           INTEGER,
  opprettet             TEXT NOT NULL,
  endret                TEXT NOT NULL,
  slettet               TEXT,
  rom                   TEXT,
  laerer                TEXT,
  kompetansemal         TEXT,
  arknotat              TEXT,
  pause_etter_min       INTEGER,
  pause_min             INTEGER,
  tellende_min          INTEGER,
  ukedager              TEXT,
  vurderingsskala_id    TEXT REFERENCES skala(id),
  arkivert              TEXT,
  gruppe                TEXT NOT NULL DEFAULT '',
  klasse_id             TEXT REFERENCES klasse(id),
  felles_plan_id        TEXT REFERENCES skolear_fag(id),
  UNIQUE(skolear_id, fag_id, gruppe)
);

INSERT INTO skolear_fag (
  id, skolear_id, fag_id, skaringsskala_id, standard_varighet_min,
  arstimetall, opprettet, endret, slettet, rom, laerer, kompetansemal,
  arknotat, pause_etter_min, pause_min, tellende_min, ukedager,
  vurderingsskala_id, arkivert
)
SELECT
  id, skolear_id, fag_id, skaringsskala_id, standard_varighet_min,
  arstimetall, opprettet, endret, slettet, rom, laerer, kompetansemal,
  arknotat, pause_etter_min, pause_min, tellende_min, ukedager,
  vurderingsskala_id, arkivert
FROM skolear_fag_kopi;

DROP TABLE skolear_fag_kopi;

CREATE INDEX idx_sfag_skolear ON skolear_fag(skolear_id) WHERE slettet IS NULL;

-- Navnet som vises (SPEC §3.2.1): fagets navn (aliaset eller koden), og
-- etter det klassen eller gruppa. Et fag i en klasse viser alltid klassen
-- («ENG 1STA»); en gruppe vises bare når faget har mer enn én («MFL2
-- Gruppe 1»). `kortkode` er for trange steder: «MFL2 G1».
CREATE VIEW fagvisning AS
SELECT sf.id,
       COALESCE(NULLIF(f.alias, ''), f.kode) AS grunnkode,
       CASE WHEN sf.gruppe <> '' AND (
              sf.klasse_id IS NOT NULL OR EXISTS (
                SELECT 1 FROM skolear_fag s2
                 WHERE s2.fag_id = sf.fag_id AND s2.skolear_id = sf.skolear_id
                   AND s2.id <> sf.id AND s2.slettet IS NULL))
            THEN 1 ELSE 0 END AS visGruppe,
       COALESCE(NULLIF(f.alias, ''), f.kode) ||
       CASE WHEN sf.gruppe <> '' AND (
              sf.klasse_id IS NOT NULL OR EXISTS (
                SELECT 1 FROM skolear_fag s2
                 WHERE s2.fag_id = sf.fag_id AND s2.skolear_id = sf.skolear_id
                   AND s2.id <> sf.id AND s2.slettet IS NULL))
            THEN ' ' || sf.gruppe ELSE '' END AS kode,
       COALESCE(NULLIF(f.alias, ''), f.kode) ||
       CASE WHEN sf.gruppe <> '' AND (
              sf.klasse_id IS NOT NULL OR EXISTS (
                SELECT 1 FROM skolear_fag s2
                 WHERE s2.fag_id = sf.fag_id AND s2.skolear_id = sf.skolear_id
                   AND s2.id <> sf.id AND s2.slettet IS NULL))
            THEN ' ' || REPLACE(sf.gruppe, 'Gruppe ', 'G') ELSE '' END
         AS kortkode
  FROM skolear_fag sf
  JOIN fag f ON f.id = sf.fag_id;
