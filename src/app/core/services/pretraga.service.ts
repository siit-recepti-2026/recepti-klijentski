import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReceptKarticaOdgovor } from '../models/recept.models';
import { Strana } from '../models/strana.models';

//Uslovi pretrage; filteri iz S2-02 i S2-03 dodaju se ovde
export interface UsloviPretrage {
  naziv: string;
  strana: number;
  velicina: number;
}

//Poziv servera za pretragu recepata (S2-01)
@Injectable({ providedIn: 'root' })
export class PretragaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/recepti/pretraga`;

  pretrazi(uslovi: UsloviPretrage): Observable<Strana<ReceptKarticaOdgovor>> {
    let params = new HttpParams().set('strana', uslovi.strana).set('velicina', uslovi.velicina);
    if (uslovi.naziv) {
      params = params.set('naziv', uslovi.naziv);
    }
    return this.http.get<Strana<ReceptKarticaOdgovor>>(this.url, { params });
  }
}
