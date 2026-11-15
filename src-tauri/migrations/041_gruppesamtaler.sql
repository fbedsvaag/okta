-- 041_gruppesamtaler.sql — gruppesamtaler i muntlig vurdering
-- (ARBEIDSLISTE 34.2).
--
-- Hvor mange elever som er inne samtidig når tidsplanen lages: 1 = enkeltvis.
-- Selve gruppene trenger ingen tabell (SPEC §3.6): en gruppesamtale er flere
-- samtalerader på samme klokkeslett samme dag. Tallet her er bare størrelsen
-- generatoren deler i; gruppene kan justeres for hånd etterpå.
ALTER TABLE vurdering ADD COLUMN gruppe_storrelse INTEGER NOT NULL DEFAULT 1;
