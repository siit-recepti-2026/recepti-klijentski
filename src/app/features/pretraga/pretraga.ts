import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { PageEvent } from '@angular/material/paginator';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { catchError, debounceTime, filter, map, of, switchMap, tap } from 'rxjs';
import {
  NAZIVI_TIPOVA_PRIPREME,
  ReceptKarticaOdgovor,
  TipPripreme,
} from '../../core/models/recept.models';
import { Strana } from '../../core/models/strana.models';
import {
  Filteri,
  PRAZNI_FILTERI,
  PretragaService,
  UsloviPretrage,
  brojAktivnihFiltera,
} from '../../core/services/pretraga.service';

const PODRAZUMEVANA_VELICINA = 12;
const VELICINE_STRANE = [12, 24, 48];

//Id-jevi iz ponovljenog parametra (?tipJela=1&tipJela=3); neispravne vrednosti se preskacu
function idjevi(parametri: ParamMap, ime: string): number[] {
  return parametri
    .getAll(ime)
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
}

//Broj veci ili jednak 0, ili null ako ga nema ili nije ispravan
function vreme(parametri: ParamMap, ime: string): number | null {
  const tekst = parametri.get(ime);
  const broj = Number(tekst);
  return tekst !== null && tekst !== '' && Number.isFinite(broj) && broj >= 0 ? broj : null;
}

//Uslovi pretrage citaju se iz adrese (/pretraga?naziv=pica&tipJela=2&strana=2), pa rade "nazad" i deljenje linka.
//Strana je u adresi od 1, kao sto je korisnik vidi, a serveru se salje od 0.
function usloviIzAdrese(parametri: ParamMap): UsloviPretrage {
  const strana = Number(parametri.get('strana'));
  const velicina = Number(parametri.get('velicina'));
  return {
    naziv: parametri.get('naziv')?.trim() ?? '',
    tipJela: idjevi(parametri, 'tipJela'),
    tipObroka: idjevi(parametri, 'tipObroka'),
    tipIshrane: idjevi(parametri, 'tipIshrane'),
    tipPripreme: parametri
      .getAll('tipPripreme')
      .filter((tip): tip is TipPripreme => tip in NAZIVI_TIPOVA_PRIPREME),
    vremeOd: vreme(parametri, 'vremeOd'),
    vremeDo: vreme(parametri, 'vremeDo'),
    jedinica: parametri.get('jedinica') === 'h' ? 'h' : 'min',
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
  //Filteri iz adrese (S2-02); komponenta sa filterima ih prikazuje i javlja promene
  protected readonly filteri = signal<Filteri>(PRAZNI_FILTERI);
  protected readonly imaFiltera = computed(() => brojAktivnihFiltera(this.filteri()) > 0);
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
          this.filteri.set({
            tipJela: uslovi.tipJela,
            tipObroka: uslovi.tipObroka,
            tipIshrane: uslovi.tipIshrane,
            tipPripreme: uslovi.tipPripreme,
            vremeOd: uslovi.vremeOd,
            vremeDo: uslovi.vremeDo,
            jedinica: uslovi.jedinica,
          });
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

  //Novi filteri idu u adresu; prazne liste i vreme se brisu iz adrese, a pretraga krece od prve strane
  protected promeniFiltere(filteri: Filteri): void {
    const imaVreme = filteri.vremeOd !== null || filteri.vremeDo !== null;
    this.promeniAdresu(
      {
        tipJela: filteri.tipJela.length ? filteri.tipJela : null,
        tipObroka: filteri.tipObroka.length ? filteri.tipObroka : null,
        tipIshrane: filteri.tipIshrane.length ? filteri.tipIshrane : null,
        tipPripreme: filteri.tipPripreme.length ? filteri.tipPripreme : null,
        vremeOd: filteri.vremeOd,
        vremeDo: filteri.vremeDo,
        jedinica: imaVreme && filteri.jedinica === 'h' ? 'h' : null,
        strana: null,
      },
      true,
    );
  }

  protected ponistiSve(): void {
    this.naziv.setValue('', { emitEvent: false });
    this.router.navigate([], { relativeTo: this.route, replaceUrl: true });
  }

  protected promeniStranu(dogadjaj: PageEvent): void {
    this.promeniAdresu({
      strana: dogadjaj.pageIndex > 0 ? dogadjaj.pageIndex + 1 : null,
      velicina: dogadjaj.pageSize !== PODRAZUMEVANA_VELICINA ? dogadjaj.pageSize : null,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  //null brise parametar iz adrese; kucanje ne pravi novi korak u istoriji, a promena strane pravi
  private promeniAdresu(
    parametri: Record<string, string | number | (string | number)[] | null>,
    zameni = false,
  ): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: parametri,
      queryParamsHandling: 'merge',
      replaceUrl: zameni,
    });
  }
}
