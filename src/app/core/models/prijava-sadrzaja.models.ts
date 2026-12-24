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
  fotografijaId: number | null;
  komentar: string | null;
  komentarId: number | null;
  razlog: string;
  datumPodnosenja: string;
  status: StatusPrijave;
  razlogOdbijanja: string | null;
}

//Parametri adrese recepta koji vode do prijavljenog sadrzaja (S2-13):
//komentar (i fotografija uz komentar) se istice preko ?komentar=, ostale fotografije preko ?fotografija=
export function parametriMesta(sadrzaj: {
  komentarId: number | null;
  fotografijaId: number | null;
}): Record<string, number> {
  if (sadrzaj.komentarId) {
    return { komentar: sadrzaj.komentarId };
  }
  return sadrzaj.fotografijaId ? { fotografija: sadrzaj.fotografijaId } : {};
}
