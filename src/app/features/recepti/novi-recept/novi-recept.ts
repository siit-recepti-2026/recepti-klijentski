import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, filter, forkJoin, of, switchMap, tap } from 'rxjs';
import { GRUPE_REGIONA, GrupaRegiona, Region } from '../../../core/data/regioni';
import {
  MernaJedinica,
  NAZIVI_JEDINICA,
  NamirnicaOdgovor,
} from '../../../core/models/namirnica.models';
import { SlikaOdgovor } from '../../../core/models/profil.models';
import {
  KreiranjeReceptaZahtev,
  NAZIVI_TIPOVA_PRIPREME,
  ReceptZaIzmenuOdgovor,
  TipOdgovor,
  TipPripreme,
} from '../../../core/models/recept.models';
import { NamirnicaService } from '../../../core/services/namirnica.service';
import { ReceptService } from '../../../core/services/recept.service';
import {
  DijalogPotvrde,
  PodaciDijalogaPotvrde,
} from '../../../shared/dijalog-potvrde/dijalog-potvrde';

const MAX_OPIS_KORAKA = 4000;
const MAX_PRICA = 5000;

//Jedan red sastojka i jedan korak pripreme u formi
type SastojakForma = FormGroup<{
  namirnica: FormControl<NamirnicaOdgovor | string | null>;
  kolicina: FormControl<number | null>;
  mernaJedinica: FormControl<MernaJedinica | null>;
}>;

type KorakForma = FormGroup<{
  naslov: FormControl<string>;
  opis: FormControl<string>;
  tipPripreme: FormControl<TipPripreme | null>;
  trajanjeMin: FormControl<number | null>;
  fotografije: FormControl<SlikaOdgovor[]>;
}>;

//Greska "trajanje je obavezno" je na celom koraku (zavisi od tipa pripreme), a ne na polju trajanja.
//Ovaj matcher kaze polju trajanja da je i tada u gresci, pa se poruka prikazuje ispod njega.
class TrajanjeErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: AbstractControl | null): boolean {
    if (!control?.touched) {
      return false;
    }
    return control.invalid || !!control.parent?.hasError('trajanjeObavezno');
  }
}

//Tipovi pripreme za koje trajanje nije obavezno (isto pravilo kao na serveru)
const BEZ_TRAJANJA: TipPripreme[] = ['BEZ_TERMICKE_OBRADE', 'OSTALO'];

//"Šećer" -> "secer", da pretraga radi i kad korisnik kuca bez kvacica
function bezKvacica(tekst: string): string {
  return tekst.toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

//Lista (tipovi, slike, sastojci, koraci) mora imati bar jedan element
function neprazno(polje: AbstractControl): ValidationErrors | null {
  return Array.isArray(polje.value) && polje.value.length > 0 ? null : { prazno: true };
}

//Namirnica mora biti izabrana iz liste (objekat), a ne samo ukucan tekst
function izabranaNamirnica(polje: AbstractControl): ValidationErrors | null {
  return typeof polje.value === 'object' && polje.value !== null ? null : { nijeIzabrana: true };
}

//Uz kolicinu je potrebna merna jedinica; namirnica bez kolicine (so po ukusu) je u redu
function jedinicaUzKolicinu(red: AbstractControl): ValidationErrors | null {
  const kolicina = red.get('kolicina')?.value;
  const jedinica = red.get('mernaJedinica')?.value;
  return kolicina !== null && kolicina !== '' && !jedinica ? { jedinicaUzKolicinu: true } : null;
}

//Uslovni validator: trajanje je obavezno za sve tipove osim bez termicke obrade i ostalo
function trajanjeUzTermickuObradu(korak: AbstractControl): ValidationErrors | null {
  const tip = korak.get('tipPripreme')?.value as TipPripreme | null;
  const trajanje = korak.get('trajanjeMin')?.value;
  if (!tip || BEZ_TRAJANJA.includes(tip)) {
    return null;
  }
  return trajanje === null || trajanje === '' ? { trajanjeObavezno: true } : null;
}

//Ista namirnica ne sme dva puta u istom receptu
function bezPonavljanja(sastojci: AbstractControl): ValidationErrors | null {
  const ids = (sastojci.value as { namirnica: NamirnicaOdgovor | string | null }[])
    .map((red) => (typeof red.namirnica === 'object' && red.namirnica ? red.namirnica.id : null))
    .filter((id): id is number => id !== null);
  return new Set(ids).size === ids.length ? null : { ponovljenaNamirnica: true };
}

//Tip koji recept vec ima ostaje u izboru i ako ga je administrator u medjuvremenu deaktivirao
function saIzabranim(tipovi: TipOdgovor[], izabrani: TipOdgovor[]): TipOdgovor[] {
  const nedostaju = izabrani.filter((tip) => !tipovi.some((t) => t.id === tip.id));
  return [...tipovi, ...nedostaju];
}

//Forma za novi recept (/recepti/novi) i za izmenu postojeceg (/recepti/5/izmena), podeljena u korake:
//osnovni podaci -> sastojci -> koraci pripreme -> fotografije i poreklo.
//Fotografije se otpremaju cim se izaberu, a recept se salje tek na kraju.
@Component({
  selector: 'app-novi-recept',
  standalone: false,
  templateUrl: './novi-recept.html',
  styleUrl: './novi-recept.scss',
})
export class NoviRecept {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly receptService = inject(ReceptService);
  private readonly namirnicaService = inject(NamirnicaService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  //Id postoji samo na adresi za izmenu
  private readonly parametarId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly izmena = this.parametarId !== null;
  protected readonly idRecepta = Number(this.parametarId);

  protected readonly maxOpisKoraka = MAX_OPIS_KORAKA;
  protected readonly maxPrica = MAX_PRICA;
  protected readonly trajanjeMatcher = new TrajanjeErrorStateMatcher();
  protected readonly jedinice = Object.keys(NAZIVI_JEDINICA) as MernaJedinica[];
  protected readonly naziviJedinica = NAZIVI_JEDINICA;
  protected readonly tipoviPripreme = Object.keys(NAZIVI_TIPOVA_PRIPREME) as TipPripreme[];
  protected readonly naziviTipovaPripreme = NAZIVI_TIPOVA_PRIPREME;
  protected readonly grupeRegiona = signal<GrupaRegiona[]>(GRUPE_REGIONA);

  protected readonly ucitavanje = signal(true);
  protected readonly greskaUcitavanja = signal(false);
  protected readonly nePostoji = signal(false);
  protected readonly tipoviJela = signal<TipOdgovor[]>([]);
  protected readonly tipoviObroka = signal<TipOdgovor[]>([]);
  protected readonly tipoviIshrane = signal<TipOdgovor[]>([]);
  protected readonly namirnice = signal<NamirnicaOdgovor[]>([]);
  protected readonly cuvanje = signal(false);
  protected readonly greska = signal<string | null>(null);
  protected readonly greskePolja = signal<string[]>([]);

  protected readonly osnovni = this.fb.group({
    naziv: ['', [Validators.required, Validators.maxLength(200)]],
    tipJelaId: this.fb.control<number | null>(null, Validators.required),
    tipoviObrokaIds: this.fb.control<number[]>([], neprazno),
    tipoviIshraneIds: this.fb.control<number[]>([], neprazno),
    brojPorcija: this.fb.control<number | null>(4, [
      Validators.required,
      Validators.min(1),
      Validators.max(100),
    ]),
    ukupnoVremePripremeMin: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(10080),
    ]),
  });

  protected readonly sastojci = this.fb.array<SastojakForma>(
    [this.noviSastojak()],
    [neprazno, bezPonavljanja],
  );

  protected readonly koraci = this.fb.array<KorakForma>([this.noviKorak()], neprazno);

  protected readonly mediji = this.fb.group({
    glavnaFotografija: this.fb.control<SlikaOdgovor[]>([], neprazno),
    dodatneFotografije: this.fb.control<SlikaOdgovor[]>([]),
    videoUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/\S+$/)]],
    prica: ['', Validators.maxLength(MAX_PRICA)],
    poreklo: this.fb.control<Region | null>(null),
    //Grad se salje samo uz izabrano poreklo (vidi zahtev())
    grad: ['', Validators.maxLength(100)],
  });

  constructor() {
    this.ucitaj();
  }

  protected ucitaj(): void {
    if (this.izmena && !(Number.isInteger(this.idRecepta) && this.idRecepta > 0)) {
      this.ucitavanje.set(false);
      this.nePostoji.set(true);
      return;
    }
    this.ucitavanje.set(true);
    this.greskaUcitavanja.set(false);
    forkJoin({
      tipovi: this.receptService.tipovi(),
      namirnice: this.namirnicaService.aktivne(),
      recept: this.izmena ? this.receptService.zaIzmenu(this.idRecepta) : of(null),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tipovi, namirnice, recept }) => {
          this.tipoviJela.set(tipovi.tipoviJela);
          this.tipoviObroka.set(tipovi.tipoviObroka);
          this.tipoviIshrane.set(tipovi.tipoviIshrane);
          this.namirnice.set(namirnice);
          if (recept) {
            this.popuni(recept);
          }
          this.ucitavanje.set(false);
        },
        error: (greska: HttpErrorResponse) => {
          this.ucitavanje.set(false);
          if (this.izmena && greska.status === 404) {
            this.nePostoji.set(true);
          } else {
            this.greskaUcitavanja.set(true);
          }
        },
      });
  }

  private popuni(recept: ReceptZaIzmenuOdgovor): void {
    this.tipoviJela.update((tipovi) => saIzabranim(tipovi, [recept.tipJela]));
    this.tipoviObroka.update((tipovi) => saIzabranim(tipovi, recept.tipoviObroka));
    this.tipoviIshrane.update((tipovi) => saIzabranim(tipovi, recept.tipoviIshrane));

    this.osnovni.setValue({
      naziv: recept.naziv,
      tipJelaId: recept.tipJela.id,
      tipoviObrokaIds: recept.tipoviObroka.map((tip) => tip.id),
      tipoviIshraneIds: recept.tipoviIshrane.map((tip) => tip.id),
      brojPorcija: recept.brojPorcija,
      ukupnoVremePripremeMin: recept.ukupnoVremePripremeMin,
    });

    this.sastojci.clear();
    for (const sastojak of recept.sastojci) {
      const red = this.noviSastojak();
      red.setValue(sastojak);
      this.sastojci.push(red);
    }

    //Recept iz pocetnih podataka moze biti bez koraka; tada ostaje jedan prazan za popunjavanje
    if (recept.koraci.length > 0) {
      this.koraci.clear();
    }
    for (const { naslov, opis, tipPripreme, trajanjeMin, fotografije } of recept.koraci) {
      const korak = this.noviKorak();
      korak.setValue({ naslov: naslov ?? '', opis, tipPripreme, trajanjeMin, fotografije });
      this.koraci.push(korak);
    }

    this.mediji.setValue({
      glavnaFotografija: recept.glavnaFotografija ? [recept.glavnaFotografija] : [],
      dodatneFotografije: recept.dodatneFotografije,
      videoUrl: recept.videoUrl ?? '',
      prica: recept.prica ?? '',
      poreklo: this.regionPorekla(recept.poreklo),
      grad: recept.poreklo?.grad ?? '',
    });
  }

  //Poreklo koje nije u nasoj listi regiona dodaje se u izbor, da se izmenom ne bi izgubilo
  private regionPorekla(poreklo: ReceptZaIzmenuOdgovor['poreklo']): Region | null {
    if (!poreklo) {
      return null;
    }
    const { drzava, region, geografskaSirina, geografskaDuzina } = poreklo;
    const poznat = GRUPE_REGIONA.flatMap((grupa) => grupa.regioni).find(
      ({ lokacija }) => lokacija.drzava === drzava && (lokacija.region ?? null) === region,
    );
    if (poznat) {
      return poznat;
    }
    const nov: Region = {
      id: 'trenutno',
      naziv: region ? `${region}, ${drzava}` : drzava,
      lokacija: { drzava, ...(region ? { region } : {}), geografskaSirina, geografskaDuzina },
    };
    this.grupeRegiona.set([{ drzava: 'Trenutno poreklo', regioni: [nov] }, ...GRUPE_REGIONA]);
    return nov;
  }

  // ----- Sastojci -----

  private noviSastojak(): SastojakForma {
    return this.fb.group(
      {
        namirnica: this.fb.control<NamirnicaOdgovor | string | null>(null, izabranaNamirnica),
        kolicina: this.fb.control<number | null>(null, Validators.min(0.01)),
        mernaJedinica: this.fb.control<MernaJedinica | null>(null),
      },
      { validators: jedinicaUzKolicinu },
    );
  }

  protected dodajSastojak(): void {
    this.sastojci.push(this.noviSastojak());
  }

  protected ukloniSastojak(indeks: number): void {
    this.sastojci.removeAt(indeks);
  }

  //Namirnice koje odgovaraju onome sto je ukucano u polje tog reda
  protected ponudjene(red: AbstractControl): NamirnicaOdgovor[] {
    const vrednost = red.get('namirnica')?.value;
    const tekst = typeof vrednost === 'string' ? bezKvacica(vrednost.trim()) : '';
    return this.namirnice().filter((namirnica) => bezKvacica(namirnica.naziv).includes(tekst));
  }

  protected prikazNamirnice(namirnica: NamirnicaOdgovor | string | null): string {
    return typeof namirnica === 'object' && namirnica !== null
      ? namirnica.naziv
      : (namirnica ?? '');
  }

  //Pri izboru namirnice forma sama ponudi njenu uobicajenu jedinicu
  protected izabranaNamirnica(red: AbstractControl, namirnica: NamirnicaOdgovor): void {
    red.get('mernaJedinica')?.setValue(namirnica.podrazumevanaJedinica);
  }

  // ----- Koraci pripreme -----

  private noviKorak(): KorakForma {
    return this.fb.group(
      {
        naslov: ['', Validators.maxLength(200)],
        opis: ['', [Validators.required, Validators.maxLength(MAX_OPIS_KORAKA)]],
        tipPripreme: this.fb.control<TipPripreme | null>(null, Validators.required),
        trajanjeMin: this.fb.control<number | null>(null, [
          Validators.min(1),
          Validators.max(10080),
        ]),
        fotografije: this.fb.control<SlikaOdgovor[]>([]),
      },
      { validators: trajanjeUzTermickuObradu },
    );
  }

  protected dodajKorak(): void {
    this.koraci.push(this.noviKorak());
  }

  protected ukloniKorak(indeks: number): void {
    this.koraci.removeAt(indeks);
  }

  //Redosled koraka je redosled u listi, pa se korak pomera gore ili dole
  protected pomeriKorak(indeks: number, smer: -1 | 1): void {
    const novi = indeks + smer;
    if (novi < 0 || novi >= this.koraci.length) {
      return;
    }
    const korak = this.koraci.at(indeks);
    this.koraci.removeAt(indeks);
    this.koraci.insert(novi, korak);
  }

  protected trajanjeObavezno(korak: AbstractControl): boolean {
    const tip = korak.get('tipPripreme')?.value as TipPripreme | null;
    return !!tip && !BEZ_TRAJANJA.includes(tip);
  }

  // ----- Cuvanje -----

  protected sacuvaj(): void {
    const delovi = [this.osnovni, this.sastojci, this.koraci, this.mediji];
    if (delovi.some((deo) => deo.invalid) || this.cuvanje()) {
      delovi.forEach((deo) => deo.markAllAsTouched());
      this.greska.set('Proveri označena polja u svim koracima forme.');
      return;
    }

    this.greska.set(null);
    this.greskePolja.set([]);
    this.potvrda()
      .pipe(
        filter((potvrdjeno) => potvrdjeno === true),
        tap(() => this.cuvanje.set(true)),
        switchMap(() =>
          this.izmena
            ? this.receptService.izmeni(this.idRecepta, this.zahtev())
            : this.receptService.kreiraj(this.zahtev()),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (recept) => {
          if (this.izmena) {
            this.snackBar.open('Izmene su sačuvane.', 'U redu', { duration: 5000 });
          }
          this.router.navigate(['/recepti', recept.id]);
        },
        error: (greska: HttpErrorResponse) => {
          this.cuvanje.set(false);
          if (greska.status === 400) {
            this.greska.set(greska.error?.poruka ?? 'Proveri unete podatke.');
            this.greskePolja.set(Object.values(greska.error?.greske ?? {}) as string[]);
          } else if (this.izmena && greska.status === 404) {
            this.greska.set('Recept ne postoji ili je u međuvremenu uklonjen.');
          } else {
            this.greska.set('Recept nije sačuvan. Pokušaj ponovo.');
          }
        },
      });
  }

  //Potvrdu trazi samo izmena, da se objavljen recept ne bi promenio slucajno
  private potvrda(): Observable<boolean | undefined> {
    if (!this.izmena) {
      return of(true);
    }
    return this.dialog
      .open<DijalogPotvrde, PodaciDijalogaPotvrde, boolean>(DijalogPotvrde, {
        data: {
          naslov: 'Izmena recepta',
          poruka: 'Sačuvati izmene? Recept će odmah biti prikazan sa novim podacima.',
          tekstPotvrde: 'Sačuvaj',
        },
      })
      .afterClosed();
  }

  private zahtev(): KreiranjeReceptaZahtev {
    const osnovni = this.osnovni.getRawValue();
    const mediji = this.mediji.getRawValue();
    const grad = mediji.grad.trim();

    return {
      naziv: osnovni.naziv.trim(),
      tipJelaId: osnovni.tipJelaId!,
      tipoviObrokaIds: osnovni.tipoviObrokaIds,
      tipoviIshraneIds: osnovni.tipoviIshraneIds,
      brojPorcija: osnovni.brojPorcija!,
      ukupnoVremePripremeMin: osnovni.ukupnoVremePripremeMin!,
      glavnaFotografijaId: mediji.glavnaFotografija[0].id,
      dodatneFotografijeIds: mediji.dodatneFotografije.map((slika) => slika.id),
      videoUrl: mediji.videoUrl.trim() || null,
      prica: mediji.prica.trim() || null,
      poreklo: mediji.poreklo ? { ...mediji.poreklo.lokacija, ...(grad ? { grad } : {}) } : null,
      sastojci: this.sastojci.getRawValue().map((red) => ({
        namirnicaId: (red.namirnica as NamirnicaOdgovor).id,
        kolicina: red.kolicina,
        mernaJedinica: red.kolicina !== null ? red.mernaJedinica : null,
      })),
      koraci: this.koraci.getRawValue().map((korak) => ({
        naslov: korak.naslov.trim() || null,
        opis: korak.opis.trim(),
        tipPripreme: korak.tipPripreme!,
        trajanjeMin: korak.trajanjeMin,
        fotografijeIds: korak.fotografije.map((slika) => slika.id),
      })),
    };
  }
}
