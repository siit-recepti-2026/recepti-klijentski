import {
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, filter, map, of, switchMap, tap } from 'rxjs';
import { NAZIVI_JEDINICA } from '../../../core/models/namirnica.models';
import { LokacijaOdgovor, SlikaOdgovor } from '../../../core/models/profil.models';
import {
  KorakOdgovor,
  NAZIVI_TIPOVA_PRIPREME,
  ReceptDetaljiOdgovor,
  SastojakOdgovor,
} from '../../../core/models/recept.models';
import { ReceptService } from '../../../core/services/recept.service';
import { ADRESA_SERVERA } from '../../../core/services/slika.service';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../../core/services/auth.service';
import { DijalogPrijave, PodaciDijalogaPrijave } from '../dijalog-prijave/dijalog-prijave';
import {
  DijalogPotvrde,
  PodaciDijalogaPotvrde,
} from '../../../shared/dijalog-potvrde/dijalog-potvrde';
import { OcenaOdgovor } from '../../../core/models/ocena.models';

type Stanje = 'ucitavanje' | 'prikaz' | 'ne-postoji' | 'greska';

const BROJ = new Intl.NumberFormat('sr-Latn-RS', { maximumFractionDigits: 2 });
const DATUM = new Intl.DateTimeFormat('sr-Latn-RS', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

//Stranica recepta (/recepti/5): svi podaci, sastojci sa kolicinama i koraci pripreme.
//Dostupna je i bez prijave, kao i pocetna strana sa koje se do nje dolazi.
@Component({
  selector: 'app-detalji-recepta',
  standalone: false,
  templateUrl: './detalji-recepta.html',
  styleUrl: './detalji-recepta.scss',
})
export class DetaljiRecepta {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly receptService = inject(ReceptService);
  private readonly naslov = inject(Title);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  //Prijava sadrzaja je samo za prijavljene korisnike (S2-11)
  protected readonly prijavljen = this.authService.prijavljen;

  protected readonly stanje = signal<Stanje>('ucitavanje');
  protected readonly recept = signal<ReceptDetaljiOdgovor | null>(null);
  protected readonly glavnaNijeUcitana = signal(false);
  protected readonly brisanjeUToku = signal(false);

  //Izmena i brisanje recepta su dostupni samo autoru (S1-16, S1-17); server to proverava i sam
  protected readonly mojRecept = computed(() => {
    const r = this.recept();
    return r !== null && this.authService.korisnickoIme() === r.autor;
  });

  //Fotografija do koje se stranica spusta kad se dolazi sa prijave (/recepti/5?fotografija=12) (S2-13)
  protected readonly istaknutaFotografija = toSignal(
    this.route.queryParamMap.pipe(map((parametri) => Number(parametri.get('fotografija')) || null)),
    { initialValue: null },
  );

  protected readonly glavnaFotografija = computed(() => {
    const putanja = this.recept()?.glavnaFotografija.url;
    return putanja && !this.glavnaNijeUcitana() ? this.adresa(putanja) : null;
  });

  protected readonly tipovi = computed(() => {
    const r = this.recept();
    return r ? [r.tipJela, ...r.tipoviObroka, ...r.tipoviIshrane] : [];
  });

  protected readonly ocena = computed(() => {
    const r = this.recept();
    if (!r || r.brojOcena === 0) {
      return 'Bez ocena';
    }
    const rec = jeDvaDoCetiri(r.brojOcena) ? 'ocene' : 'ocena';
    return `${r.prosecnaOcena.toFixed(1).replace('.', ',')} (${r.brojOcena} ${rec})`;
  });

  protected readonly vreme = computed(() => trajanje(this.recept()?.ukupnoVremePripremeMin ?? 0));

  //Posle ocenjivanja se prosek i broj ocena osvezavaju bez ponovnog ucitavanja recepta (S2-08)
  protected azurirajOcenu(ocena: OcenaOdgovor): void {
    this.recept.update(
      (r) => r && { ...r, prosecnaOcena: ocena.prosecnaOcena, brojOcena: ocena.brojOcena },
    );
  }

  protected readonly porcije = computed(() => {
    const broj = this.recept()?.brojPorcija ?? 0;
    return `${broj} ${jeDvaDoCetiri(broj) ? 'porcije' : 'porcija'}`;
  });

  protected readonly datumObjave = computed(() => {
    const datum = this.recept()?.datumObjave;
    return datum ? DATUM.format(new Date(datum)) : '';
  });

  protected readonly imaBrendiranih = computed(
    () => this.recept()?.sastojci.some((s) => s.vrsta === 'BRENDIRANA') ?? false,
  );

  //Video moze biti link (YouTube...) ili fajl otpremljen na nas server
  protected readonly video = computed(() => {
    const url = this.recept()?.videoUrl;
    if (!url) {
      return null;
    }
    return /^https?:\/\//.test(url) ? url : this.adresa(url);
  });

  constructor() {
    //Kad je recept prikazan, istaknuta fotografija se spusta na sredinu ekrana
    const injector = inject(Injector);
    effect(() => {
      const id = this.istaknutaFotografija();
      if (id !== null && this.recept()) {
        afterNextRender(
          () =>
            document
              .getElementById(`fotografija-${id}`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
          { injector },
        );
      }
    });
    //switchMap: prelazak sa jednog recepta na drugi otkazuje prethodni zahtev
    this.route.paramMap
      .pipe(
        map((parametri) => Number(parametri.get('id'))),
        tap(() => {
          this.stanje.set('ucitavanje');
          this.glavnaNijeUcitana.set(false);
        }),
        switchMap((id) => {
          //Adresa kao /recepti/abc ne moze biti recept, pa se server ni ne pita
          if (!Number.isInteger(id) || id <= 0) {
            return of({ recept: null, status: 404 });
          }
          return this.receptService.detalji(id).pipe(
            map((recept) => ({ recept, status: 200 })),
            catchError((greska: HttpErrorResponse) => of({ recept: null, status: greska.status })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ recept, status }) => {
        this.recept.set(recept);
        if (recept) {
          this.stanje.set('prikaz');
          this.naslov.setTitle(`${recept.naziv} | Recepti`);
        } else {
          this.stanje.set(status === 404 ? 'ne-postoji' : 'greska');
          if (status === 404) {
            this.naslov.setTitle('Recept ne postoji | Recepti');
          }
        }
      });
  }

  protected prijaviRecept(recept: ReceptDetaljiOdgovor): void {
    this.prijavi({ naslov: 'Prijava recepta', opis: recept.naziv, receptId: recept.id });
  }

  protected prijaviFotografiju(fotografija: SlikaOdgovor): void {
    this.prijavi({
      naslov: 'Prijava fotografije',
      opis: `Fotografija iz recepta „${this.recept()?.naziv}“`,
      slika: this.adresa(fotografija.url),
      fotografijaId: fotografija.id,
    });
  }

  //Posle potvrde recept se logicki brise, a autor se vraca na svoj profil (S1-17)
  protected obrisiRecept(recept: ReceptDetaljiOdgovor): void {
    this.dialog
      .open<DijalogPotvrde, PodaciDijalogaPotvrde, boolean>(DijalogPotvrde, {
        data: {
          naslov: 'Brisanje recepta',
          poruka: `Obrisati recept „${recept.naziv}“? Recept više neće biti vidljiv u aplikaciji.`,
          tekstPotvrde: 'Obriši',
        },
      })
      .afterClosed()
      .pipe(
        filter((potvrdjeno) => potvrdjeno === true),
        tap(() => this.brisanjeUToku.set(true)),
        switchMap(() => this.receptService.obrisi(recept.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.snackBar.open('Recept je obrisan.', 'U redu', { duration: 5000 });
          this.router.navigate(['/profil', recept.autor]);
        },
        error: (greska: HttpErrorResponse) => {
          this.brisanjeUToku.set(false);
          const poruka =
            greska.status === 404
              ? 'Recept ne postoji ili je već obrisan.'
              : 'Brisanje nije uspelo. Pokušajte ponovo.';
          this.snackBar.open(poruka, 'U redu', { duration: 5000 });
        },
      });
  }

  //Dijalog salje prijavu; posle uspesnog slanja korisnik dobija potvrdu
  private prijavi(podaci: PodaciDijalogaPrijave): void {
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

  protected adresa(putanja: string): string {
    return ADRESA_SERVERA + putanja;
  }

  //"500 g", "3 kom" ili "po ukusu" kad kolicina nije navedena
  protected kolicina(sastojak: SastojakOdgovor): string {
    if (sastojak.kolicina === null) {
      return 'po ukusu';
    }
    const jedinica = sastojak.mernaJedinica ? NAZIVI_JEDINICA[sastojak.mernaJedinica] : '';
    return `${BROJ.format(sastojak.kolicina)} ${jedinica}`.trim();
  }

  protected tipPripreme(korak: KorakOdgovor): string {
    return NAZIVI_TIPOVA_PRIPREME[korak.tipPripreme];
  }

  protected trajanje(minuti: number): string {
    return trajanje(minuti);
  }

  //"Novi Sad, Vojvodina, Srbija"; region i grad nisu obavezni
  protected lokacija(l: LokacijaOdgovor): string {
    return [l.grad, l.region, l.drzava].filter(Boolean).join(', ');
  }
}

function trajanje(minuti: number): string {
  const sati = Math.floor(minuti / 60);
  const ostatak = minuti % 60;
  if (sati === 0) {
    return `${ostatak} min`;
  }
  return ostatak === 0 ? `${sati} h` : `${sati} h ${ostatak} min`;
}

//Za padez posle broja: 2, 3, 4, 22... porcije, a 1, 5, 12, 13, 14... porcija
function jeDvaDoCetiri(broj: number): boolean {
  const poslednjaCifra = broj % 10;
  const poslednjeDve = broj % 100;
  return poslednjaCifra >= 2 && poslednjaCifra <= 4 && (poslednjeDve < 12 || poslednjeDve > 14);
}
