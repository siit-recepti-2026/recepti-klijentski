import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ReceptKarticaOdgovor } from '../../core/models/recept.models';
import { AuthService } from '../../core/services/auth.service';
import { ReceptService } from '../../core/services/recept.service';


type Prikaz = 'popularni' | 'najnoviji' | 'moguZaPripremu';

//Tekstovi za svaki prikaz: naslov, opis ispod naslova i poruka kad nema recepata
const TEKSTOVI: Record<Prikaz, { naslov: string; opis: string; prazno: string }> = {
  popularni: {
    naslov: 'Popularni recepti',
    opis: 'Najbolje ocenjeni recepti u poslednjih mesec dana',
    prazno: 'U poslednjih mesec dana nijedan recept nije ocenjen.',
  },
  najnoviji: {
    naslov: 'Najnoviji recepti',
    opis: 'Poslednji objavljeni recepti',
    prazno: 'Još nema objavljenih recepata.',
  },
  moguZaPripremu: {
    naslov: 'Mogu da pripremim',
    opis: 'Recepti za koje imaš sve namirnice u svojoj evidenciji',
    prazno: 'Ni za jedan recept nemaš sve namirnice u evidenciji.',
  },
};

//Pocetna strana: popularni (podrazumevano), najnoviji i, za prijavljene, recepti koje mogu da pripremim
@Component({
  selector: 'app-pocetna',
  standalone: false,
  styleUrl: './pocetna.scss',
  templateUrl: './pocetna.html',
})
export class Pocetna {
  private readonly receptService = inject(ReceptService);
  protected readonly prijavljen = inject(AuthService).prijavljen;

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  //Prikaz se cuva u adresi (/pocetna?prikaz=najnoviji), pa se posle povratka sa recepta otvara isti prikaz
  protected readonly prikaz = signal<Prikaz>(this.prikazIzAdrese());
  protected readonly recepti = signal<ReceptKarticaOdgovor[]>([]);
  protected readonly ucitavanje = signal(true);
  protected readonly greska = signal(false);
  protected readonly tekstovi = TEKSTOVI;

  private zahtev?: Subscription;
  //Vec ucitani prikazi, pa je povratak na njih trenutan, bez novog zahteva serveru
  private readonly ucitano = new Map<Prikaz, ReceptKarticaOdgovor[]>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.zahtev?.unsubscribe());
    this.ucitaj();
  }

  protected promeniPrikaz(prikaz: Prikaz): void {
    if (prikaz === this.prikaz()) {
      return;
    }
    this.prikaz.set(prikaz);
    //replaceUrl: promena prikaza ne pravi novi korak u istoriji, pa "nazad" i dalje vodi sa pocetne
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { prikaz: prikaz === 'popularni' ? null : prikaz },
      replaceUrl: true,
    });

    const sacuvani = this.ucitano.get(prikaz);
    if (sacuvani) {
      this.zahtev?.unsubscribe();
      this.recepti.set(sacuvani);
      this.greska.set(false);
      this.ucitavanje.set(false);
    } else {
      this.ucitaj();
    }
  }

  protected ucitaj(): void {
    //Odgovor na prethodni zahtev vise nije potreban, pa ne sme da prepise novi prikaz
    this.zahtev?.unsubscribe();
    this.ucitavanje.set(true);
    this.greska.set(false);

    const prikaz = this.prikaz();
    this.zahtev = this.zahtevZa(prikaz).subscribe({
      next: (recepti) => {
        this.ucitano.set(prikaz, recepti);
        this.recepti.set(recepti);
        this.ucitavanje.set(false);
      },
      error: () => {
        this.recepti.set([]);
        this.greska.set(true);
        this.ucitavanje.set(false);
      },
    });
  }

  //Nepoznata vrednost, ili "mogu da pripremim" za neprijavljenog, vraca podrazumevani prikaz
  private prikazIzAdrese(): Prikaz {
    const prikaz = this.route.snapshot.queryParamMap.get('prikaz');
    if (prikaz === 'najnoviji' || (prikaz === 'moguZaPripremu' && this.prijavljen())) {
      return prikaz;
    }
    return 'popularni';
  }

  private zahtevZa(prikaz: Prikaz): Observable<ReceptKarticaOdgovor[]> {
    switch (prikaz) {
      case 'popularni':
        return this.receptService.popularni();
      case 'najnoviji':
        return this.receptService.najnoviji();
      case 'moguZaPripremu':
        return this.receptService.moguZaPripremu();
    }
  }
}
