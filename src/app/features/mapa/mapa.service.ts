import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { LokacijaOdgovor } from '../../core/models/profil.models';

export interface ReceptNaMapi {
  id: number;
  naziv: string;
  drzava: string;
  region: string | null;
  grad: string | null;
  geografskaSirina: number;
  geografskaDuzina: number;
  autor: string;
  tipJela: string;
  glavnaFotografija: string | null;
  poreklo: LokacijaOdgovor | null;
  prosecnaOcena: number;
  brojOcena: number;
}

export type NacinPrikazaMape = 'REGION_AUTORA' | 'POREKLO';

@Injectable({ providedIn: 'root' })
export class MapaService {
  private readonly http = inject(HttpClient);

  recepti(prema: NacinPrikazaMape) {
    return this.http.get<ReceptNaMapi[]>(`${environment.apiUrl}/recepti/mapa`, { params: { prema } });
  }
}
