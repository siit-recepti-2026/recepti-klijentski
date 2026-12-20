import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReceptKarticaOdgovor, TipPripreme } from '../models/recept.models';
import { Strana } from '../models/strana.models';

export type JedinicaVremena = 'min' | 'h';

//Filteri pretrage (S2-02); unutar jedne liste vazi "bilo koji od izabranih", a izmedju filtera "i"
export interface Filteri {
  tipJela: number[];
  tipObroka: number[];
  tipIshrane: number[];
  tipPripreme: TipPripreme[];
  //Vreme pripreme u izabranoj jedinici; serveru se salje u minutima
  vremeOd: number | null;
  vremeDo: number | null;
  jedinica: JedinicaVremena;
}

export const PRAZNI_FILTERI: Filteri = {
  tipJela: [],
  tipObroka: [],
  tipIshrane: [],
  tipPripreme: [],
  vremeOd: null,
  vremeDo: null,
  jedinica: 'min',
};

//Koliko je filtera izabrano (vreme se broji kao jedan filter)
export function brojAktivnihFiltera(filteri: Filteri): number {
  const liste = [filteri.tipJela, filteri.tipObroka, filteri.tipIshrane, filteri.tipPripreme];
  const vreme = filteri.vremeOd !== null || filteri.vremeDo !== null ? 1 : 0;
  return liste.filter((lista) => lista.length > 0).length + vreme;
}

//Uslovi pretrage: naziv (S2-01), filteri (S2-02) i strana
export interface UsloviPretrage extends Filteri {
  naziv: string;
  strana: number;
  velicina: number;
}

//Poziv servera za pretragu i filtriranje recepata (S2-01, S2-02)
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
    ];
    for (const [ime, vrednosti] of liste) {
      for (const vrednost of vrednosti) {
        params = params.append(ime, vrednost);
      }
    }
    const minuta = uslovi.jedinica === 'h' ? 60 : 1;
    if (uslovi.vremeOd !== null) {
      params = params.set('vremeOd', Math.round(uslovi.vremeOd * minuta));
    }
    if (uslovi.vremeDo !== null) {
      params = params.set('vremeDo', Math.round(uslovi.vremeDo * minuta));
    }
    return this.http.get<Strana<ReceptKarticaOdgovor>>(this.url, { params });
  }
}
