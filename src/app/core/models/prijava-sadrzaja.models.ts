//Oblici podataka za prijavu neprikladnog sadrzaja (isti kao DTO klase na serveru).
//Ne mesati sa prijavom na sistem, koja je u auth.models.ts.

export type VrstaSadrzaja = 'RECEPT' | 'FOTOGRAFIJA' | 'KOMENTAR';

export type StatusPrijave = 'NOVA' | 'PRIHVACENA' | 'ODBIJENA' | 'POVUCENA';

//Kako se status prijave prikazuje korisniku
export const NAZIVI_STATUSA: Record<StatusPrijave, string> = {
  NOVA: 'Nova',
  PRIHVACENA: 'Prihvaćena',
  ODBIJENA: 'Odbijena',
  POVUCENA: 'Povučena',
};

//Prijavljuje se tacno jedan sadrzaj: recept ili fotografija
export interface PrijavaSadrzajaZahtev {
  receptId?: number;
  fotografijaId?: number;
  komentarId?: number;
  razlog: string;
}

//Jedna prijava korisnika, kako je server vraca
export interface PrijavaSadrzajaOdgovor {
  id: number;
  vrsta: VrstaSadrzaja;
  receptId: number | null;
  nazivRecepta: string | null;
  fotografija: string | null;
  komentar: string | null;
  komentarId: number | null;
  razlog: string;
  datumPodnosenja: string;
  status: StatusPrijave;
  razlogOdbijanja: string | null;
}
