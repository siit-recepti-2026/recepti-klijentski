import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { filter, switchMap } from 'rxjs';
import {
  NAZIVI_STATUSA,
  PrijavaSadrzajaOdgovor,
  parametriMesta,
} from '../../core/models/prijava-sadrzaja.models';
import { PrijavaSadrzajaService } from '../../core/services/prijava-sadrzaja.service';
import { ADRESA_SERVERA } from '../../core/services/slika.service';
import {
  DijalogPotvrde,
  PodaciDijalogaPotvrde,
} from '../../shared/dijalog-potvrde/dijalog-potvrde';

//Moje prijave neprikladnog sadrzaja (S2-12): sadrzaj, razlog, datum i status, od najnovije
@Component({
  selector: 'app-prijave',
  standalone: false,
  styleUrl: './prijave.scss',
  templateUrl: './prijave.html',
})
export class Prijave {
  private readonly prijavaService = inject(PrijavaSadrzajaService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly prijave = signal<PrijavaSadrzajaOdgovor[]>([]);
  protected readonly ucitavanje = signal(true);
  protected readonly greska = signal(false);
  protected readonly greskaPovlacenja = signal<string | null>(null);

  protected readonly kolone = ['sadrzaj', 'razlog', 'datum', 'status', 'akcije'];
  protected readonly parametriMesta = parametriMesta;

  constructor() {
    this.ucitaj();
  }

  protected ucitaj(): void {
    this.ucitavanje.set(true);
    this.greska.set(false);
    this.prijavaService
      .moje()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (prijave) => {
          this.prijave.set(prijave);
          this.ucitavanje.set(false);
        },
        error: () => {
          this.greska.set(true);
          this.ucitavanje.set(false);
        },
      });
  }

  protected status(prijava: PrijavaSadrzajaOdgovor): string {
    return NAZIVI_STATUSA[prijava.status];
  }

  protected adresa(putanja: string): string {
    return ADRESA_SERVERA + putanja;
  }

  //Posle potvrde u dijalogu prijava se povlaci, a red dobija novi status sa servera
  protected povuci(prijava: PrijavaSadrzajaOdgovor): void {
    this.greskaPovlacenja.set(null);
    this.dialog
      .open<DijalogPotvrde, PodaciDijalogaPotvrde, boolean>(DijalogPotvrde, {
        data: {
          naslov: 'Povlačenje prijave',
          poruka: 'Povući ovu prijavu? Administrator je više neće razmatrati.',
          tekstPotvrde: 'Povuci',
        },
      })
      .afterClosed()
      .pipe(
        filter((potvrdjeno) => potvrdjeno === true),
        switchMap(() => this.prijavaService.povuci(prijava.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (povucena) => this.zameni(povucena),
        error: (greska: HttpErrorResponse) => {
          //409: administrator je u medjuvremenu odlucio, pa se lista osvezava sa servera
          if (greska.status === 409) {
            this.greskaPovlacenja.set(greska.error?.poruka ?? 'Prijava se više ne može povući.');
            this.ucitaj();
          } else {
            this.greskaPovlacenja.set('Povlačenje nije uspelo. Pokušaj ponovo.');
          }
        },
      });
  }

  private zameni(izmenjena: PrijavaSadrzajaOdgovor): void {
    this.prijave.update((prijave) =>
      prijave.map((prijava) => (prijava.id === izmenjena.id ? izmenjena : prijava)),
    );
  }
}
