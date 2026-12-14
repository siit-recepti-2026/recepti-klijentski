import { HttpClient } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatPaginator, MatPaginatorIntl } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { finalize } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  NAZIVI_STATUSA,
  StatusPrijave,
  VrstaSadrzaja,
  parametriMesta,
} from '../../core/models/prijava-sadrzaja.models';
import { ADRESA_SERVERA } from '../../core/services/slika.service';

//Prijava kako je vraca GET /api/admin/prijave
export interface AdminPrijava {
  id: number;
  vrsta: VrstaSadrzaja;
  receptId: number | null;
  nazivRecepta: string | null;
  komentarId: number | null;
  komentar: string | null;
  fotografijaId: number | null;
  fotografija: string | null;
  autorSadrzaja: string | null;
  sadrzajUklonjen: boolean;
  razlog: string;
  podnosilac: string;
  datumPodnosenja: string;
  status: StatusPrijave;
  razlogOdbijanja: string | null;
  datumObrade: string | null;
}

type Prikaz = 'aktivne' | 'obradjene';

const NAZIVI_VRSTA: Record<VrstaSadrzaja, string> = {
  RECEPT: 'Recept',
  KOMENTAR: 'Komentar',
  FOTOGRAFIJA: 'Fotografija',
};

//Aktivne su prijave o kojima jos nije odluceno; prihvacene, odbijene i povucene su obradjene
function jeAktivna(prijava: AdminPrijava): boolean {
  return prijava.status === 'NOVA';
}

//Pregled prijava neprikladnog sadrzaja za administratora (S2-13).
//Sortiranje, paginacija i pretraga su na klijentu, kao u tabeli predloga kategorija.
@Component({
  selector: 'app-admin-prijave',
  standalone: false,
  templateUrl: './admin-prijave.html',
  styleUrl: './admin-prijave.scss',
  providers: [MatPaginatorIntl],
})
export class AdminPrijave implements AfterViewInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly url = `${environment.apiUrl}/admin/prijave`;

  @ViewChild(MatSort) private sortiranje!: MatSort;
  @ViewChild(MatPaginator) private stranice!: MatPaginator;

  protected readonly kolone = [
    'vrsta',
    'sadrzaj',
    'razlog',
    'podnosilac',
    'datumPodnosenja',
    'status',
    'akcije',
  ];
  protected readonly tabela = new MatTableDataSource<AdminPrijava>();
  private readonly sve = signal<AdminPrijava[]>([]);
  protected readonly prikaz = signal<Prikaz>('aktivne');
  protected readonly brojAktivnih = computed(() => this.sve().filter(jeAktivna).length);
  protected readonly otvorena = signal<AdminPrijava | null>(null);
  protected readonly ucitavanje = signal(true);
  protected readonly greska = signal(false);
  protected readonly parametriMesta = parametriMesta;

  constructor() {
    const paginator = inject(MatPaginatorIntl);
    paginator.itemsPerPageLabel = 'Prijava po strani';
    paginator.nextPageLabel = 'Sledeća strana';
    paginator.previousPageLabel = 'Prethodna strana';
    paginator.firstPageLabel = 'Prva strana';
    paginator.lastPageLabel = 'Poslednja strana';
    paginator.getRangeLabel = (strana, velicina, ukupno) =>
      ukupno === 0
        ? '0 od 0'
        : `${strana * velicina + 1}–${Math.min((strana + 1) * velicina, ukupno)} od ${ukupno}`;

    //Pretraga gleda sve sto se vidi u tabeli i u detaljima prijave
    this.tabela.filterPredicate = (prijava, upit) =>
      [
        this.vrsta(prijava),
        this.opisSadrzaja(prijava),
        prijava.razlog,
        prijava.podnosilac,
        prijava.autorSadrzaja,
        this.status(prijava),
      ]
        .join(' ')
        .toLocaleLowerCase('sr-Latn')
        .includes(upit);
    //Kolona "Sadrzaj" se sortira po opisu (naziv recepta ili tekst komentara), ostale po istoimenom polju
    this.tabela.sortingDataAccessor = (prijava, kolona) =>
      kolona === 'sadrzaj'
        ? this.opisSadrzaja(prijava).toLocaleLowerCase('sr-Latn')
        : String(prijava[kolona as keyof AdminPrijava] ?? '');

    //Tabela prikazuje samo aktivne ili samo obradjene prijave
    effect(() => {
      const aktivne = this.prikaz() === 'aktivne';
      this.tabela.data = this.sve().filter((prijava) => jeAktivna(prijava) === aktivne);
    });

    this.ucitaj();
  }

  ngAfterViewInit(): void {
    this.tabela.sort = this.sortiranje;
    this.tabela.paginator = this.stranice;
  }

  protected ucitaj(): void {
    this.ucitavanje.set(true);
    this.greska.set(false);
    this.http
      .get<AdminPrijava[]>(this.url)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.ucitavanje.set(false)),
      )
      .subscribe({
        next: (prijave) => this.sve.set(prijave),
        error: () => this.greska.set(true),
      });
  }

  protected promeniPrikaz(prikaz: Prikaz): void {
    this.prikaz.set(prikaz);
    this.otvorena.set(null);
    this.stranice.firstPage();
  }

  protected pretrazi(upit: string): void {
    this.tabela.filter = upit.trim().toLocaleLowerCase('sr-Latn');
    this.stranice.firstPage();
  }

  protected otvori(prijava: AdminPrijava): void {
    this.otvorena.set(prijava);
  }

  protected vrsta(prijava: AdminPrijava): string {
    return NAZIVI_VRSTA[prijava.vrsta];
  }

  protected status(prijava: AdminPrijava): string {
    return NAZIVI_STATUSA[prijava.status];
  }

  //Kratak opis sadrzaja za tabelu
  protected opisSadrzaja(prijava: AdminPrijava): string {
    if (prijava.vrsta === 'KOMENTAR') {
      return prijava.komentar ?? '';
    }
    if (prijava.vrsta === 'FOTOGRAFIJA') {
      return prijava.nazivRecepta
        ? `Fotografija na receptu ${prijava.nazivRecepta}`
        : 'Fotografija';
    }
    return prijava.nazivRecepta ?? '';
  }

  protected adresa(putanja: string): string {
    return ADRESA_SERVERA + putanja;
  }
}
