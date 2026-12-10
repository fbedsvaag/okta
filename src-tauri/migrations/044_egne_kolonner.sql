-- 044_egne_kolonner.sql — kolonner du fører inn selv i Karakterer
-- (ARBEIDSLISTE 43.1–43.2). En slik kolonne er en vanlig vurdering. Bare nye
-- felt; ingenting som finnes fra før, endres.

-- 1 = kolonnen er ført inn for hånd i Karakterer («ført inn» i hodet).
ALTER TABLE vurdering ADD COLUMN fort_inn INTEGER NOT NULL DEFAULT 0;

-- Hva som føres inn: karakter | karakter_kommentar | tekst | avkrysning.
-- NULL for vurderinger som ikke er ført inn for hånd. Teksten står i
-- vurderingsresultat.kommentar, avkrysningen som leveranse = 'levert'.
-- «Teller i karaktergrunnlaget» er vekta (vurdering.vekt, 0 = teller ikke).
ALTER TABLE vurdering ADD COLUMN innforing TEXT;

-- 1 = vises i kalenderen og i Året som en hendelse bare læreren ser.
-- Går aldri ut i kalenderstrømmen eller CalDAV.
ALTER TABLE vurdering ADD COLUMN vis_i_kalender INTEGER NOT NULL DEFAULT 0;
