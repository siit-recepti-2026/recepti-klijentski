//Oblici podataka za komentare na recept (isti kao DTO klase na serveru)
import { SlikaOdgovor } from './profil.models';

export type RedosledKomentara = 'najnoviji' | 'najstariji';

//Komentar sa svojim odgovorima; odgovori su ugnezdeni na isti nacin
export interface KomentarOdgovor {
  id: number;
  tekst: string;
  fotografije: SlikaOdgovor[];
  autor: string;
  autorSlika: string | null;
  datumObjave: string;
  datumIzmene: string | null;
  roditeljId: number | null;
  odgovori: KomentarOdgovor[];
}

//Novi komentar; roditeljId je popunjen kad je ovo odgovor na drugi komentar
export interface KomentarZahtev {
  tekst: string;
  roditeljId?: number;
  fotografijeIds?: number[];
}

export interface IzmenaKomentaraZahtev {
  tekst: string;
}
