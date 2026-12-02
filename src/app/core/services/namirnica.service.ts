import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NamirnicaOdgovor } from '../models/namirnica.models';

//Pozivi servera za namirnice
@Injectable({ providedIn: 'root' })
export class NamirnicaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/namirnice`;

  //Aktivne namirnice, po nazivu - za izbor u formama
  aktivne(): Observable<NamirnicaOdgovor[]> {
    return this.http.get<NamirnicaOdgovor[]>(this.url);
  }
}
