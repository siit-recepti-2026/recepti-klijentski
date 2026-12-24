import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  ViewChild,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator, MatPaginatorIntl } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { filter, finalize, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  NAZIVI_STATUSA,
  StatusPrijave,
  VrstaSadrzaja,
  parametriMesta,
} from '../../core/models/prijava-sadrzaja.models';
import { ADRESA_SERVERA } from '../../core/services/slika.service';
import {
  DijalogPotvrde,
  PodaciDijalogaPotvrde,
} from '../../shared/dijalog-potvrde/dijalog-potvrde';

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
type Odluka = 'prihvati' | 'odbij';

//Telo zahteva POST /api/admin/prijave/{id}/odluka (S2-14)
interface OdlukaOPrijaviZahtev {
  prihvacena: boolean;
  ukloniSadrzaj: boolean;
  razlogOdbijanja: string | null;
}

export const MAKS_DUZINA_RAZLOGA = 1000;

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
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly injector = inject(Injector);
  private readonly url = `${environment.apiUrl}/admin/prijave`;

  //Id prijave iz linka u notifikaciji o novoj prijavi (S2-11)
  readonly povezanaPrijava = input<number | null>(null);
  //Prijava iz linka koja jos nije otvorena; otvara se jednom, da osvezavanje liste posle odluke
  //ne bi vratilo administratora na nju dok gleda drugu prijavu
  private cekaOtvaranje: number | null = null;

  @ViewChild('detalji') private detalji?: ElementRef<HTMLElement>;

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
  protected readonly greskaLinka = signal(false);
  protected readonly parametriMesta = parametriMesta;

  //Odluka o otvorenoj prijavi (S2-14)
  protected readonly odluka = signal<Odluka | null>(null);
  protected readonly ukloniSadrzaj = new FormControl(true, { nonNullable: true });
  protected readonly razlogOdbijanja = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(MAKS_DUZINA_RAZLOGA),
    ],
  });
  protected readonly maksDuzinaRazloga = MAKS_DUZINA_RAZLOGA;
  protected readonly slanje = signal(false);
  protected readonly greskaOdluke = signal<string | null>(null);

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

    //Lista se ucitava pri otvaranju stranice i za svaki novi link iz notifikacije
    effect(() => {
      this.cekaOtvaranje = this.povezanaPrijava();
      untracked(() => this.ucitaj());
    });
  }

  ngAfterViewInit(): void {
    this.tabela.sort = this.sortiranje;
    this.tabela.paginator = this.stranice;
  }

  protected ucitaj(): void {
    //Posle odluke se lista osvezava bez poruke o ucitavanju, da tabela ne nestane
    this.ucitavanje.set(this.sve().length === 0);
    this.greska.set(false);
    this.http
      .get<AdminPrijava[]>(this.url)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.ucitavanje.set(false)),
      )
      .subscribe({
        next: (prijave) => {
          this.sve.set(prijave);
          this.otvoriPovezanu(prijave);
        },
        error: () => this.greska.set(true),
      });
  }

  //Otvara prijavu iz notifikacije. Prijava je u medjuvremenu mozda povucena ili obradjena, pa se bira i pravi prikaz
  private otvoriPovezanu(prijave: AdminPrijava[]): void {
    if (this.cekaOtvaranje === null) {
      return;
    }
    const prijava = prijave.find((p) => p.id === this.cekaOtvaranje);
    this.cekaOtvaranje = null;
    if (!prijava) {
      this.otvorena.set(null);
      this.greskaLinka.set(true);
      return;
    }
    this.promeniPrikaz(jeAktivna(prijava) ? 'aktivne' : 'obradjene');
    this.otvori(prijava);
    afterNextRender(
      () => {
        this.detalji?.nativeElement.focus();
        this.detalji?.nativeElement.scrollIntoView?.({ block: 'nearest' });
      },
      { injector: this.injector },
    );
  }

  protected promeniPrikaz(prikaz: Prikaz): void {
    this.greskaLinka.set(false);
    this.prikaz.set(prikaz);
    this.otvorena.set(null);
    this.stranice.firstPage();
  }

  protected pretrazi(upit: string): void {
    this.tabela.filter = upit.trim().toLocaleLowerCase('sr-Latn');
    this.stranice.firstPage();
  }

  protected otvori(prijava: AdminPrijava): void {
    this.greskaLinka.set(false);
    this.otvorena.set(prijava);
    this.odluka.set(null);
    this.ukloniSadrzaj.reset(true);
    this.razlogOdbijanja.reset('');
    this.greskaOdluke.set(null);
  }

  protected izaberiOdluku(odluka: Odluka): void {
    this.odluka.set(odluka);
    this.greskaOdluke.set(null);
  }

  //Uklanjanje sadrzaja se potvrdjuje dijalogom; odbijanje i prihvatanje bez uklanjanja idu odmah
  protected sacuvajOdluku(prijava: AdminPrijava): void {
    const odluka = this.odluka();
    if (odluka === null || this.slanje()) {
      return;
    }
    if (odluka === 'odbij' && this.razlogOdbijanja.invalid) {
      this.razlogOdbijanja.markAsTouched();
      return;
    }
    const ukloni = odluka === 'prihvati' && !prijava.sadrzajUklonjen && this.ukloniSadrzaj.value;
    const zahtev: OdlukaOPrijaviZahtev = {
      prihvacena: odluka === 'prihvati',
      ukloniSadrzaj: ukloni,
      razlogOdbijanja: odluka === 'odbij' ? this.razlogOdbijanja.value.trim() : null,
    };
    const potvrda = ukloni
      ? this.dialog
          .open<DijalogPotvrde, PodaciDijalogaPotvrde, boolean>(DijalogPotvrde, {
            data: {
              naslov: 'Uklanjanje sadržaja',
              poruka: this.porukaUklanjanja(prijava),
              tekstPotvrde: 'Ukloni',
            },
          })
          .afterClosed()
      : of(true);

    potvrda
      .pipe(
        filter((potvrdjeno) => potvrdjeno === true),
        tap(() => {
          this.slanje.set(true);
          this.greskaOdluke.set(null);
        }),
        switchMap(() => this.http.post<AdminPrijava>(`${this.url}/${prijava.id}/odluka`, zahtev)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (obradjena) => {
          this.slanje.set(false);
          this.otvorena.set(obradjena);
          //Osvezava se cela lista, jer uklanjanje menja i druge prijave istog sadrzaja
          this.ucitaj();
          this.snackBar.open(
            obradjena.status === 'PRIHVACENA' ? 'Prijava je prihvaćena.' : 'Prijava je odbijena.',
            'U redu',
            { duration: 5000 },
          );
        },
        error: (greska: HttpErrorResponse) => {
          this.slanje.set(false);
          this.greskaOdluke.set(
            greska.status === 409
              ? 'O ovoj prijavi je već odlučeno. Osveži stranicu.'
              : 'Odluka nije sačuvana. Pokušaj ponovo.',
          );
        },
      });
  }

  //Sta tacno nestaje kad se sadrzaj ukloni
  protected tekstUklanjanja(prijava: AdminPrijava): string {
    if (prijava.vrsta === 'KOMENTAR') {
      return 'Ukloni komentar (i odgovore na njega)';
    }
    return prijava.vrsta === 'FOTOGRAFIJA' ? 'Ukloni fotografiju' : 'Ukloni recept';
  }

  private porukaUklanjanja(prijava: AdminPrijava): string {
    if (prijava.vrsta === 'KOMENTAR') {
      return 'Komentar i svi odgovori na njega više neće biti vidljivi korisnicima.';
    }
    if (prijava.vrsta === 'FOTOGRAFIJA') {
      return 'Fotografija više neće biti vidljiva korisnicima.';
    }
    return `Recept „${prijava.nazivRecepta}“ više neće biti vidljiv korisnicima.`;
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
