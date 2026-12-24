import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap } from '@angular/router';

import {
  AdminPregled,
  AdminPregledService,
  StavkaPregleda,
  VrstaListe,
} from './admin-pregled.service';

//Id predloga ili prijave iz linka u notifikaciji (?predlog=5, ?prijava=5); null ako ga nema ili nije ispravan
function idIzAdrese(parametri: ParamMap, ime: string): number | null {
  const id = Number(parametri.get(ime));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

@Component({
  selector: 'app-admin',
  standalone: false,
  styleUrl: './admin.scss',
  templateUrl: './admin.html',
})
export class Admin implements OnInit {
  private readonly service = inject(AdminPregledService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);

  protected readonly pregled = signal<AdminPregled | null>(null);
  protected readonly greska = signal('');
  protected readonly izabraniTab = signal(0);
  protected readonly povezanPredlog = signal<number | null>(null);
  protected readonly povezanaPrijava = signal<number | null>(null);
  protected readonly tabele: { kljuc: VrstaListe; naslov: string }[] = [
    { kljuc: 'tipoviJela', naslov: 'Tipovi jela' },
    { kljuc: 'tipoviObroka', naslov: 'Tipovi obroka' },
    { kljuc: 'tipoviIshrane', naslov: 'Tipovi ishrane' },
    { kljuc: 'kategorijeNamirnica', naslov: 'Kategorije namirnica' },
    { kljuc: 'alergeni', naslov: 'Alergeni' },
  ];

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((parametri) => {
      const predlog = idIzAdrese(parametri, 'predlog');
      const prijava = idIzAdrese(parametri, 'prijava');
      this.povezanPredlog.set(predlog);
      this.povezanaPrijava.set(prijava);
      //Tabovi "Predlozi kategorija" i "Prijave" su odmah iza tabela sa listama
      if (predlog !== null) this.izabraniTab.set(this.tabele.length);
      if (prijava !== null) this.izabraniTab.set(this.tabele.length + 1);
    });
    this.ucitaj();
  }

  protected sacuvajUPrikaz(vrsta: VrstaListe, stavka: StavkaPregleda): void {
    this.pregled.update((pregled) => {
      if (!pregled) {
        return pregled;
      }

      const lista = pregled[vrsta];
      const stavke = lista.some((postojeca) => postojeca.id === stavka.id)
        ? lista.map((postojeca) => (postojeca.id === stavka.id ? stavka : postojeca))
        : [...lista, stavka];
      return { ...pregled, [vrsta]: stavke };
    });
  }

  protected ucitaj(): void {
    this.greska.set('');
    this.service
      .pregled()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (pregled) => this.pregled.set(pregled),
        error: () => this.greska.set('Pregled trenutno nije dostupan.'),
      });
  }
}
