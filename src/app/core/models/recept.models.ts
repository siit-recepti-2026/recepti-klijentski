//Oblici podataka koje server vraca za recepte (isti kao DTO klase na serveru)
import { MernaJedinica, NamirnicaOdgovor, VrstaNamirnice } from './namirnica.models';
import { LokacijaZahtev } from './auth.models';
import { LokacijaOdgovor, SlikaOdgovor } from './profil.models';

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
  //null kad je administrator uklonio glavnu fotografiju (S2-14)
  glavnaFotografija: string | null;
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
  fotografije: SlikaOdgovor[];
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
  glavnaFotografija: SlikaOdgovor;
  dodatneFotografije: SlikaOdgovor[];
  videoUrl: string | null;
  prica: string | null;
  poreklo: LokacijaOdgovor | null;
  regionAutora: LokacijaOdgovor;
  prosecnaOcena: number;
  brojOcena: number;
  sastojci: SastojakOdgovor[];
  koraci: KorakOdgovor[];
}

//Jedna vrednost iz liste tipova (tip jela, obroka ili ishrane)
export interface TipOdgovor {
  id: number;
  naziv: string;
}

//Aktivni tipovi za izbor u formi recepta
export interface TipoviReceptaOdgovor {
  tipoviJela: TipOdgovor[];
  tipoviObroka: TipOdgovor[];
  tipoviIshrane: TipOdgovor[];
}

//Podaci recepta za popunjavanje forme za izmenu (S1-16)
export interface ReceptZaIzmenuOdgovor {
  id: number;
  naziv: string;
  tipJela: TipOdgovor;
  tipoviObroka: TipOdgovor[];
  tipoviIshrane: TipOdgovor[];
  brojPorcija: number;
  ukupnoVremePripremeMin: number;
  //null kad je administrator uklonio glavnu fotografiju, pa autor mora da izabere novu
  glavnaFotografija: SlikaOdgovor | null;
  dodatneFotografije: SlikaOdgovor[];
  videoUrl: string | null;
  prica: string | null;
  poreklo: (LokacijaOdgovor & { geografskaSirina: number; geografskaDuzina: number }) | null;
  sastojci: {
    namirnica: NamirnicaOdgovor;
    kolicina: number | null;
    mernaJedinica: MernaJedinica | null;
  }[];
  koraci: KorakOdgovor[];
}

//Sastojak novog recepta; kolicina i jedinica mogu izostati (npr. so po ukusu)
export interface SastojakZahtev {
  namirnicaId: number;
  kolicina: number | null;
  mernaJedinica: MernaJedinica | null;
}

//Korak pripreme; redosled u listi je redosled koraka
export interface KorakZahtev {
  naslov: string | null;
  opis: string;
  tipPripreme: TipPripreme;
  trajanjeMin: number | null;
  fotografijeIds: number[];
}

//Novi recept ili izmena postojeceg. Autor i alergeni se ne salju: server ih odredjuje sam.
//Fotografije se prvo otpremaju preko POST /api/slike, a ovde idu njihovi id-jevi.
export interface KreiranjeReceptaZahtev {
  naziv: string;
  tipJelaId: number;
  tipoviObrokaIds: number[];
  tipoviIshraneIds: number[];
  brojPorcija: number;
  ukupnoVremePripremeMin: number;
  glavnaFotografijaId: number;
  dodatneFotografijeIds: number[];
  videoUrl: string | null;
  prica: string | null;
  poreklo: LokacijaZahtev | null;
  sastojci: SastojakZahtev[];
  koraci: KorakZahtev[];
}
