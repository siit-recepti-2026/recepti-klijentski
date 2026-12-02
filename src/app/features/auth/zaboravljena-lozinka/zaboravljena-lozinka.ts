import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';

//Zaboravljena lozinka: korisnik unosi email naloga, a server salje link za postavljanje nove lozinke
@Component({
  selector: 'app-zaboravljena-lozinka',
  standalone: false,
  templateUrl: './zaboravljena-lozinka.html',
  styleUrl: './zaboravljena-lozinka.scss',
})
export class ZaboravljenaLozinka {
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  protected readonly salje = signal(false);
  protected readonly greska = signal<string | null>(null);
  //Email na koji je link poslat; server ne otkriva da li nalog postoji, pa je poruka uvek ista
  protected readonly poslato = signal<string | null>(null);

  //Forma (a ne samo polje), da bi Enter i dugme slali zahtev preko ngSubmit, bez ponovnog ucitavanja stranice
  protected readonly forma = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
  });

  protected posalji(): void {
    if (this.forma.invalid) {
      this.forma.markAllAsTouched();
      return;
    }
    const email = this.forma.getRawValue().email.trim();
    this.salje.set(true);
    this.greska.set(null);
    this.authService.zatraziResetLozinke(email).subscribe({
      next: () => {
        this.salje.set(false);
        this.poslato.set(email);
      },
      error: (greska: HttpErrorResponse) => {
        this.salje.set(false);
        if (greska.status === 0) {
          this.greska.set('Server nije dostupan. Pokušajte ponovo kasnije.');
          return;
        }
        this.greska.set(greska.error?.poruka ?? 'Slanje nije uspelo. Pokušajte ponovo kasnije.');
      },
    });
  }
}
