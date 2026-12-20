//Jedna strana rezultata sa servera (StranaOdgovor); strane se broje od 0 (S2-01)
export interface Strana<T> {
  sadrzaj: T[];
  strana: number;
  velicina: number;
  ukupno: number;
  ukupnoStrana: number;
}
