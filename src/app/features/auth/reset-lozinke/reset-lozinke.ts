import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { primeniGreskeServera } from '../greske-servera';
import { LOZINKA_PATTERN, lozinkeSePoklapaju } from '../validators/auth.validators';

type Stanje = 'unos' | 'promenjena' | 'neispravan-link';

//Stranica na koju vodi link iz mejla: /auth/reset-lozinke?token=...
//Nova lozinka ima ista pravila kao pri registraciji.
@Component({
  selector: 'app-reset-lozinke',
  standalone: false,
  templateUrl: './reset-lozinke.html',
  styleUrl: './reset-lozinke.scss',
})
export class ResetLozinke {
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  protected readonly stanje = signal<Stanje>('unos');
  protected readonly salje = signal(false);
  protected readonly greska = signal<string | null>(null);
  protected readonly prikaziLozinke = signal(false);
  private token = '';

  protected readonly forma = this.fb.nonNullable.group(
    {
      novaLozinka: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.maxLength(72),
          Validators.pattern(LOZINKA_PATTERN),
        ],
      ],
      potvrdaLozinke: ['', [Validators.required]],
    },
    { validators: lozinkeSePoklapaju('novaLozinka', 'potvrdaLozinke') },
  );

  constructor() {
    //Prati token u adresi, da bi i novi link otvoren u istoj kartici krenuo od pocetka
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((parametri) => {
      this.token = parametri.get('token') ?? '';
      this.forma.reset();
      this.greska.set(this.token ? null : 'Link za promenu lozinke nije ispravan.');
      this.stanje.set(this.token ? 'unos' : 'neispravan-link');
    });
  }

  protected posalji(): void {
    if (this.forma.invalid) {
      this.forma.markAllAsTouched();
      return;
    }
    this.salje.set(true);
    this.greska.set(null);
    this.authService.resetujLozinku(this.token, this.forma.getRawValue().novaLozinka).subscribe({
      next: () => {
        this.salje.set(false);
        this.stanje.set('promenjena');
      },
      error: (greska: HttpErrorResponse) => {
        this.salje.set(false);
        const poruka = primeniGreskeServera(this.forma, greska);
        const poPoljima = Object.keys(greska.error?.greske ?? {}).length > 0;
        if (poPoljima) {
          return;
        }
        this.greska.set(poruka);
        //Neispravan, iskoriscen ili istekao link: forma vise nema smisla, nudi se novi link
        if (greska.status === 400) {
          this.stanje.set('neispravan-link');
        }
      },
    });
  }
}
