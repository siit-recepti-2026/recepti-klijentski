import { HttpClient, HttpEventType } from '@angular/common/http';
import { Injectable, effect, inject, untracked } from '@angular/core';
import { MatSnackBar, MatSnackBarRef, TextOnlySnackBar } from '@angular/material/snack-bar';
import { Subject, defer, repeat, retry, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class NotifikacijeUzivo {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly promene = new Subject<void>();
  readonly promene$ = this.promene.asObservable();

  constructor() {
    effect((priPromeniNaloga) => {
      const korisnik = this.auth.korisnickoIme();
      if (!korisnik) return;

      let poruka: MatSnackBarRef<TextOnlySnackBar> | undefined;
      const veza = untracked(() => defer(() => {
        let procitano = 0;
        return this.http.get(`${environment.apiUrl}/notifikacije/tok`, {
          headers: { Accept: 'text/event-stream' },
          observe: 'events',
          reportDownloadProgress: true,
          responseType: 'text',
        }).pipe(
          // HttpClient vraća sav tekst primljen od početka veze. Kursor preskače završene poruke.
          tap((dogadjaj) => {
            if (this.auth.korisnickoIme() !== korisnik) return;
            const tekst = dogadjaj.type === HttpEventType.DownloadProgress ? dogadjaj.partialText
              : dogadjaj.type === HttpEventType.Response ? dogadjaj.body : null;
            if (!tekst) return;

            for (const paket of tekst.slice(procitano).matchAll(/([\s\S]*?)\r?\n\r?\n/g)) {
              procitano += paket[0].length;
              const [prviRed, ...redovi] = paket[1].split(/\r?\n/);
              if (prviRed === 'event:spremno') this.promene.next();
              if (prviRed === 'event:notifikacija') {
                this.promene.next();
                const naslov = this.naslovPoruke(redovi);
                if (naslov) poruka = this.snackBar.open(naslov, 'Zatvori', { duration: 5500 });
              }
            }
          }),
        );
      }).pipe(
        repeat({ delay: 1000 }),
        retry({ delay: 3000 }),
      ).subscribe());

      priPromeniNaloga(() => {
        veza.unsubscribe();
        poruka?.dismiss();
      });
    });
  }

  private naslovPoruke(redovi: string[]): string | null {
    const json = redovi.filter((red) => red.startsWith('data:'))
      .map((red) => red.slice(5).trimStart()).join('\n');
    try {
      const poruka: { naslov?: unknown } | null = JSON.parse(json);
      return typeof poruka?.naslov === 'string' ? poruka.naslov : null;
    } catch {
      return null;
    }
  }
}
