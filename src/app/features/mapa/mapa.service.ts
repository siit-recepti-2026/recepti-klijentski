import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface ReceptNaMapi {
  id: number;
  naziv: string;
  drzava: string;
  region: string | null;
  grad: string | null;
  geografskaSirina: number;
  geografskaDuzina: number;
}

@Injectable({ providedIn: 'root' })
export class MapaService {
  private readonly http = inject(HttpClient);

  recepti() {
    return this.http.get<ReceptNaMapi[]>(`${environment.apiUrl}/recepti/mapa`);
  }
}
