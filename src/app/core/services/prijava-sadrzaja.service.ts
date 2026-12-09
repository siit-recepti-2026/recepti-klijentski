import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PrijavaSadrzajaOdgovor, PrijavaSadrzajaZahtev } from '../models/prijava-sadrzaja.models';

//Pozivi servera za prijave neprikladnog sadrzaja (ne prijava na sistem, to je AuthService)
@Injectable({ providedIn: 'root' })
export class PrijavaSadrzajaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/prijave`;

  prijavi(zahtev: PrijavaSadrzajaZahtev): Observable<PrijavaSadrzajaOdgovor> {
    return this.http.post<PrijavaSadrzajaOdgovor>(this.url, zahtev);
  }

  //Prijave prijavljenog korisnika, od najnovije
  moje(): Observable<PrijavaSadrzajaOdgovor[]> {
    return this.http.get<PrijavaSadrzajaOdgovor[]>(`${this.url}/moje`);
  }

  //Povlacenje prijave dok je nova; server vraca prijavu sa statusom POVUCENA
  povuci(id: number): Observable<PrijavaSadrzajaOdgovor> {
    return this.http.post<PrijavaSadrzajaOdgovor>(`${this.url}/${id}/povlacenje`, null);
  }
}
