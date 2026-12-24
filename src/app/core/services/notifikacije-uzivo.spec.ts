import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { NotifikacijeUzivo } from './notifikacije-uzivo';

describe('NotifikacijeUzivo', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('prima autentifikovane WebSocket poruke i zatvara vezu pri odjavi', () => {
    const korisnickoIme = signal<string | null>('marko');
    const token = signal<string | null>('test-jwt');
    const dismiss = vi.fn();
    const open = vi.fn().mockReturnValue({ dismiss });
    const tok = { onmessage: null as ((event: MessageEvent) => void) | null, onclose: null, close: vi.fn() };
    const WebSocketKlijent = vi.fn(function () { return tok; });
    vi.stubGlobal('WebSocket', WebSocketKlijent);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { korisnickoIme, token } },
        { provide: MatSnackBar, useValue: { open } },
      ],
    });
    const promena = vi.fn();
    const pretplata = TestBed.inject(NotifikacijeUzivo).promene$.subscribe(promena);
    TestBed.tick();

    expect(WebSocketKlijent).toHaveBeenCalledExactlyOnceWith(
      `${environment.apiUrl.replace(/^http/, 'ws')}/notifikacije/tok`,
      ['recepti-notifikacije', 'bearer.test-jwt'],
    );
    tok.onmessage?.(new MessageEvent('message', { data: '{"dogadjaj":"spremno"}' }));
    tok.onmessage?.(new MessageEvent('message', { data: '{neispravno' }));
    expect(open).not.toHaveBeenCalled();
    tok.onmessage?.(new MessageEvent('message', {
      data: '{"dogadjaj":"notifikacija","notifikacija":{"naslov":"Stigla je odluka"}}',
    }));
    expect(promena).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenCalledExactlyOnceWith('Stigla je odluka', 'Zatvori', { duration: 5500 });

    korisnickoIme.set(null);
    token.set(null);
    TestBed.tick();
    expect(tok.close).toHaveBeenCalledOnce();
    expect(dismiss).toHaveBeenCalledOnce();
    pretplata.unsubscribe();
  });
});
