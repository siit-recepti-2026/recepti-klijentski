import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AlergenOdgovor } from '../models/alergen.models';

//Pozivi servera za alergene (S2-03)
@Injectable({ providedIn: 'root' })
export class AlergenService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/alergeni`;

  //Aktivni alergeni, po nazivu - predefinisana lista za filter pretrage
  aktivni(): Observable<AlergenOdgovor[]> {
    return this.http.get<AlergenOdgovor[]>(this.url);
  }
}
