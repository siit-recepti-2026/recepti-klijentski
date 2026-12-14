import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import { Subscription, map } from 'rxjs';
import { KomentarOdgovor, RedosledKomentara } from '../../../core/models/komentar.models';
import { AuthService } from '../../../core/services/auth.service';
import { KomentarService } from '../../../core/services/komentar.service';
import { SlikaOdgovor } from '../../../core/models/profil.models';
import { MAKS_DUZINA_KOMENTARA, MAKS_SLIKA_KOMENTARA } from '../komentar-stavka/komentar-stavka';
import { ActivatedRoute } from '@angular/router';


//Ukupan broj komentara i odgovora u stablu
function brojKomentara(komentari: KomentarOdgovor[]): number {
  return komentari.reduce((zbir, komentar) => zbir + 1 + brojKomentara(komentar.odgovori), 0);
}

//Diskusija na stranici recepta: lista komentara, redosled i novi komentar (S2-09)
@Component({
  selector: 'app-komentari-recepta',
  standalone: false,
  templateUrl: './komentari-recepta.html',
  styleUrl: './komentari-recepta.scss',
})
export class KomentariRecepta {
  readonly receptId = input.required<number>();

  private readonly komentarService = inject(KomentarService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly prijavljen = inject(AuthService).prijavljen;
  //Komentar do kog se stranica spusta kad se dolazi sa prijave (/recepti/5?komentar=12)
  protected readonly istaknutId = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(
      map((parametri) => Number(parametri.get('komentar')) || null),
    ),
    { initialValue: null },
  );

  protected readonly komentari = signal<KomentarOdgovor[]>([]);
  protected readonly ucitavanje = signal(true);
  protected readonly greska = signal(false);
  protected readonly redosled = signal<RedosledKomentara>('najnoviji');
  protected readonly broj = computed(() => brojKomentara(this.komentari()));

  protected readonly slanje = signal(false);
  protected readonly greskaSlanja = signal<string | null>(null);
  protected readonly maksDuzina = MAKS_DUZINA_KOMENTARA;
  protected readonly tekst = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(MAKS_DUZINA_KOMENTARA),
    ],
  });

  //Fotografije uz novi komentar (S2-10); polje za izbor se prikazuje tek na klik
  protected readonly maksSlika = MAKS_SLIKA_KOMENTARA;
  protected readonly slike = new FormControl<SlikaOdgovor[]>([], { nonNullable: true });
  protected readonly slikeOtvorene = signal(false);

  private zahtev?: Subscription;

  constructor() {
    this.destroyRef.onDestroy(() => this.zahtev?.unsubscribe());
    //Komentari se ucitavaju kad stigne id recepta, i ponovo ako se promeni
    effect(() => {
      this.receptId();
      untracked(() => this.ucitaj());
    });
  }

  protected ucitaj(): void {
    this.zahtev?.unsubscribe();
    this.greska.set(false);
    this.zahtev = this.komentarService.zaRecept(this.receptId(), this.redosled()).subscribe({
      next: (komentari) => {
        this.komentari.set(komentari);
        this.ucitavanje.set(false);
      },
      error: () => {
        this.greska.set(true);
        this.ucitavanje.set(false);
      },
    });
  }

  protected promeniRedosled(redosled: RedosledKomentara): void {
    this.redosled.set(redosled);
    this.ucitaj();
  }

  protected objavi(): void {
    if (this.tekst.invalid || this.slanje()) {
      this.tekst.markAsTouched();
      return;
    }
    this.slanje.set(true);
    this.greskaSlanja.set(null);
    this.komentarService
      .dodaj(this.receptId(), {
        tekst: this.tekst.value.trim(),
        fotografijeIds: this.slike.value.map((slika) => slika.id),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.slanje.set(false);
          this.tekst.reset('');
          this.slike.reset([]);
          this.slikeOtvorene.set(false);
          this.ucitaj();
        },
        error: () => {
          this.slanje.set(false);
          this.greskaSlanja.set('Objavljivanje nije uspelo. Pokušaj ponovo.');
        },
      });
  }
}
