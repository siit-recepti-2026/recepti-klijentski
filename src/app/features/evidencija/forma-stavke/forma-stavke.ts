import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import {
  StavkaEvidencijeOdgovor,
  StavkaEvidencijeZahtev,
} from '../../../core/models/evidencija.models';
import {
  MernaJedinica,
  NAZIVI_JEDINICA,
  NamirnicaOdgovor,
} from '../../../core/models/namirnica.models';
import { EvidencijaService } from '../../../core/services/evidencija.service';
import { NamirnicaService } from '../../../core/services/namirnica.service';

//"Šećer" -> "secer", da pretraga radi i kad korisnik kuca bez kvacica
function bezKvacica(tekst: string): string {
  return tekst
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

//Namirnica mora biti izabrana iz liste (objekat), a ne samo ukucan tekst
function izabranaNamirnica(polje: AbstractControl): ValidationErrors | null {
  return typeof polje.value === 'object' && polje.value !== null ? null : { nijeIzabrana: true };
}

//Isto pravilo kao na serveru: uz kolicinu je potrebna merna jedinica
function jedinicaUzKolicinu(forma: AbstractControl): ValidationErrors | null {
  const kolicina = forma.get('kolicina')?.value;
  const jedinica = forma.get('mernaJedinica')?.value;
  return kolicina !== null && jedinica === null ? { jedinicaUzKolicinu: true } : null;
}

//Date -> "2026-12-10" (server ocekuje LocalDate u tom obliku)
function uTekst(datum: Date): string {
  const mesec = String(datum.getMonth() + 1).padStart(2, '0');
  const dan = String(datum.getDate()).padStart(2, '0');
  return `${datum.getFullYear()}-${mesec}-${dan}`;
}

//"2026-12-10" -> Date, po lokalnom vremenu
function uDatum(tekst: string): Date {
  const [godina, mesec, dan] = tekst.split('-').map(Number);
  return new Date(godina, mesec - 1, dan);
}

//Dijalog za dodavanje (data = null) i izmenu (data = stavka) stavke evidencije
@Component({
  selector: 'app-forma-stavke',
  standalone: false,
  templateUrl: './forma-stavke.html',
  styleUrl: './forma-stavke.scss',
})
export class FormaStavke {
  private readonly evidencijaService = inject(EvidencijaService);
  private readonly namirnicaService = inject(NamirnicaService);
  private readonly dialogRef = inject(MatDialogRef<FormaStavke, StavkaEvidencijeOdgovor>);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly stavka = inject<StavkaEvidencijeOdgovor | null>(MAT_DIALOG_DATA);

  protected readonly jedinice = Object.keys(NAZIVI_JEDINICA) as MernaJedinica[];
  protected readonly naziviJedinica = NAZIVI_JEDINICA;
  protected readonly namirnice = signal<NamirnicaOdgovor[]>([]);
  protected readonly cuvanje = signal(false);
  protected readonly greska = signal<string | null>(null);

  protected readonly forma = inject(FormBuilder).group(
    {
      namirnica: [
        this.stavka?.namirnica ?? (null as NamirnicaOdgovor | string | null),
        izabranaNamirnica,
      ],
      brend: [this.stavka?.brend ?? '', Validators.maxLength(100)],
      kolicina: [this.stavka?.kolicina ?? (null as number | null), Validators.min(0.01)],
      //Stavka bez kolicine nema sacuvanu jedinicu, pa se nudi uobicajena jedinica namirnice
      mernaJedinica: [
        this.stavka?.mernaJedinica ??
          this.stavka?.namirnica.podrazumevanaJedinica ??
          (null as MernaJedinica | null),
      ],
      rokTrajanja: [this.stavka?.rokTrajanja ? uDatum(this.stavka.rokTrajanja) : null],
    },
    { validators: jedinicaUzKolicinu },
  );

  //Sta je korisnik ukucao u polje za namirnicu; lista ispod polja se filtrira po tome
  private readonly upit = toSignal(this.forma.controls.namirnica.valueChanges, {
    initialValue: this.forma.controls.namirnica.value,
  });

  protected readonly ponudjene = computed(() => {
    const vrednost = this.upit();
    const tekst = typeof vrednost === 'string' ? bezKvacica(vrednost.trim()) : '';
    return this.namirnice().filter((namirnica) => bezKvacica(namirnica.naziv).includes(tekst));
  });

  constructor() {
    this.namirnicaService
      .aktivne()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (namirnice) => this.namirnice.set(namirnice),
        error: () => this.greska.set('Namirnice trenutno ne mogu da se učitaju.'),
      });
  }

  //Kako se izabrana namirnica prikazuje u polju
  protected prikazNamirnice(namirnica: NamirnicaOdgovor | string | null): string {
    return typeof namirnica === 'object' && namirnica !== null
      ? namirnica.naziv
      : (namirnica ?? '');
  }

  //Pri izboru namirnice forma sama ponudi njenu uobicajenu jedinicu
  protected izabrana(namirnica: NamirnicaOdgovor): void {
    this.forma.controls.mernaJedinica.setValue(namirnica.podrazumevanaJedinica);
  }

  protected sacuvaj(): void {
    if (this.forma.invalid || this.cuvanje()) {
      this.forma.markAllAsTouched();
      return;
    }

    const { namirnica, brend, kolicina, mernaJedinica, rokTrajanja } = this.forma.getRawValue();
    const zahtev: StavkaEvidencijeZahtev = {
      namirnicaId: (namirnica as NamirnicaOdgovor).id,
      brend: brend?.trim() || null,
      kolicina,
      mernaJedinica: kolicina === null ? null : mernaJedinica,
      rokTrajanja: rokTrajanja ? uTekst(rokTrajanja) : null,
    };
    const poziv = this.stavka
      ? this.evidencijaService.izmeni(this.stavka.id, zahtev)
      : this.evidencijaService.dodaj(zahtev);

    this.cuvanje.set(true);
    this.greska.set(null);
    poziv.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (sacuvana) => this.dialogRef.close(sacuvana),
      error: (greska: HttpErrorResponse) => {
        this.cuvanje.set(false);
        if (greska.status === 400) {
          this.greska.set(greska.error?.poruka ?? 'Proveri unete podatke.');
        } else if (greska.status === 404) {
          this.greska.set('Stavka više ne postoji. Osveži stranicu.');
        } else {
          this.greska.set('Čuvanje nije uspelo. Pokušaj ponovo.');
        }
      },
    });
  }
}
