import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter, switchMap } from 'rxjs';
import { KomentarOdgovor } from '../../../core/models/komentar.models';
import { SlikaOdgovor } from '../../../core/models/profil.models';
import { AuthService } from '../../../core/services/auth.service';
import { ADRESA_SERVERA } from '../../../core/services/slika.service';
import { KomentarService } from '../../../core/services/komentar.service';
import {
  DijalogPotvrde,
  PodaciDijalogaPotvrde,
} from '../../../shared/dijalog-potvrde/dijalog-potvrde';
import { PodaciPregledaSlike, PregledSlike } from '../pregled-slike/pregled-slike';
import { DijalogPrijave, PodaciDijalogaPrijave } from '../dijalog-prijave/dijalog-prijave';

export const MAKS_DUZINA_KOMENTARA = 2000;
export const MAKS_SLIKA_KOMENTARA = 4;

//Da li je komentar sa datim id-jem negde medju odgovorima (na bilo kom nivou)
function sadrzi(komentar: KomentarOdgovor, id: number): boolean {
  return komentar.odgovori.some((odgovor) => odgovor.id === id || sadrzi(odgovor, id));
}
//Broj svih odgovora ispod komentara, na svim nivoima
function brojOdgovora(komentar: KomentarOdgovor): number {
  return komentar.odgovori.reduce((zbir, odgovor) => zbir + 1 + brojOdgovora(odgovor), 0);
}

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
  //Komentar do kog se stranica spusta i koji se istakne (dolazak sa prijave)
  readonly istaknutId = input<number | null>(null);
  //Javlja da se diskusija promenila (odgovor, izmena, brisanje), pa se lista ucitava ponovo
  readonly promena = output<void>();

  private readonly komentarService = inject(KomentarService);
  private readonly authService = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly prijavljen = this.authService.prijavljen;
  protected readonly mojKomentar = computed(
    () => this.authService.korisnickoIme() === this.komentar().autor,
  );

  //Profilna slika autora; bez nje (ili ako ne moze da se ucita) prikazuje se prvo slovo imena
  private readonly slikaNijeUcitana = signal(false);
  protected readonly slika = computed(() => {
    const putanja = this.komentar().autorSlika;
    return putanja && !this.slikaNijeUcitana() ? ADRESA_SERVERA + putanja : null;
  });
  protected readonly inicijal = computed(() => this.komentar().autor.charAt(0).toUpperCase());

  //Odgovori su skupljeni dok ih korisnik ne otvori, kao na YouTube-u
  protected readonly odgovoriOtvoreni = signal(false);
  protected readonly brojOdgovora = computed(() => brojOdgovora(this.komentar()));

  protected readonly istaknut = computed(() => this.komentar().id === this.istaknutId());
  private readonly sadrziIstaknut = computed(() => {
    const id = this.istaknutId();
    return id !== null && sadrzi(this.komentar(), id);
  });
  //Da li se ispod komentara pise odgovor ili se menja sam komentar
  protected readonly rezim = signal<'prikaz' | 'odgovor' | 'izmena'>('prikaz');
  protected readonly slanje = signal(false);
  protected readonly greska = signal<string | null>(null);
  protected readonly maksDuzina = MAKS_DUZINA_KOMENTARA;
  protected readonly maksSlika = MAKS_SLIKA_KOMENTARA;

  protected readonly tekst = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(MAKS_DUZINA_KOMENTARA),
    ],
  });

  constructor() {
    //Ako je istaknuti komentar medju odgovorima, odgovori se otvaraju da bi on bio vidljiv
    effect(() => {
      if (this.sadrziIstaknut()) {
        untracked(() => this.odgovoriOtvoreni.set(true));
      }
    });
    //Istaknuti komentar se spusta na sredinu ekrana, tek kad je iscrtan
    effect(() => {
      if (this.istaknut()) {
        afterNextRender(
          () => this.element.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' }),
          { injector: this.injector },
        );
      }
    });
  }

  //Fotografije uz odgovor (S2-10); polje za izbor se prikazuje tek na klik
  protected readonly slike = new FormControl<SlikaOdgovor[]>([], { nonNullable: true });
  protected readonly slikeOtvorene = signal(false);

  protected adresa(putanja: string): string {
    return ADRESA_SERVERA + putanja;
  }

  //Uvecan prikaz fotografije; strelicama se listaju ostale fotografije istog komentara
  protected otvoriSliku(indeks: number): void {
    this.dialog.open<PregledSlike, PodaciPregledaSlike>(PregledSlike, {
      data: {
        slike: this.komentar().fotografije.map((f) => this.adresa(f.url)),
        indeks,
        opis: `Fotografija uz komentar korisnika ${this.komentar().autor}`,
      },
      maxWidth: '95vw',
      autoFocus: false,
    });
  }

  protected otvoriOdgovor(): void {
    this.otvori('odgovor', '');
  }

  protected otvoriIzmenu(): void {
    this.otvori('izmena', this.komentar().tekst);
  }

  protected prebaciOdgovore(): void {
    this.odgovoriOtvoreni.update((otvoreni) => !otvoreni);
  }

  protected greskaSlike(): void {
    this.slikaNijeUcitana.set(true);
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
        ? this.komentarService.dodaj(this.receptId(), {
            tekst,
            roditeljId: this.komentar().id,
            fotografijeIds: this.slike.value.map((slika) => slika.id),
          })
        : this.komentarService.izmeni(this.komentar().id, { tekst });

    this.slanje.set(true);
    this.greska.set(null);
    poziv.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.slanje.set(false);
        //Posle odgovora se odgovori otvaraju, da korisnik odmah vidi svoj odgovor
        if (this.rezim() === 'odgovor') {
          this.odgovoriOtvoreni.set(true);
        }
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
    this.otvoriPrijavu({
      naslov: 'Prijava komentara',
      opis: `Komentar korisnika ${this.komentar().autor}`,
      komentarId: this.komentar().id,
    });
  }

  protected prijaviFotografiju(fotografija: SlikaOdgovor): void {
    this.otvoriPrijavu({
      naslov: 'Prijava fotografije',
      opis: `Fotografija uz komentar korisnika ${this.komentar().autor}`,
      slika: this.adresa(fotografija.url),
      fotografijaId: fotografija.id,
    });
  }

  //Dijalog salje prijavu; posle uspesnog slanja korisnik dobija potvrdu
  private otvoriPrijavu(podaci: PodaciDijalogaPrijave): void {
    this.dialog
      .open<DijalogPrijave, PodaciDijalogaPrijave, boolean>(DijalogPrijave, {
        data: podaci,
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
    this.slike.reset([]);
    this.slikeOtvorene.set(false);
    this.greska.set(null);
    this.rezim.set(rezim);
  }
}
