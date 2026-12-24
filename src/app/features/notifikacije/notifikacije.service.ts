import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface SistemskaNotifikacija {
  id: number;
  naslov: string;
  poruka: string;
  vremeKreiranja: string;
  procitana: boolean;
  tip: string;
  idSadrzaja: number | null;
}

@Injectable({ providedIn: 'root' })
export class NotifikacijeService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/notifikacije`;

  moje() {
    return this.http.get<SistemskaNotifikacija[]>(this.url);
  }

  promeniStatus(id: number, procitana: boolean) {
    return this.http.patch<void>(`${this.url}/${id}`, { procitana });
  }
}
