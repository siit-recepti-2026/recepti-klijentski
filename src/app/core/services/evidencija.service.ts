import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { StavkaEvidencijeOdgovor, StavkaEvidencijeZahtev } from '../models/evidencija.models';

//Pozivi servera za licnu evidenciju namirnica prijavljenog korisnika
@Injectable({ providedIn: 'root' })
export class EvidencijaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/evidencija`;

  moje(): Observable<StavkaEvidencijeOdgovor[]> {
    return this.http.get<StavkaEvidencijeOdgovor[]>(this.url);
  }

  dodaj(zahtev: StavkaEvidencijeZahtev): Observable<StavkaEvidencijeOdgovor> {
    return this.http.post<StavkaEvidencijeOdgovor>(this.url, zahtev);
  }

  izmeni(id: number, zahtev: StavkaEvidencijeZahtev): Observable<StavkaEvidencijeOdgovor> {
    return this.http.put<StavkaEvidencijeOdgovor>(`${this.url}/${id}`, zahtev);
  }

  obrisi(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
