import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { StavkaEvidencijeOdgovor } from '../../core/models/evidencija.models';
import { NAZIVI_JEDINICA } from '../../core/models/namirnica.models';
import { EvidencijaService } from '../../core/services/evidencija.service';

//Licna evidencija namirnica prijavljenog korisnika (S2-15)
@Component({
  selector: 'app-evidencija',
  standalone: false,
  styleUrl: './evidencija.scss',
  templateUrl: './evidencija.html',
})
export class Evidencija {
  private readonly evidencijaService = inject(EvidencijaService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly stavke = signal<StavkaEvidencijeOdgovor[]>([]);
  protected readonly ucitavanje = signal(true);
  protected readonly greska = signal(false);

  protected readonly kolone = ['namirnica', 'brend', 'kolicina', 'rokTrajanja'];

  constructor() {
    this.ucitaj();
  }

  protected ucitaj(): void {
    this.ucitavanje.set(true);
    this.greska.set(false);
    this.evidencijaService
      .moje()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stavke) => {
          this.stavke.set(stavke);
          this.ucitavanje.set(false);
        },
        error: () => {
          this.greska.set(true);
          this.ucitavanje.set(false);
        },
      });
  }

  //"1.5 l" - stavka bez kolicine (npr. so) prikazuje crtu
  protected kolicina(stavka: StavkaEvidencijeOdgovor): string {
    if (stavka.kolicina === null || stavka.mernaJedinica === null) {
      return '—';
    }
    return `${stavka.kolicina} ${NAZIVI_JEDINICA[stavka.mernaJedinica]}`;
  }
}
