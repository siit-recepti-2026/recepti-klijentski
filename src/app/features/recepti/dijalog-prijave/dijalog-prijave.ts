import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { PrijavaSadrzajaService } from '../../../core/services/prijava-sadrzaja.service';

export const MAKS_DUZINA_RAZLOGA = 1000;

//Sta se prijavljuje: tacno jedno od receptId,fotografijaId i komentarId
export interface PodaciDijalogaPrijave {
  naslov: string;
  opis: string;
  slika?: string;
  receptId?: number;
  fotografijaId?: number;
  komentarId?: number;
}

//Dijalog za prijavu recepta ili fotografije; zatvara se sa true kad server prihvati prijavu
@Component({
  selector: 'app-dijalog-prijave',
  standalone: false,
  templateUrl: './dijalog-prijave.html',
  styleUrl: './dijalog-prijave.scss',
})
export class DijalogPrijave {
  private readonly prijavaService = inject(PrijavaSadrzajaService);
  private readonly dialogRef = inject(MatDialogRef<DijalogPrijave, boolean>);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly podaci = inject<PodaciDijalogaPrijave>(MAT_DIALOG_DATA);

  protected readonly maksDuzina = MAKS_DUZINA_RAZLOGA;
  protected readonly slanje = signal(false);
  protected readonly greska = signal<string | null>(null);

  //Pattern /\S/ trazi bar jedan znak koji nije razmak, kao @NotBlank na serveru
  protected readonly forma = inject(FormBuilder).nonNullable.group({
    razlog: [
      '',
      [Validators.required, Validators.pattern(/\S/), Validators.maxLength(MAKS_DUZINA_RAZLOGA)],
    ],
  });

  protected posalji(): void {
    if (this.forma.invalid || this.slanje()) {
      this.forma.markAllAsTouched();
      return;
    }

    this.slanje.set(true);
    this.greska.set(null);
    this.prijavaService
      .prijavi({
        receptId: this.podaci.receptId,
        fotografijaId: this.podaci.fotografijaId,
        komentarId: this.podaci.komentarId,
        razlog: this.forma.controls.razlog.value.trim(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.dialogRef.close(true),
        error: (greska: HttpErrorResponse) => {
          this.slanje.set(false);
          if (greska.status === 409 || greska.status === 400) {
            this.greska.set(greska.error?.poruka ?? 'Prijava nije ispravna.');
          } else if (greska.status === 404) {
            this.greska.set('Ovaj sadržaj više ne postoji.');
          } else {
            this.greska.set('Slanje prijave nije uspelo. Pokušaj ponovo.');
          }
        },
      });
  }
}
