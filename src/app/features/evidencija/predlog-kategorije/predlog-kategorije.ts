import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { environment } from '../../../../environments/environment';
import { NamirnicaOdgovor } from '../../../core/models/namirnica.models';
import { NamirnicaService } from '../../../core/services/namirnica.service';

@Component({
  selector: 'app-predlog-kategorije',
  standalone: false,
  templateUrl: './predlog-kategorije.html',
  styles: ['form { display: grid; gap: 0.75rem; padding-block: 0.5rem; }'],
})
export class PredlogKategorije {
  private readonly http = inject(HttpClient);
  private readonly servisNamirnica = inject(NamirnicaService);
  private readonly dialog = inject<MatDialogRef<PredlogKategorije, boolean>>(MatDialogRef);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly namirnice = signal<NamirnicaOdgovor[] | null>(null);
  protected readonly greskaNamirnica = signal(false);
  protected readonly greskaSlanja = signal('');
  protected readonly slanje = signal(false);
  protected readonly forma = inject(FormBuilder).nonNullable.group({
    namirnicaId: [null as number | null, Validators.required],
    predlozeniNaziv: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    objasnjenje: ['', Validators.maxLength(1000)],
  });

  constructor() {
    this.ucitajNamirnice();
  }

  protected ucitajNamirnice(): void {
    this.greskaNamirnica.set(false);
    this.servisNamirnica.aktivne().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (namirnice) => this.namirnice.set(namirnice),
      error: () => this.greskaNamirnica.set(true),
    });
  }

  protected posalji(): void {
    if (this.slanje() || !this.namirnice()?.length || this.forma.invalid) {
      this.forma.markAllAsTouched();
      return;
    }
    const { namirnicaId, predlozeniNaziv, objasnjenje } = this.forma.getRawValue();
    this.greskaSlanja.set('');
    this.slanje.set(true);
    this.dialog.disableClose = true;
    this.forma.disable();
    this.http.post(`${environment.apiUrl}/predlozi-kategorija`, {
      namirnicaId,
      predlozeniNaziv: predlozeniNaziv.trim(),
      objasnjenje: objasnjenje.trim() || null,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.dialog.close(true),
      error: (greska: HttpErrorResponse) => {
        this.forma.enable();
        this.slanje.set(false);
        this.dialog.disableClose = false;
        this.greskaSlanja.set(greska.status === 400
          ? greska.error?.poruka || 'Proveri unete podatke.'
          : 'Predlog nije poslat. Pokušaj ponovo.');
      },
    });
  }
}
