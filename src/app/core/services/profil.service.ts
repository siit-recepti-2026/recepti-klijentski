import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { IzmenaProfilaZahtev, ProfilOdgovor } from '../models/profil.models';
import { ReceptKarticaOdgovor } from '../models/recept.models';
import { Strana } from '../models/strana.models';

@Injectable({ providedIn: 'root' })
export class ProfilService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/profili`;

  pregled(korisnickoIme: string): Observable<ProfilOdgovor> {
    return this.http.get<ProfilOdgovor>(`${this.url}/${encodeURIComponent(korisnickoIme)}`);
  }

  //Recepti korisnika, od najnovijeg; strane se broje od 0 (S1-11)
  recepti(korisnickoIme: string, strana: number): Observable<Strana<ReceptKarticaOdgovor>> {
    return this.http.get<Strana<ReceptKarticaOdgovor>>(
      `${this.url}/${encodeURIComponent(korisnickoIme)}/recepti`,
      { params: new HttpParams().set('strana', strana) },
    );
  }

  //Menja profil prijavljenog korisnika; server ga odredjuje iz tokena
  izmeni(zahtev: IzmenaProfilaZahtev): Observable<ProfilOdgovor> {
    return this.http.put<ProfilOdgovor>(`${this.url}/ja`, zahtev);
  }
}
