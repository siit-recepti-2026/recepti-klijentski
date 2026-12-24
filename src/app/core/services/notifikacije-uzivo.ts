import { Injectable, effect, inject } from '@angular/core';
import { MatSnackBar, MatSnackBarRef, TextOnlySnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class NotifikacijeUzivo {
  private readonly auth = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly promene = new Subject<void>();
  readonly promene$ = this.promene.asObservable();

  constructor() {
    effect((priPromeniNaloga) => {
      const korisnik = this.auth.korisnickoIme();
      const token = this.auth.token();
      if (!korisnik || !token) return;

      let poruka: MatSnackBarRef<TextOnlySnackBar> | undefined;
      let veza: WebSocket | undefined;
      let ponovnoPovezivanje: ReturnType<typeof setTimeout> | undefined;
      let aktivna = true;

      const istaSesija = () => aktivna && this.auth.korisnickoIme() === korisnik && this.auth.token() === token;
      const otvoriVezu = () => {
        if (!istaSesija()) return;

        // JWT se šalje u handshake zaglavlju potprotokola. URL ne sadrži token.
        const url = `${environment.apiUrl.replace(/^http/, 'ws')}/notifikacije/tok`;
        veza = new WebSocket(url, ['recepti-notifikacije', `bearer.${token}`]);
        veza.onmessage = (dogadjaj) => {
          if (!istaSesija()) return;
          const paket = this.parsiraj(dogadjaj.data);
          if (paket?.dogadjaj === 'spremno') this.promene.next();
          if (paket?.dogadjaj === 'notifikacija') {
            this.promene.next();
            const naslov = paket.notifikacija?.naslov;
            if (typeof naslov === 'string' && naslov) {
              poruka = this.snackBar.open(naslov, 'Zatvori', { duration: 5500 });
            }
          }
        };
        veza.onclose = () => {
          if (istaSesija()) ponovnoPovezivanje = setTimeout(otvoriVezu, 3000);
        };
      };
      otvoriVezu();

      priPromeniNaloga(() => {
        aktivna = false;
        clearTimeout(ponovnoPovezivanje);
        veza?.close();
        poruka?.dismiss();
      });
    });
  }

  private parsiraj(json: unknown): { dogadjaj?: string; notifikacija?: { naslov?: unknown } } | null {
    if (typeof json !== 'string') return null;
    try {
      return JSON.parse(json);
    } catch {
      return null;
    }
  }
}
