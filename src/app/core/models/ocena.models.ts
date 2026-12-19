//Oblici podataka za ocenu recepta (isti kao DTO klase na serveru) (S2-08)

export interface OcenaOdgovor {
  //null ako korisnik jos nije ocenio recept
  mojaOcena: number | null;
  prosecnaOcena: number;
  brojOcena: number;
}

export interface OcenaZahtev {
  vrednost: number;
}
