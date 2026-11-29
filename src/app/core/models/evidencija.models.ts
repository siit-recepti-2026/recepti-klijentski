import { MernaJedinica, NamirnicaOdgovor } from './namirnica.models';

//Oblici podataka za licnu evidenciju namirnica (isti kao DTO klase na serveru)

//Jedna stavka korisnikove evidencije, kako je server vraca
export interface StavkaEvidencijeOdgovor {
  id: number;
  namirnica: NamirnicaOdgovor;
  brend: string | null;
  kolicina: number | null;
  mernaJedinica: MernaJedinica | null;
  rokTrajanja: string | null;
}

//Podaci koje forma salje pri dodavanju i izmeni stavke
export interface StavkaEvidencijeZahtev {
  namirnicaId: number;
  brend: string | null;
  kolicina: number | null;
  mernaJedinica: MernaJedinica | null;
  rokTrajanja: string | null;
}
