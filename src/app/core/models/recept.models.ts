//Oblici podataka koje server vraca za recepte (isti kao DTO klase na serveru)
import { MernaJedinica, VrstaNamirnice } from './namirnica.models';
import { LokacijaOdgovor } from './profil.models';

//Osnovne informacije o receptu za prikaz na kartici recepta
export interface ReceptKarticaOdgovor {
  id: number;
  naziv: string;
  autor: string;
  tipJela: string;
  tipoviObroka: string[];
  tipoviIshrane: string[];
  alergeni: string[];
  brojPorcija: number;
  ukupnoVremePripremeMin: number;
  glavnaFotografija: string;
  prosecnaOcena: number;
  brojOcena: number;
}

export type TipPripreme =
  | 'KUVANJE'
  | 'PECENJE'
  | 'PRZENJE'
  | 'DINSTANJE'
  | 'GRILOVANJE'
  | 'POHOVANJE'
  | 'KUVANJE_NA_PARI'
  | 'BEZ_TERMICKE_OBRADE'
  | 'OSTALO';

//Kako se tip pripreme prikazuje korisniku
export const NAZIVI_TIPOVA_PRIPREME: Record<TipPripreme, string> = {
  KUVANJE: 'Kuvanje',
  PECENJE: 'Pečenje',
  PRZENJE: 'Prženje',
  DINSTANJE: 'Dinstanje',
  GRILOVANJE: 'Grilovanje',
  POHOVANJE: 'Pohovanje',
  KUVANJE_NA_PARI: 'Kuvanje na pari',
  BEZ_TERMICKE_OBRADE: 'Bez termičke obrade',
  OSTALO: 'Ostalo',
};

//Sastojak recepta; kolicina i jedinica su prazne kod namirnica "po ukusu"
export interface SastojakOdgovor {
  namirnicaId: number;
  naziv: string;
  kolicina: number | null;
  mernaJedinica: MernaJedinica | null;
  vrsta: VrstaNamirnice;
  bojaTeksta: string | null;
  alergeni: string[];
}

//Korak pripreme; trajanje je prazno kod pripreme bez termicke obrade
export interface KorakOdgovor {
  redniBroj: number;
  naslov: string | null;
  opis: string;
  tipPripreme: TipPripreme;
  trajanjeMin: number | null;
  fotografije: string[];
}

//Svi podaci recepta za stranicu recepta
export interface ReceptDetaljiOdgovor {
  id: number;
  naziv: string;
  autor: string;
  datumObjave: string;
  tipJela: string;
  tipoviObroka: string[];
  tipoviIshrane: string[];
  alergeni: string[];
  brojPorcija: number;
  ukupnoVremePripremeMin: number;
  glavnaFotografija: string;
  dodatneFotografije: string[];
  videoUrl: string | null;
  prica: string | null;
  poreklo: LokacijaOdgovor | null;
  regionAutora: LokacijaOdgovor;
  prosecnaOcena: number;
  brojOcena: number;
  sastojci: SastojakOdgovor[];
  koraci: KorakOdgovor[];
}
