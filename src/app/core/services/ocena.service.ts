import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OcenaOdgovor, OcenaZahtev } from '../models/ocena.models';

//Pozivi servera za ocenu recepta (S2-08)
@Injectable({ providedIn: 'root' })
export class OcenaService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  moja(receptId: number): Observable<OcenaOdgovor> {
    return this.http.get<OcenaOdgovor>(`${this.url}/recepti/${receptId}/ocena`);
  }

  oceni(receptId: number, vrednost: number): Observable<OcenaOdgovor> {
    const zahtev: OcenaZahtev = { vrednost };
    return this.http.put<OcenaOdgovor>(`${this.url}/recepti/${receptId}/ocena`, zahtev);
  }
}
