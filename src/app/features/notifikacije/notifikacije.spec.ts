import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { NotifikacijeModule } from './notifikacije.module';
import { Notifikacije } from './notifikacije';

describe('Notifikacije', () => {
  let fixture: ComponentFixture<Notifikacije>;
  let http: HttpTestingController;
  const url = `${environment.apiUrl}/notifikacije`;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotifikacijeModule],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Notifikacije);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('prikazuje naslove, poruke i vreme redom kako je server vratio', () => {
    http.expectOne({ url, method: 'GET' }).flush([
      {
        id: 2,
        naslov: 'Novija',
        poruka: 'Nova poruka',
        vremeKreiranja: '2026-11-20T14:00:00',
        procitana: false,
      },
      {
        id: 1,
        naslov: 'Ranija',
        poruka: 'Stara poruka',
        vremeKreiranja: '2026-11-20T09:00:00',
        procitana: true,
      },
    ]);
    fixture.detectChanges();

    const stranica: HTMLElement = fixture.nativeElement;
    expect(Array.from(stranica.querySelectorAll('li h2'), (h) => h.textContent)).toEqual([
      'Novija',
      'Ranija',
    ]);
    expect(stranica.querySelector('li p')?.textContent).toBe('Nova poruka');
    expect(stranica.querySelector('time')?.getAttribute('datetime')).toBe('2026-11-20T14:00:00');
    expect(stranica.querySelector('time')?.textContent).toContain('20.11.2026. 14:00');
  });

  it('iz notifikacije o novoj prijavi vodi na tu prijavu u administraciji', () => {
    http
      .expectOne(url)
      .flush([
        {
          id: 3,
          naslov: 'Nova prijava sadržaja',
          poruka: 'Poruka',
          vremeKreiranja: '2026-12-24T14:00:00',
          procitana: false,
          tip: 'NOVA_PRIJAVA',
          idSadrzaja: 52,
        },
      ]);
    fixture.detectChanges();

    const link = (fixture.nativeElement as HTMLElement).querySelector('li a');
    expect(link?.textContent).toContain('Otvori prijavu');
    expect(link?.getAttribute('href')).toBe('/admin?prijava=52');
  });

  it('menja oznaku pročitanosti posle potvrde servera', () => {
    http
      .expectOne(url)
      .flush([
        {
          id: 2,
          naslov: 'Novija',
          poruka: 'Nova poruka',
          vremeKreiranja: '2026-11-20T14:00:00',
          procitana: false,
        },
      ]);
    fixture.detectChanges();
    const stranica: HTMLElement = fixture.nativeElement;
    stranica.querySelector<HTMLButtonElement>('li button')?.click();
    const zahtev = http.expectOne({ url: `${url}/2`, method: 'PATCH' });
    expect(zahtev.request.body).toEqual({ procitana: true });
    zahtev.flush(null, { status: 204, statusText: 'No Content' });
    http
      .expectOne(url)
      .flush([
        {
          id: 2,
          naslov: 'Novija',
          poruka: 'Nova poruka',
          vremeKreiranja: '2026-11-20T14:00:00',
          procitana: true,
        },
      ]);
    fixture.detectChanges();
    expect(stranica.querySelector('li')?.classList.contains('neprocitana')).toBe(false);
    expect(stranica.querySelector('li button')?.textContent).toContain('nepročitanu');
  });

  it('prikazuje praznu listu posle uspešnog ponovnog učitavanja', () => {
    http.expectOne(url).flush(null, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();

    const stranica: HTMLElement = fixture.nativeElement;
    expect(stranica.querySelector('[role="alert"]')?.textContent).toContain(
      'ne mogu da se učitaju',
    );
    stranica.querySelector('button')?.click();
    http.expectOne(url).flush([]);
    fixture.detectChanges();

    expect(stranica.textContent).toContain('Nema sistemskih notifikacija.');
    expect(stranica.querySelector('[role="alert"]')).toBeNull();
  });
});
