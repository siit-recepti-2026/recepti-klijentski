import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginatorIntl, PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  distinctUntilChanged,
  filter,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { ReceptKarticaOdgovor } from '../../../core/models/recept.models';
import { Strana } from '../../../core/models/strana.models';
import { ProfilService } from '../../../core/services/profil.service';
import { ReceptService } from '../../../core/services/recept.service';
import {
  DijalogPotvrde,
  PodaciDijalogaPotvrde,
} from '../../../shared/dijalog-potvrde/dijalog-potvrde';

function paginatorNaSrpskom(): MatPaginatorIntl {
  const paginator = new MatPaginatorIntl();
  paginator.nextPageLabel = 'Sledeća strana';
  paginator.previousPageLabel = 'Prethodna strana';
  paginator.getRangeLabel = (strana, velicina, ukupno) =>
    `${strana * velicina + 1}–${Math.min((strana + 1) * velicina, ukupno)} od ${ukupno}`;
  return paginator;
}

//Recepti korisnika na njegovom profilu (S1-11); na svom profilu mogu i da se izmene i obrisu.
//Strana je u adresi (/profil/marko?strana=2), pa "nazad" sa recepta vraca na istu stranu.
@Component({
  selector: 'app-recepti-profila',
  standalone: false,
  templateUrl: './recepti-profila.html',
  styleUrl: './recepti-profila.scss',
  providers: [{ provide: MatPaginatorIntl, useFactory: paginatorNaSrpskom }],
})
export class ReceptiProfila {
  private readonly profilService = inject(ProfilService);
  private readonly receptService = inject(ReceptService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly korisnickoIme = input.required<string>();
  readonly mojProfil = input(false);
  readonly ukupno = output<number>();

  protected readonly recepti = signal<Strana<ReceptKarticaOdgovor> | null>(null);
  protected readonly ucitavanje = signal(true);
  protected readonly greska = signal(false);
  protected readonly brisanje = signal(false);

  private readonly osvezi = new BehaviorSubject<void>(undefined);

  constructor() {
    const strana = this.route.queryParamMap.pipe(
      map((parametri) => Number(parametri.get('strana'))),
      map((broj) => (Number.isSafeInteger(broj) && broj > 1 ? broj - 1 : 0)),
      distinctUntilChanged(),
    );
    combineLatest([toObservable(this.korisnickoIme), strana, this.osvezi])
      .pipe(
        tap(() => {
          this.ucitavanje.set(true);
          this.greska.set(false);
        }),
        switchMap(([korisnickoIme, broj]) =>
          this.profilService.recepti(korisnickoIme, broj).pipe(
            catchError(() => {
              this.greska.set(true);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((recepti) => {
        this.brisanje.set(false);
        if (recepti) {
          this.ukupno.emit(recepti.ukupno);
          //Strana ostane prazna kad se obrise poslednji recept na njoj, pa se prelazi na poslednju postojecu
          if (recepti.sadrzaj.length === 0 && recepti.ukupno > 0) {
            this.otvoriStranu(recepti.ukupnoStrana, true);
            return;
          }
        }
        this.recepti.set(recepti);
        this.ucitavanje.set(false);
      });
  }

  protected pokusajPonovo(): void {
    this.osvezi.next();
  }

  protected promeniStranu(dogadjaj: PageEvent): void {
    this.otvoriStranu(dogadjaj.pageIndex + 1);
    this.element.nativeElement.scrollIntoView({ behavior: 'smooth' });
  }

  protected obrisi(recept: ReceptKarticaOdgovor): void {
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
        tap(() => this.brisanje.set(true)),
        switchMap(() => this.receptService.obrisi(recept.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.snackBar.open('Recept je obrisan.', 'U redu', { duration: 5000 });
          this.osvezi.next();
        },
        error: (greska: HttpErrorResponse) => {
          const vecObrisan = greska.status === 404;
          this.snackBar.open(
            vecObrisan ? 'Recept je već obrisan.' : 'Brisanje nije uspelo. Pokušajte ponovo.',
            'U redu',
            { duration: 5000 },
          );
          if (vecObrisan) {
            this.osvezi.next();
          } else {
            this.brisanje.set(false);
          }
        },
      });
  }

  //U adresi se strane broje od 1, a prva se ne pise
  private otvoriStranu(broj: number, zameni = false): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { strana: broj > 1 ? broj : null },
      queryParamsHandling: 'merge',
      replaceUrl: zameni,
    });
  }
}
