import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  IzmenaKomentaraZahtev,
  KomentarOdgovor,
  KomentarZahtev,
  RedosledKomentara,
} from '../models/komentar.models';

//Pozivi servera za komentare na recept
@Injectable({ providedIn: 'root' })
export class KomentarService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  zaRecept(receptId: number, redosled: RedosledKomentara): Observable<KomentarOdgovor[]> {
    return this.http.get<KomentarOdgovor[]>(`${this.url}/recepti/${receptId}/komentari`, {
      params: { redosled },
    });
  }

  dodaj(receptId: number, zahtev: KomentarZahtev): Observable<KomentarOdgovor> {
    return this.http.post<KomentarOdgovor>(`${this.url}/recepti/${receptId}/komentari`, zahtev);
  }

  izmeni(id: number, zahtev: IzmenaKomentaraZahtev): Observable<KomentarOdgovor> {
    return this.http.put<KomentarOdgovor>(`${this.url}/komentari/${id}`, zahtev);
  }

  obrisi(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/komentari/${id}`);
  }
}
