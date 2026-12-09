import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { NAZIVI_JEDINICA } from '../../../core/models/namirnica.models';
import { LokacijaOdgovor } from '../../../core/models/profil.models';
import {
  KorakOdgovor,
  NAZIVI_TIPOVA_PRIPREME,
  ReceptDetaljiOdgovor,
  SastojakOdgovor,
} from '../../../core/models/recept.models';
import { ReceptService } from '../../../core/services/recept.service';
import { ADRESA_SERVERA } from '../../../core/services/slika.service';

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
  private readonly receptService = inject(ReceptService);
  private readonly naslov = inject(Title);

  protected readonly stanje = signal<Stanje>('ucitavanje');
  protected readonly recept = signal<ReceptDetaljiOdgovor | null>(null);
  protected readonly glavnaNijeUcitana = signal(false);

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
