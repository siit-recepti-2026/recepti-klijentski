import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter, switchMap } from 'rxjs';
import { KomentarOdgovor } from '../../../core/models/komentar.models';
import { AuthService } from '../../../core/services/auth.service';
import { KomentarService } from '../../../core/services/komentar.service';
import {
  DijalogPotvrde,
  PodaciDijalogaPotvrde,
} from '../../../shared/dijalog-potvrde/dijalog-potvrde';
import { DijalogPrijave, PodaciDijalogaPrijave } from '../dijalog-prijave/dijalog-prijave';

export const MAKS_DUZINA_KOMENTARA = 2000;

//Jedan komentar sa svojim odgovorima; odgovore prikazuje ista komponenta, pa je prikaz ugnezden (S2-09)
@Component({
  selector: 'app-komentar-stavka',
  standalone: false,
  templateUrl: './komentar-stavka.html',
  styleUrl: './komentar-stavka.scss',
})
export class KomentarStavka {
  readonly komentar = input.required<KomentarOdgovor>();
  readonly receptId = input.required<number>();
  //Javlja da se diskusija promenila (odgovor, izmena, brisanje), pa se lista ucitava ponovo
  readonly promena = output<void>();

  private readonly komentarService = inject(KomentarService);
  private readonly authService = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly prijavljen = this.authService.prijavljen;
  protected readonly mojKomentar = computed(
    () => this.authService.korisnickoIme() === this.komentar().autor,
  );

  //Da li se ispod komentara pise odgovor ili se menja sam komentar
  protected readonly rezim = signal<'prikaz' | 'odgovor' | 'izmena'>('prikaz');
  protected readonly slanje = signal(false);
  protected readonly greska = signal<string | null>(null);
  protected readonly maksDuzina = MAKS_DUZINA_KOMENTARA;

  protected readonly tekst = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(MAKS_DUZINA_KOMENTARA),
    ],
  });

  protected otvoriOdgovor(): void {
    this.otvori('odgovor', '');
  }

  protected otvoriIzmenu(): void {
    this.otvori('izmena', this.komentar().tekst);
  }

  protected odustani(): void {
    this.rezim.set('prikaz');
  }

  protected sacuvaj(): void {
    if (this.tekst.invalid || this.slanje()) {
      this.tekst.markAsTouched();
      return;
    }
    const tekst = this.tekst.value.trim();
    const poziv =
      this.rezim() === 'odgovor'
        ? this.komentarService.dodaj(this.receptId(), { tekst, roditeljId: this.komentar().id })
        : this.komentarService.izmeni(this.komentar().id, { tekst });

    this.slanje.set(true);
    this.greska.set(null);
    poziv.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.slanje.set(false);
        this.rezim.set('prikaz');
        this.promena.emit();
      },
      error: () => {
        this.slanje.set(false);
        this.greska.set('Čuvanje nije uspelo. Pokušaj ponovo.');
      },
    });
  }

  //Brisanjem komentara brisu se i svi odgovori na njega
  protected obrisi(): void {
    this.dialog
      .open<DijalogPotvrde, PodaciDijalogaPotvrde, boolean>(DijalogPotvrde, {
        data: {
          naslov: 'Brisanje komentara',
          poruka: 'Obrisati komentar? Biće obrisani i svi odgovori na njega.',
          tekstPotvrde: 'Obriši',
        },
      })
      .afterClosed()
      .pipe(
        filter((potvrdjeno) => potvrdjeno === true),
        switchMap(() => this.komentarService.obrisi(this.komentar().id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.promena.emit(),
        error: () => this.snackBar.open('Brisanje nije uspelo. Pokušaj ponovo.', 'U redu'),
      });
  }

  protected prijavi(): void {
    this.dialog
      .open<DijalogPrijave, PodaciDijalogaPrijave, boolean>(DijalogPrijave, {
        data: {
          naslov: 'Prijava komentara',
          opis: `Komentar korisnika ${this.komentar().autor}`,
          komentarId: this.komentar().id,
        },
        width: '32rem',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((poslato) => {
        if (poslato) {
          this.snackBar.open('Prijava je poslata. Administrator će je pregledati.', 'U redu', {
            duration: 5000,
          });
        }
      });
  }

  private otvori(rezim: 'odgovor' | 'izmena', pocetniTekst: string): void {
    this.tekst.reset(pocetniTekst);
    this.greska.set(null);
    this.rezim.set(rezim);
  }
}
