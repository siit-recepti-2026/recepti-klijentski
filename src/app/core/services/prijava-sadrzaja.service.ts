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
}
