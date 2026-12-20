import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { PageEvent } from '@angular/material/paginator';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { catchError, debounceTime, filter, map, of, switchMap, tap } from 'rxjs';
import { ReceptKarticaOdgovor } from '../../core/models/recept.models';
import { Strana } from '../../core/models/strana.models';
import { PretragaService, UsloviPretrage } from '../../core/services/pretraga.service';

const PODRAZUMEVANA_VELICINA = 12;
const VELICINE_STRANE = [12, 24, 48];

//Uslovi pretrage citaju se iz adrese (/pretraga?naziv=pica&strana=2), pa rade "nazad" i deljenje linka.
//Strana je u adresi od 1, kao sto je korisnik vidi, a serveru se salje od 0.
function usloviIzAdrese(parametri: ParamMap): UsloviPretrage {
  const strana = Number(parametri.get('strana'));
  const velicina = Number(parametri.get('velicina'));
  return {
    naziv: parametri.get('naziv')?.trim() ?? '',
    strana: Number.isInteger(strana) && strana > 1 ? strana - 1 : 0,
    velicina: VELICINE_STRANE.includes(velicina) ? velicina : PODRAZUMEVANA_VELICINA,
  };
}

//Pretraga recepata po nazivu sa paginacijom (S2-01); radi i bez prijave
@Component({
  selector: 'app-pretraga',
  standalone: false,
  templateUrl: './pretraga.html',
  styleUrl: './pretraga.scss',
})
export class Pretraga {
  private readonly pretragaService = inject(PretragaService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly velicineStrane = VELICINE_STRANE;
  protected readonly naziv = new FormControl('', { nonNullable: true });
  protected readonly rezultat = signal<Strana<ReceptKarticaOdgovor> | null>(null);
  protected readonly trazeniNaziv = signal('');
  protected readonly ucitavanje = signal(true);
  protected readonly greska = signal(false);

  constructor() {
    //Svaka promena adrese pokrece novu pretragu; switchMap prekida prethodni zahtev ako jos traje
    this.route.queryParamMap
      .pipe(
        map(usloviIzAdrese),
        tap((uslovi) => {
          //Polje se menja samo kad adresa trazi drugi tekst (npr. "nazad" ili link), a ne dok korisnik kuca:
          //inace bi razmak koji je upravo ukucao ("pileca ") nestao, jer je u adresi tekst bez razmaka
          if (this.naziv.value.trim() !== uslovi.naziv) {
            this.naziv.setValue(uslovi.naziv, { emitEvent: false });
          }
          this.trazeniNaziv.set(uslovi.naziv);
          this.ucitavanje.set(true);
          this.greska.set(false);
        }),
        switchMap((uslovi) =>
          this.pretragaService.pretrazi(uslovi).pipe(
            catchError(() => {
              this.greska.set(true);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((rezultat) => {
        this.rezultat.set(rezultat);
        this.ucitavanje.set(false);
      });

    //Pretraga krece kad korisnik zastane sa kucanjem (300 ms), a ne posle svakog slova
    this.naziv.valueChanges
      .pipe(
        map((tekst) => tekst.trim()),
        debounceTime(300),
        //Poredi se sa pretragom iz adrese, a ne sa prethodno ukucanim tekstom: posle klika na "Pretraga"
        //u meniju adresa je prazna, pa ponovo ukucano "pica" mora opet da pokrene pretragu
        filter((tekst) => tekst !== this.trazeniNaziv()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((tekst) => this.promeniAdresu({ naziv: tekst || null, strana: null }, true));
  }

  //"1 recept", "3 recepta", "12 recepata"
  protected opisBroja(broj: number): string {
    const desetice = broj % 100;
    const jedinice = broj % 10;
    if (jedinice === 1 && desetice !== 11) {
      return `Pronađen je ${broj} recept`;
    }
    const rec =
      jedinice >= 2 && jedinice <= 4 && (desetice < 12 || desetice > 14) ? 'recepta' : 'recepata';
    return `Pronađeno je ${broj} ${rec}`;
  }

  protected obrisiNaziv(): void {
    this.naziv.setValue('');
  }

  protected promeniStranu(dogadjaj: PageEvent): void {
    this.promeniAdresu({
      strana: dogadjaj.pageIndex > 0 ? dogadjaj.pageIndex + 1 : null,
      velicina: dogadjaj.pageSize !== PODRAZUMEVANA_VELICINA ? dogadjaj.pageSize : null,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  //null brise parametar iz adrese; kucanje ne pravi novi korak u istoriji, a promena strane pravi
  private promeniAdresu(parametri: Record<string, string | number | null>, zameni = false): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: parametri,
      queryParamsHandling: 'merge',
      replaceUrl: zameni,
    });
  }
}
