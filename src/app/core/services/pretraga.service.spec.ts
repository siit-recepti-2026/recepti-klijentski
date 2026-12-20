import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  PRAZNI_FILTERI,
  PretragaService,
  UsloviPretrage,
  brojAktivnihFiltera,
  istiFilteri,
} from './pretraga.service';

describe('PretragaService', () => {
  let servis: PretragaService;
  let http: HttpTestingController;

  const uslovi = (izmene: Partial<UsloviPretrage>): UsloviPretrage => ({
    ...PRAZNI_FILTERI,
    naziv: '',
    strana: 0,
    velicina: 12,
    ...izmene,
  });

  //Salje pretragu i vraca parametre zahteva koji bi otisao serveru
  const parametri = (izmene: Partial<UsloviPretrage>) => {
    servis.pretrazi(uslovi(izmene)).subscribe();
    const zahtev = http.expectOne((r) => r.url.endsWith('/recepti/pretraga'));
    zahtev.flush({ sadrzaj: [], strana: 0, velicina: 12, ukupno: 0, ukupnoStrana: 0 });
    return zahtev.request.params;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servis = TestBed.inject(PretragaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('salje izabrane tipove kao ponovljen parametar', () => {
    const p = parametri({ tipObroka: [1, 3], tipPripreme: ['PECENJE'] });
    expect(p.getAll('tipObroka')).toEqual(['1', '3']);
    expect(p.getAll('tipPripreme')).toEqual(['PECENJE']);
    expect(p.has('tipJela')).toBe(false);
  });

  it('salje alergene koje recept ne sme da sadrzi kao ponovljen parametar', () => {
    expect(parametri({ bezAlergena: [2, 7] }).getAll('bezAlergena')).toEqual(['2', '7']);
  });

  it('broji alergene kao jedan filter', () => {
    expect(brojAktivnihFiltera({ ...PRAZNI_FILTERI, bezAlergena: [2, 7] })).toBe(1);
    expect(
      brojAktivnihFiltera({ ...PRAZNI_FILTERI, bezAlergena: [2], tipObroka: [1], vremeDo: 30 }),
    ).toBe(3);
  });

  it('pretvara sate u cele minute', () => {
    const p = parametri({ vremeOd: 1, vremeDo: 1.5, jedinica: 'h' });
    expect(p.get('vremeOd')).toBe('60');
    expect(p.get('vremeDo')).toBe('90');
  });

  it('salje 0 minuta, a ne izostavlja ga', () => {
    expect(parametri({ vremeOd: 0 }).get('vremeOd')).toBe('0');
  });

  it('ogranicava preveliko vreme na najveci ceo broj koji server prima', () => {
    expect(parametri({ vremeDo: 99999999999, jedinica: 'h' }).get('vremeDo')).toBe('2147483647');
  });

  it('poredi filtere po sadrzaju, bez obzira na redosled izabranih tipova', () => {
    expect(
      istiFilteri({ ...PRAZNI_FILTERI, tipJela: [1, 3] }, { ...PRAZNI_FILTERI, tipJela: [3, 1] }),
    ).toBe(true);
    expect(
      istiFilteri({ ...PRAZNI_FILTERI, tipJela: [1] }, { ...PRAZNI_FILTERI, tipJela: [1, 3] }),
    ).toBe(false);
    expect(istiFilteri({ ...PRAZNI_FILTERI, vremeDo: 0 }, PRAZNI_FILTERI)).toBe(false);
    expect(istiFilteri({ ...PRAZNI_FILTERI, bezAlergena: [2] }, PRAZNI_FILTERI)).toBe(false);
    //Ponovljen id ne sme da sakrije razliku: [1, 1] nije isto sto i [1, 3]
    expect(
      istiFilteri(
        { ...PRAZNI_FILTERI, bezAlergena: [1, 1] },
        { ...PRAZNI_FILTERI, bezAlergena: [1, 3] },
      ),
    ).toBe(false);
  });
});
