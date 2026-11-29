//Oblici podataka za namirnice (isti kao DTO klase na serveru)

export type VrstaNamirnice = 'GENERICKA' | 'BRENDIRANA';

export type MernaJedinica =
  | 'GRAM'
  | 'KILOGRAM'
  | 'MILILITAR'
  | 'LITAR'
  | 'KOMAD'
  | 'KASIKA'
  | 'KASICICA'
  | 'SOLJA'
  | 'PAKOVANJE';

//Kako se merna jedinica prikazuje korisniku
export const NAZIVI_JEDINICA: Record<MernaJedinica, string> = {
  GRAM: 'g',
  KILOGRAM: 'kg',
  MILILITAR: 'ml',
  LITAR: 'l',
  KOMAD: 'kom',
  KASIKA: 'kašika',
  KASICICA: 'kašičica',
  SOLJA: 'šolja',
  PAKOVANJE: 'pakovanje',
};

//Namirnica za izbor u formama
export interface NamirnicaOdgovor {
  id: number;
  naziv: string;
  vrsta: VrstaNamirnice;
  bojaTeksta: string | null;
  podrazumevanaJedinica: MernaJedinica;
  dozvoljenaBezKolicine: boolean;
}
