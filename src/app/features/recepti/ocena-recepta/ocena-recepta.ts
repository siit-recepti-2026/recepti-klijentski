import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { OcenaOdgovor } from '../../../core/models/ocena.models';
import { AuthService } from '../../../core/services/auth.service';
import { OcenaService } from '../../../core/services/ocena.service';

//Ocenjivanje recepta zvezdicama od 1 do 5 (S2-08). Prosecnu ocenu prikazuje stranica recepta,
//a ova komponenta javlja novu prosecnu ocenu i broj ocena posle svakog ocenjivanja.
@Component({
  selector: 'app-ocena-recepta',
  standalone: false,
  templateUrl: './ocena-recepta.html',
  styleUrl: './ocena-recepta.scss',
})
export class OcenaRecepta {
  readonly receptId = input.required<number>();
  readonly autor = input.required<string>();
  readonly ocenjeno = output<OcenaOdgovor>();

  private readonly ocenaService = inject(OcenaService);
  private readonly authService = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly vrednosti = [1, 2, 3, 4, 5];
  protected readonly prijavljen = this.authService.prijavljen;
  //Autor ne ocenjuje svoj recept
  protected readonly mojRecept = computed(() => this.authService.korisnickoIme() === this.autor());

  protected readonly mojaOcena = signal<number | null>(null);
  //Zvezdica iznad koje je mis (ili fokus), da se vidi koja ocena ce biti data
  protected readonly pregled = signal<number | null>(null);
  protected readonly prikazana = computed(() => this.pregled() ?? this.mojaOcena() ?? 0);
  protected readonly slanje = signal(false);
  protected readonly greska = signal(false);

  constructor() {
    //Ocena prijavljenog korisnika se ucitava kad se zna recept; gost i autor je ne ucitavaju
    effect(() => {
      const id = this.receptId();
      if (this.prijavljen() && !this.mojRecept()) {
        untracked(() => this.ucitaj(id));
      }
    });
  }

  protected oceni(vrednost: number): void {
    if (this.slanje()) {
      return;
    }
    this.slanje.set(true);
    this.greska.set(false);
    this.ocenaService
      .oceni(this.receptId(), vrednost)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ocena) => {
          this.slanje.set(false);
          const izmena = this.mojaOcena() !== null;
          this.mojaOcena.set(ocena.mojaOcena);
          this.ocenjeno.emit(ocena);
          this.snackBar.open(izmena ? 'Ocena je izmenjena.' : 'Hvala na oceni!', 'U redu', {
            duration: 3000,
          });
        },
        error: () => {
          this.slanje.set(false);
          this.greska.set(true);
        },
      });
  }

  private ucitaj(receptId: number): void {
    this.ocenaService
      .moja(receptId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ocena) => this.mojaOcena.set(ocena.mojaOcena),
        error: () => this.mojaOcena.set(null),
      });
  }
}
