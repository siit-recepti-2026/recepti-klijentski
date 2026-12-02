import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { primeniGreskeServera } from '../greske-servera';
import { LOZINKA_PATTERN, lozinkeSePoklapaju } from '../validators/auth.validators';

//Promena lozinke prijavljenog korisnika: trenutna lozinka, pa nova dva puta.
//Nova lozinka ima ista pravila kao pri registraciji.
@Component({
  selector: 'app-promena-lozinke',
  standalone: false,
  templateUrl: './promena-lozinke.html',
  styleUrl: './promena-lozinke.scss',
})
export class PromenaLozinke {
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  protected readonly korisnickoIme = this.authService.korisnickoIme;
  protected readonly salje = signal(false);
  protected readonly greska = signal<string | null>(null);
  protected readonly uspesno = signal(false);
  protected readonly prikaziLozinke = signal(false);

  protected readonly forma = this.fb.nonNullable.group(
    {
      staraLozinka: ['', [Validators.required]],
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

  protected posalji(): void {
    if (this.forma.invalid) {
      this.forma.markAllAsTouched();
      return;
    }
    const { staraLozinka, novaLozinka } = this.forma.getRawValue();
    this.salje.set(true);
    this.greska.set(null);
    this.authService.promeniLozinku({ staraLozinka, novaLozinka }).subscribe({
      next: () => {
        this.salje.set(false);
        this.forma.reset();
        this.uspesno.set(true);
      },
      error: (greska: HttpErrorResponse) => {
        this.salje.set(false);
        const poruka = primeniGreskeServera(this.forma, greska);
        //Greska vezana za polje se vec prikazuje ispod njega, pa se ne ponavlja iznad dugmeta
        const poPoljima = Object.keys(greska.error?.greske ?? {}).length > 0;
        this.greska.set(poPoljima ? null : poruka);
      },
    });
  }
}
