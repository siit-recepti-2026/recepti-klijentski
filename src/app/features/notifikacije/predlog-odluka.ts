import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';

interface DetaljiPredloga {
  element: string;
  predlozeniNaziv: string;
  objasnjenje: string | null;
  status: 'NA_CEKANJU' | 'PRIHVACEN' | 'ODBIJEN';
  usvojenaKategorija: string | null;
  odgovorAdministratora: string | null;
}

@Component({
  imports: [MatButtonModule, RouterLink],
  styleUrl: './notifikacije.scss',
  template: `
    <section class="notifikacije" aria-labelledby="naslov-odluke">
      <a mat-button routerLink="/notifikacije">Nazad na notifikacije</a>
      <h1 id="naslov-odluke">Odluka o predlogu kategorije</h1>
      @if (predlog(); as sadrzaj) {
        <h2>{{ sadrzaj.predlozeniNaziv }}</h2>
        <p>Namirnica: {{ sadrzaj.element }}</p>
        @switch (sadrzaj.status) {
          @case ('NA_CEKANJU') { <p>Predlog je na čekanju.</p> }
          @case ('PRIHVACEN') { <p>Predlog je prihvaćen.</p> }
          @case ('ODBIJEN') {
            <p>{{ sadrzaj.usvojenaKategorija ? 'Predložena je druga kategorija.' : 'Predlog je odbijen.' }}</p>
          }
        }
        @if (sadrzaj.usvojenaKategorija) {
          <p>Kategorija: {{ sadrzaj.usvojenaKategorija }}</p>
        }
        @if (sadrzaj.objasnjenje) { <p>Objašnjenje predloga: {{ sadrzaj.objasnjenje }}</p> }
        @if (sadrzaj.odgovorAdministratora) { <p>Odgovor administratora: {{ sadrzaj.odgovorAdministratora }}</p> }
      } @else if (predlog() === false) {
        <p role="alert">Predlog trenutno nije dostupan.</p>
      } @else {
        <p role="status">Učitavanje predloga…</p>
      }
    </section>
  `,
})
export class PredlogOdluka {
  private readonly http = inject(HttpClient);
  protected readonly predlog = toSignal(inject(ActivatedRoute).paramMap.pipe(
    switchMap((parametri) => {
      const id = Number(parametri.get('id'));
      if (!Number.isSafeInteger(id) || id <= 0) return of(false as const);
      return this.http.get<DetaljiPredloga>(`${environment.apiUrl}/predlozi-kategorija/${id}`).pipe(
        startWith(null),
        catchError(() => of(false as const)),
      );
    }),
  ));
}
