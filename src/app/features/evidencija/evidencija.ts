import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { StavkaEvidencijeOdgovor } from '../../core/models/evidencija.models';
import { NAZIVI_JEDINICA } from '../../core/models/namirnica.models';
import { EvidencijaService } from '../../core/services/evidencija.service';
import { MatDialog } from '@angular/material/dialog';
import { FormaStavke } from './forma-stavke/forma-stavke';
import { PredlogKategorije } from './predlog-kategorije/predlog-kategorije';
import { HttpErrorResponse } from '@angular/common/http';
import { filter, switchMap } from 'rxjs';
import {
  DijalogPotvrde,
  PodaciDijalogaPotvrde,
} from '../../shared/dijalog-potvrde/dijalog-potvrde';


//Po nazivu namirnice, po srpskoj abecedi (S, Š, T...), isto i posle ucitavanja i posle cuvanja
function poNazivu(stavke: StavkaEvidencijeOdgovor[]): StavkaEvidencijeOdgovor[] {
  return [...stavke].sort((a, b) => a.namirnica.naziv.localeCompare(b.namirnica.naziv, 'sr'));
}

//Licna evidencija namirnica prijavljenog korisnika (S2-15)
@Component({
  selector: 'app-evidencija',
  standalone: false,
  styleUrl: './evidencija.scss',
  templateUrl: './evidencija.html',
})
export class Evidencija {
  private readonly evidencijaService = inject(EvidencijaService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly stavke = signal<StavkaEvidencijeOdgovor[]>([]);
  protected readonly ucitavanje = signal(true);
  protected readonly greska = signal(false);
  protected readonly greskaBrisanja = signal<string | null>(null);
  protected readonly predlogPoslat = signal(false);

  protected readonly kolone = ['namirnica', 'brend', 'kolicina', 'rokTrajanja', 'akcije'];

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
          this.stavke.set(poNazivu(stavke));
          this.ucitavanje.set(false);
        },
        error: () => {
          this.greska.set(true);
          this.ucitavanje.set(false);
        },
      });
  }

  protected predloziKategoriju(): void {
    this.predlogPoslat.set(false);
    this.dialog.open<PredlogKategorije, void, boolean>(PredlogKategorije, { width: '32rem' })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((poslat) => this.predlogPoslat.set(poslat === true));
  }

  //Bez stavke: dodavanje nove
  //Sa stavkom: izmena te stavke
  protected otvoriFormu(stavka: StavkaEvidencijeOdgovor | null = null): void {
    this.dialog
      .open<FormaStavke, StavkaEvidencijeOdgovor | null, StavkaEvidencijeOdgovor>(FormaStavke, {
        data: stavka,
        width: '32rem',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((sacuvana) => {
        if (sacuvana) {
          this.zameni(sacuvana);
        }
      });
  }

  //Sacuvana stavka ulazi u listu (umesto stare verzije, ako je izmena), lista ostaje po nazivu
  private zameni(sacuvana: StavkaEvidencijeOdgovor): void {
    const ostale = this.stavke().filter((stavka) => stavka.id !== sacuvana.id);
    this.stavke.set(poNazivu([...ostale, sacuvana]));
  }

  //Posle potvrde u dijalogu stavka se brise na serveru, pa i iz tabele
  protected obrisi(stavka: StavkaEvidencijeOdgovor): void {
    this.greskaBrisanja.set(null);
    this.dialog
      .open<DijalogPotvrde, PodaciDijalogaPotvrde, boolean>(DijalogPotvrde, {
        data: {
          naslov: 'Brisanje namirnice',
          poruka: `Obrisati „${stavka.namirnica.naziv}“ iz evidencije?`,
          tekstPotvrde: 'Obriši',
        },
      })
      .afterClosed()
      .pipe(
        filter((potvrdjeno) => potvrdjeno === true),
        switchMap(() => this.evidencijaService.obrisi(stavka.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.ukloni(stavka.id),
        error: (greska: HttpErrorResponse) => {
          //404: stavka je vec obrisana (npr. u drugom tabu), pa samo nestaje iz tabele
          if (greska.status === 404) {
            this.ukloni(stavka.id);
          } else {
            this.greskaBrisanja.set('Brisanje nije uspelo. Pokušaj ponovo.');
          }
        },
      });
  }

  private ukloni(id: number): void {
    this.stavke.update((stavke) => stavke.filter((stavka) => stavka.id !== id));
  }

  //"1.5 l" - stavka bez kolicine (npr. so) prikazuje crtu
  protected kolicina(stavka: StavkaEvidencijeOdgovor): string {
    if (stavka.kolicina === null || stavka.mernaJedinica === null) {
      return '—';
    }
    return `${stavka.kolicina} ${NAZIVI_JEDINICA[stavka.mernaJedinica]}`;
  }
}
