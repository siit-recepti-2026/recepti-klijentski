import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  KreiranjeReceptaZahtev,
  ReceptDetaljiOdgovor,
  ReceptKarticaOdgovor,
  ReceptZaIzmenuOdgovor,
  TipoviReceptaOdgovor,
} from '../models/recept.models';

//Pozivi servera za recepte
@Injectable({ providedIn: 'root' })
export class ReceptService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/recepti`;

  //Najveca prosecna ocena u proteklih mesec dana
  popularni(): Observable<ReceptKarticaOdgovor[]> {
    return this.http.get<ReceptKarticaOdgovor[]>(`${this.url}/popularni`);
  }

  //Od najnovijeg ka starijem, po datumu objave
  najnoviji(): Observable<ReceptKarticaOdgovor[]> {
    return this.http.get<ReceptKarticaOdgovor[]>(`${this.url}/najnoviji`);
  }

  //Recepti za koje prijavljeni korisnik ima sve namirnice u evidenciji
  moguZaPripremu(): Observable<ReceptKarticaOdgovor[]> {
    return this.http.get<ReceptKarticaOdgovor[]>(`${this.url}/mogu-da-pripremim`);
  }

  //Svi podaci jednog recepta za stranicu recepta (dostupno i bez prijave)
  detalji(id: number): Observable<ReceptDetaljiOdgovor> {
    return this.http.get<ReceptDetaljiOdgovor>(`${this.url}/${id}`);
  }

  //Novi recept prijavljenog korisnika; odgovor su detalji sacuvanog recepta
  kreiraj(zahtev: KreiranjeReceptaZahtev): Observable<ReceptDetaljiOdgovor> {
    return this.http.post<ReceptDetaljiOdgovor>(this.url, zahtev);
  }

  //Podaci za formu za izmenu; server ih daje samo autoru (S1-16)
  zaIzmenu(id: number): Observable<ReceptZaIzmenuOdgovor> {
    return this.http.get<ReceptZaIzmenuOdgovor>(`${this.url}/${id}/izmena`);
  }

  izmeni(id: number, zahtev: KreiranjeReceptaZahtev): Observable<ReceptDetaljiOdgovor> {
    return this.http.put<ReceptDetaljiOdgovor>(`${this.url}/${id}`, zahtev);
  }

  //Logicko brisanje recepta; dozvoljeno samo autoru, odgovor nema telo (S1-17)
  obrisi(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  //Aktivni tipovi jela, obroka i ishrane za izbor u formi
  tipovi(): Observable<TipoviReceptaOdgovor> {
    return this.http.get<TipoviReceptaOdgovor>(`${environment.apiUrl}/tipovi-recepta`);
  }
}
