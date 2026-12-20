import { Component, DestroyRef, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { debounceTime, filter, map } from 'rxjs';
import {
  NAZIVI_TIPOVA_PRIPREME,
  TipPripreme,
  TipoviReceptaOdgovor,
} from '../../../core/models/recept.models';
import { ReceptService } from '../../../core/services/recept.service';
import {
  Filteri,
  JedinicaVremena,
  PRAZNI_FILTERI,
  brojAktivnihFiltera,
  istiFilteri,
} from '../../../core/services/pretraga.service';

//Minimalno vreme ne sme biti vece od maksimalnog
function vremeOdDo(grupa: AbstractControl): ValidationErrors | null {
  const od = grupa.get('vremeOd')?.value as number | null;
  const doVreme = grupa.get('vremeDo')?.value as number | null;
  return od !== null && doVreme !== null && od > doVreme ? { vremeOdDo: true } : null;
}

//Filteri pretrage po tipovima, tipu pripreme i vremenu pripreme (S2-02).
//Prima trenutne filtere iz adrese, a javlja nove kad korisnik nesto promeni.
@Component({
  selector: 'app-filteri-pretrage',
  standalone: false,
  templateUrl: './filteri-pretrage.html',
  styleUrl: './filteri-pretrage.scss',
})
export class FilteriPretrage {
  readonly filteri = input.required<Filteri>();
  readonly promena = output<Filteri>();

  private readonly destroyRef = inject(DestroyRef);

  //Tipovi jela, obroka i ishrane su u bazi; tip pripreme je fiksna lista
  protected readonly tipovi = signal<TipoviReceptaOdgovor | null>(null);
  protected readonly tipoviPripreme = Object.entries(NAZIVI_TIPOVA_PRIPREME) as [
    TipPripreme,
    string,
  ][];
  protected readonly brojAktivnih = brojAktivnihFiltera;

  protected readonly forma = inject(FormBuilder).nonNullable.group(
    {
      tipJela: [[] as number[]],
      tipObroka: [[] as number[]],
      tipIshrane: [[] as number[]],
      tipPripreme: [[] as TipPripreme[]],
      vremeOd: [null as number | null, Validators.min(0)],
      vremeDo: [null as number | null, Validators.min(0)],
      jedinica: ['min' as JedinicaVremena],
    },
    { validators: vremeOdDo },
  );

  constructor() {
    inject(ReceptService)
      .tipovi()
      .pipe(takeUntilDestroyed())
      .subscribe({ next: (tipovi) => this.tipovi.set(tipovi), error: () => this.tipovi.set(null) });

    //Kad se filteri promene spolja (adresa, "nazad", ponistavanje), forma ih preuzima bez slanja nove promene.
    //Efekat se pokrece samo kad se filteri zaista promene (signal u roditelju ih poredi po sadrzaju), pa promena
    //naziva ili strane ne brise ono sto korisnik upravo unosi (npr. vreme "od 50 do 10" koje jos nije ispravno)
    effect(() => {
      const filteri = this.filteri();
      if (!istiFilteri(filteri, this.vrednost())) {
        this.forma.setValue(filteri, { emitEvent: false });
      }
    });

    //Promena se javlja kad korisnik zastane (400 ms), samo ako je forma ispravna i ako se nesto promenilo.
    //Vrednost se cita posle pauze, pa se uvek salje ono sto je trenutno u formi
    this.forma.valueChanges
      .pipe(
        debounceTime(400),
        filter(() => this.forma.valid),
        map(() => this.vrednost()),
        filter((filteri) => !istiFilteri(filteri, this.filteri())),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((filteri) => this.promena.emit(filteri));
  }

  protected ponisti(): void {
    this.forma.setValue(PRAZNI_FILTERI, { emitEvent: false });
    this.promena.emit(PRAZNI_FILTERI);
  }

  //Prazno polje za vreme je null, a jedinica se pamti samo kad je vreme zadato
  private vrednost(): Filteri {
    const v = this.forma.getRawValue();
    const imaVreme = v.vremeOd !== null || v.vremeDo !== null;
    return { ...v, jedinica: imaVreme ? v.jedinica : 'min' };
  }
}
