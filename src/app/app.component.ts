import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { NotifikacijeUzivo } from './core/services/notifikacije-uzivo';

interface Link {
  putanja: string;
  naziv: string;
}

@Component({
  selector: 'app-root',
  standalone: false,
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class App {
  protected readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  //Linkovi su na jednom mestu, jer se prikazuju i u traci (siroki ekran) i u meniju (uzi ekran)
  protected readonly glavniLinkovi = computed<Link[]>(() => [
    { putanja: '/pocetna', naziv: 'Početna' },
    { putanja: '/pretraga', naziv: 'Pretraga' },
    { putanja: '/mapa', naziv: 'Mapa' },
    ...(this.authService.prijavljen()
      ? [
          { putanja: '/evidencija', naziv: 'Moje namirnice' },
          { putanja: '/kupovina', naziv: 'Kupovina' },
          { putanja: '/prijave', naziv: 'Moje prijave' },
        ]
      : []),
  ]);

  protected readonly linkoviNaloga = computed<Link[]>(() => {
    if (!this.authService.prijavljen()) {
      return [{ putanja: '/auth/prijava', naziv: 'Prijava' }];
    }
    return [
      { putanja: '/notifikacije', naziv: 'Notifikacije' },
      ...(this.authService.jeAdministrator()
        ? [{ putanja: '/admin', naziv: 'Administracija' }]
        : []),
      { putanja: '/profil', naziv: this.authService.korisnickoIme() ?? 'Profil' },
    ];
  });

  constructor() {
    inject(NotifikacijeUzivo);
  }

  protected odjavi(): void {
    this.authService.odjavi();
    this.router.navigate(['/auth/prijava']);
  }
}
