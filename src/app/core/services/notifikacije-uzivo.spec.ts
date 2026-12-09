import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { NotifikacijeUzivo } from './notifikacije-uzivo';

describe('NotifikacijeUzivo', () => {
  it('prikazuje celu poruku samo jednom i zatvara vezu pri odjavi', () => {
    const korisnickoIme = signal<string | null>('marko');
    const dismiss = vi.fn();
    const open = vi.fn().mockReturnValue({ dismiss });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { korisnickoIme } },
        { provide: MatSnackBar, useValue: { open } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const promena = vi.fn();
    const pretplata = TestBed.inject(NotifikacijeUzivo).promene$.subscribe(promena);
    TestBed.tick();

    const tok = http.expectOne(`${environment.apiUrl}/notifikacije/tok`);
    const spremno = 'event:spremno\ndata:ok\n\n';
    const poruka = 'event:notifikacija\ndata:{"naslov":"Stigla je odluka"}\n\n';
    tok.event({ type: HttpEventType.DownloadProgress, loaded: 1, partialText: spremno + poruka.slice(0, -1) });
    expect(open).not.toHaveBeenCalled();
    tok.event({ type: HttpEventType.DownloadProgress, loaded: 2, partialText: spremno + poruka });
    tok.event({ type: HttpEventType.DownloadProgress, loaded: 3, partialText: spremno + poruka });
    expect(promena).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledExactlyOnceWith('Stigla je odluka', 'Zatvori', { duration: 5500 });

    korisnickoIme.set(null);
    TestBed.tick();
    expect(tok.cancelled).toBe(true);
    expect(dismiss).toHaveBeenCalledOnce();
    pretplata.unsubscribe();
    http.verify();
  });
});
