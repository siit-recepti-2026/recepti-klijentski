import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReceptKarticaOdgovor, TipPripreme } from '../models/recept.models';
import { Strana } from '../models/strana.models';

export type JedinicaVremena = 'min' | 'h';

//Filteri pretrage (S2-02, S2-03); unutar jedne liste vazi "bilo koji od izabranih", a izmedju filtera "i"
export interface Filteri {
  tipJela: number[];
  tipObroka: number[];
  tipIshrane: number[];
  tipPripreme: TipPripreme[];
  //Vreme pripreme u izabranoj jedinici; serveru se salje u minutima
  vremeOd: number | null;
  vremeDo: number | null;
  jedinica: JedinicaVremena;
  //Id-jevi alergena koje recept ne sme da sadrzi (S2-03)
  bezAlergena: number[];
}

export const PRAZNI_FILTERI: Filteri = {
  tipJela: [],
  tipObroka: [],
  tipIshrane: [],
  tipPripreme: [],
  vremeOd: null,
  vremeDo: null,
  jedinica: 'min',
  bezAlergena: [],
};

//Koliko je filtera izabrano (vreme se broji kao jedan filter)
export function brojAktivnihFiltera(filteri: Filteri): number {
  const liste = [
    filteri.tipJela,
    filteri.tipObroka,
    filteri.tipIshrane,
    filteri.tipPripreme,
    filteri.bezAlergena,
  ];
  const vreme = filteri.vremeOd !== null || filteri.vremeDo !== null ? 1 : 0;
  return liste.filter((lista) => lista.length > 0).length + vreme;
}

//Isti filteri po sadrzaju; redosled izabranih tipova nije bitan ([1, 3] je isto sto i [3, 1]).
//Provera ide u oba smera, pa ni lista sa ponovljenim id-jem ([1, 1]) nije ista kao [1, 3]
export function istiFilteri(a: Filteri, b: Filteri): boolean {
  const isteListe = (x: (number | string)[], y: (number | string)[]) =>
    x.length === y.length &&
    x.every((vrednost) => y.includes(vrednost)) &&
    y.every((vrednost) => x.includes(vrednost));
  return (
    isteListe(a.tipJela, b.tipJela) &&
    isteListe(a.tipObroka, b.tipObroka) &&
    isteListe(a.tipIshrane, b.tipIshrane) &&
    isteListe(a.tipPripreme, b.tipPripreme) &&
    isteListe(a.bezAlergena, b.bezAlergena) &&
    a.vremeOd === b.vremeOd &&
    a.vremeDo === b.vremeDo &&
    a.jedinica === b.jedinica
  );
}

//Server prima vreme kao ceo broj (int); veci broj ne bi mogao da se procita, a nijedan recept ne traje toliko
const MAKS_MINUTA = 2_147_483_647;

//Vreme u izabranoj jedinici pretvara u cele minute (1,5 h = 90 min)
function uMinute(vreme: number, jedinica: JedinicaVremena): number {
  return Math.min(Math.round(vreme * (jedinica === 'h' ? 60 : 1)), MAKS_MINUTA);
}

//Uslovi pretrage: naziv (S2-01), filteri (S2-02) i strana
export interface UsloviPretrage extends Filteri {
  naziv: string;
  strana: number;
  velicina: number;
}

//Poziv servera za pretragu i filtriranje recepata (S2-01 - S2-03)
@Injectable({ providedIn: 'root' })
export class PretragaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/recepti/pretraga`;

  //Liste se salju kao ponovljeni parametar (?tipJela=1&tipJela=3), a vreme u minutima
  pretrazi(uslovi: UsloviPretrage): Observable<Strana<ReceptKarticaOdgovor>> {
    let params = new HttpParams().set('strana', uslovi.strana).set('velicina', uslovi.velicina);
    if (uslovi.naziv) {
      params = params.set('naziv', uslovi.naziv);
    }
    const liste: [string, (number | string)[]][] = [
      ['tipJela', uslovi.tipJela],
      ['tipObroka', uslovi.tipObroka],
      ['tipIshrane', uslovi.tipIshrane],
      ['tipPripreme', uslovi.tipPripreme],
      ['bezAlergena', uslovi.bezAlergena],
    ];
    for (const [ime, vrednosti] of liste) {
      for (const vrednost of vrednosti) {
        params = params.append(ime, vrednost);
      }
    }
    if (uslovi.vremeOd !== null) {
      params = params.set('vremeOd', uMinute(uslovi.vremeOd, uslovi.jedinica));
    }
    if (uslovi.vremeDo !== null) {
      params = params.set('vremeDo', uMinute(uslovi.vremeDo, uslovi.jedinica));
    }
    return this.http.get<Strana<ReceptKarticaOdgovor>>(this.url, { params });
  }
}
