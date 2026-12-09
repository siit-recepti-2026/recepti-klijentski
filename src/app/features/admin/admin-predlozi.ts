import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit, Component, DestroyRef, ElementRef, Injector, OnChanges, SimpleChanges, ViewChild, afterNextRender,
  computed, inject, input, output, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { MatPaginator, MatPaginatorIntl } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { finalize } from 'rxjs';
import { environment } from '../../../environments/environment';
import { StavkaPregleda } from './admin-pregled.service';

type Status = 'NA_CEKANJU' | 'PRIHVACEN' | 'ODBIJEN';
type Odluka = 'PRIHVATI' | 'ODBIJ' | 'PREDLOZI_DRUGU';

interface Predlog {
  id: number;
  element: string;
  predlozeniNaziv: string;
  objasnjenje: string | null;
  podnosilac: string;
  datumPodnosenja: string;
  status: Status;
  usvojenaKategorija: string | null;
  odgovorAdministratora: string | null;
}

@Component({
  selector: 'app-admin-predlozi',
  standalone: false,
  templateUrl: './admin-predlozi.html',
  styleUrl: './admin-predlozi.scss',
  providers: [MatPaginatorIntl],
})
export class AdminPredlozi implements AfterViewInit, OnChanges {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly url = `${environment.apiUrl}/admin/predlozi-kategorija`;

  readonly kategorije = input.required<StavkaPregleda[]>();
  readonly povezanPredlog = input<number | null>(null);
  readonly kategorijePromenjene = output<void>();

  @ViewChild(MatSort) private sortiranje!: MatSort;
  @ViewChild(MatPaginator) private stranice!: MatPaginator;
  @ViewChild('detalji') private detalji?: ElementRef<HTMLElement>;

  protected readonly kolone = ['element', 'predlozeniNaziv', 'podnosilac', 'datumPodnosenja', 'status', 'akcije'];
  protected readonly predlozi = new MatTableDataSource<Predlog>();
  protected readonly otvoren = signal<Predlog | null>(null);
  protected readonly ucitavanje = signal(true);
  protected readonly slanje = signal(false);
  protected readonly greskaUcitavanja = signal(false);
  protected readonly greskaLinka = signal(false);
  protected readonly greskaOdluke = signal('');
  protected readonly sacuvano = signal(false);
  protected readonly alternativneKategorije = computed(() => {
    const predlozeni = this.otvoren()?.predlozeniNaziv.toLocaleLowerCase('sr-Latn');
    return this.kategorije().filter(
      (k) => k.aktivan && k.naziv.toLocaleLowerCase('sr-Latn') !== predlozeni,
    );
  });
  protected readonly forma = inject(FormBuilder).nonNullable.group({
    odluka: ['PRIHVATI' as Odluka],
    kategorijaId: [null as number | null],
    odgovor: ['', Validators.maxLength(500)],
  });

  constructor() {
    const paginator = inject(MatPaginatorIntl);
    paginator.itemsPerPageLabel = 'Predloga po strani';
    paginator.nextPageLabel = 'Sledeća strana';
    paginator.previousPageLabel = 'Prethodna strana';
    this.predlozi.filterPredicate = (predlog, upit) =>
      [predlog.element, predlog.predlozeniNaziv, predlog.podnosilac, predlog.objasnjenje,
        this.statusTekst(predlog), predlog.usvojenaKategorija]
        .join(' ').toLocaleLowerCase('sr-Latn').includes(upit);
    this.ucitaj();
  }

  ngAfterViewInit(): void {
    this.predlozi.sort = this.sortiranje;
    this.predlozi.paginator = this.stranice;
  }

  ngOnChanges(promene: SimpleChanges): void {
    if (promene['povezanPredlog'] && !this.ucitavanje() && !this.greskaUcitavanja()) {
      this.otvoriPovezanPredlog();
    }
  }

  protected ucitaj(): void {
    this.ucitavanje.set(true);
    this.greskaUcitavanja.set(false);
    this.http.get<Predlog[]>(this.url)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.ucitavanje.set(false)))
      .subscribe({
        next: (predlozi) => {
          this.predlozi.data = predlozi;
          this.otvoriPovezanPredlog();
        },
        error: () => this.greskaUcitavanja.set(true),
      });
  }

  protected pretrazi(upit: string): void {
    this.predlozi.filter = upit.trim().toLocaleLowerCase('sr-Latn');
    this.stranice.firstPage();
  }

  protected otvori(predlog: Predlog): void {
    this.greskaLinka.set(false);
    this.otvoren.set(predlog);
    this.greskaOdluke.set('');
    this.sacuvano.set(false);
    this.forma.reset();
  }

  private otvoriPovezanPredlog(): void {
    const id = this.povezanPredlog();
    this.greskaLinka.set(false);
    if (id === null || this.otvoren()?.id === id) return;

    const predlog = this.predlozi.data.find((p) => p.id === id);
    if (!predlog) {
      this.otvoren.set(null);
      this.greskaLinka.set(true);
      return;
    }
    this.otvori(predlog);
    afterNextRender(() => {
      this.detalji?.nativeElement.focus();
      this.detalji?.nativeElement.scrollIntoView?.({ block: 'nearest' });
    }, { injector: this.injector });
  }

  protected statusTekst(predlog: Predlog): string {
    if (predlog.status === 'NA_CEKANJU') return 'Na čekanju';
    if (predlog.status === 'PRIHVACEN') return 'Prihvaćen';
    return predlog.usvojenaKategorija ? 'Predložena druga kategorija' : 'Odbijen';
  }

  protected odluci(predlog: Predlog): void {
    const { odluka, kategorijaId, odgovor } = this.forma.getRawValue();
    if (this.slanje() || this.forma.invalid || (odluka === 'PREDLOZI_DRUGU' && !kategorijaId)) return;

    this.slanje.set(true);
    this.greskaOdluke.set('');
    this.forma.disable();
    this.http.post<Predlog>(`${this.url}/${predlog.id}/odluka`, {
      odluka,
      kategorijaId: odluka === 'PREDLOZI_DRUGU' ? kategorijaId : null,
      odgovor: odgovor.trim() || null,
    }).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => {
      this.slanje.set(false);
      this.forma.enable();
    })).subscribe({
      next: (izmenjeni) => {
        this.predlozi.data = this.predlozi.data.map((p) => p.id === izmenjeni.id ? izmenjeni : p);
        this.otvoren.set(izmenjeni);
        this.sacuvano.set(true);
        if (odluka === 'PRIHVATI') this.kategorijePromenjene.emit();
      },
      error: (greska: HttpErrorResponse) => {
        this.greskaOdluke.set(greska.error?.poruka || 'Odluka nije sačuvana. Pokušaj ponovo.');
        if (greska.status === 409 && greska.error?.greske?.odluka) {
          this.otvoren.set(null);
          this.ucitaj();
        }
      },
    });
  }
}
