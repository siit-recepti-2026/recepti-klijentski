import { Component, DestroyRef, computed, forwardRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { SlikaOdgovor } from '../../../core/models/profil.models';
import { ADRESA_SERVERA, SlikaService } from '../../../core/services/slika.service';

//Izbor slika preko polja za fajl ili prevlacenjem (drag & drop).
//Svaka izabrana slika se odmah otpremi na server (POST /api/slike), a vrednost polja forme
//je lista otpremljenih slika; uz recept se posle salju samo njihovi id-jevi.
//Implementira ControlValueAccessor, pa se koristi kao obicno polje: formControlName="...".
@Component({
  selector: 'app-izbor-slika',
  standalone: false,
  templateUrl: './izbor-slika.html',
  styleUrl: './izbor-slika.scss',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => IzborSlika), multi: true },
  ],
})
export class IzborSlika implements ControlValueAccessor {
  private readonly slikaService = inject(SlikaService);
  private readonly destroyRef = inject(DestroyRef);

  //Najvise koliko slika moze da se izabere (1 = samo jedna, npr. glavna fotografija)
  readonly max = input(1);
  readonly tekst = input('Prevuci sliku ovde ili');

  protected readonly slike = signal<SlikaOdgovor[]>([]);
  protected readonly otpremanje = signal(0);
  protected readonly greska = signal<string | null>(null);
  protected readonly prevlacenje = signal(false);
  protected readonly onemoguceno = signal(false);
  //Jedno mesto sa spinerom za svaku sliku koja se jos otprema
  protected readonly cekaju = computed(() =>
    Array.from({ length: this.otpremanje() }, (_, indeks) => indeks),
  );

  private promena: (slike: SlikaOdgovor[]) => void = () => undefined;
  private dodirnuto: () => void = () => undefined;

  writeValue(slike: SlikaOdgovor[] | null): void {
    this.slike.set(slike ?? []);
  }

  registerOnChange(fn: (slike: SlikaOdgovor[]) => void): void {
    this.promena = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.dodirnuto = fn;
  }

  setDisabledState(onemoguceno: boolean): void {
    this.onemoguceno.set(onemoguceno);
  }

  protected adresa(slika: SlikaOdgovor): string {
    return ADRESA_SERVERA + slika.url;
  }

  protected mozeJos(): boolean {
    return this.slike().length + this.otpremanje() < this.max();
  }

  protected izabrane(dogadjaj: Event): void {
    const polje = dogadjaj.target as HTMLInputElement;
    this.dodaj(Array.from(polje.files ?? []));
    //Isti fajl moze ponovo da se izabere posle uklanjanja
    polje.value = '';
  }

  protected preko(dogadjaj: DragEvent): void {
    dogadjaj.preventDefault();
    if (!this.onemoguceno()) {
      this.prevlacenje.set(true);
    }
  }

  protected napusteno(): void {
    this.prevlacenje.set(false);
  }

  protected spusteno(dogadjaj: DragEvent): void {
    dogadjaj.preventDefault();
    this.prevlacenje.set(false);
    if (!this.onemoguceno()) {
      this.dodaj(Array.from(dogadjaj.dataTransfer?.files ?? []));
    }
  }

  protected ukloni(slika: SlikaOdgovor): void {
    this.slike.update((slike) => slike.filter((s) => s.id !== slika.id));
    this.promena(this.slike());
    this.dodirnuto();
  }

  private dodaj(fajlovi: File[]): void {
    this.dodirnuto();
    this.greska.set(null);
    const slobodno = this.max() - this.slike().length - this.otpremanje();
    if (fajlovi.length > slobodno) {
      this.greska.set(
        this.max() === 1 ? 'Može se izabrati samo jedna slika.' : `Najviše ${this.max()} slika.`,
      );
    }

    for (const fajl of fajlovi.slice(0, Math.max(slobodno, 0))) {
      const greska = this.slikaService.greskaZaFajl(fajl);
      if (greska) {
        this.greska.set(greska);
        continue;
      }
      this.otpremanje.update((broj) => broj + 1);
      this.slikaService
        .otpremi(fajl)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (slika) => {
            this.otpremanje.update((broj) => broj - 1);
            this.slike.update((slike) => [...slike, slika]);
            this.promena(this.slike());
          },
          error: () => {
            this.otpremanje.update((broj) => broj - 1);
            this.greska.set('Slika nije otpremljena. Pokušaj ponovo.');
          },
        });
    }
  }
}
