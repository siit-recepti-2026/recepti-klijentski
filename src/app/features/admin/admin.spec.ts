import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSortHarness } from '@angular/material/sort/testing';
import { MatTableHarness } from '@angular/material/table/testing';
import { MAT_TABS_CONFIG } from '@angular/material/tabs';
import { MatTabGroupHarness } from '@angular/material/tabs/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AdminPregledService } from './admin-pregled.service';
import { AdminModule } from './admin.module';
import { Admin } from './admin';

describe('Admin', () => {
  let fixture: ComponentFixture<Admin>;
  let loader: HarnessLoader;
  let parametri: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    parametri = new BehaviorSubject(convertToParamMap({}));
    const kategorijeNamirnica = Array.from({ length: 12 }, (_, index) => ({
      id: index + 1,
      naziv: `Kategorija ${String(index + 1).padStart(2, '0')}`,
      opis: null,
      aktivan: true,
    }));

    await TestBed.configureTestingModule({
      imports: [AdminModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { queryParamMap: parametri } },
        { provide: MAT_TABS_CONFIG, useValue: { animationDuration: '0ms' } },
        {
          provide: AdminPregledService,
          useValue: {
            namirniceZaAlergene: () => of([{ id: 41, naziv: 'Pšenično brašno' }]),
            dodaj: (
              _vrsta: string,
              naziv: string,
              podaci?: { opis: string; namirniceIds: number[] },
            ) =>
              of({
                stavka: {
                  id: naziv === 'Užina' ? 7 : 20,
                  naziv,
                  opis: null,
                  aktivan: true,
                  ...podaci,
                },
                ponovoAktivirana: naziv === 'Užina',
              }),
            izmeni: (_vrsta: string, id: number, naziv: string) =>
              of({ id, naziv, opis: null, aktivan: true }),
            deaktiviraj: (_vrsta: string, id: number) =>
              of({ id, naziv: 'Kategorija 01', opis: null, aktivan: false }),
            pregled: () =>
              of({
                tipoviJela: [],
                tipoviObroka: [{ id: 7, naziv: 'Užina', opis: null, aktivan: false }],
                tipoviIshrane: [],
                kategorijeNamirnica,
                alergeni: [{ id: 1, naziv: 'Gluten', opis: 'Pšenica', aktivan: false }],
              }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Admin);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  it('otvara tačan predlog iz linka u notifikaciji', async () => {
    parametri.next(convertToParamMap({ predlog: '41' }));
    const tabs = await loader.getHarness(MatTabGroupHarness);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.apiUrl}/admin/predlozi-kategorija`).flush([
      {
        id: 41,
        element: 'Jabuka',
        predlozeniNaziv: 'Nova kategorija',
        podnosilac: 'korisnik',
        datumPodnosenja: '2026-12-01T10:00:00',
        status: 'NA_CEKANJU',
      },
    ]);

    const tab = await tabs.getSelectedTab();
    expect(await tab.getLabel()).toBe('Predlozi kategorija');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('#naslov-odluke')?.textContent,
    ).toBe('Nova kategorija');
    http.verify();
  });

  const prijava = (id: number, status: string) => ({
    id,
    vrsta: 'RECEPT',
    receptId: 3,
    nazivRecepta: `Recept ${id}`,
    komentarId: null,
    komentar: null,
    fotografijaId: null,
    fotografija: null,
    autorSadrzaja: 'marko',
    sadrzajUklonjen: false,
    razlog: 'Razlog',
    podnosilac: 'ana',
    datumPodnosenja: '2026-12-24T10:00:00',
    status,
    razlogOdbijanja: null,
    datumObrade: null,
  });

  it('otvara prijavu iz linka u notifikaciji i kad je u međuvremenu povučena', async () => {
    parametri.next(convertToParamMap({ prijava: '52' }));
    const tabs = await loader.getHarness(MatTabGroupHarness);
    const http = TestBed.inject(HttpTestingController);
    http
      .expectOne(`${environment.apiUrl}/admin/prijave`)
      .flush([prijava(51, 'NOVA'), prijava(52, 'POVUCENA')]);

    const tab = await tabs.getSelectedTab();
    expect(await tab.getLabel()).toBe('Prijave');
    const stranica: HTMLElement = fixture.nativeElement;
    expect(stranica.querySelector('.detalji .naziv-recepta')?.textContent).toBe('Recept 52');
    expect(await (await tab.getHarness(MatTableHarness)).getRows()).toHaveLength(1);
    http.verify();
  });

  it('prikazuje poruku kad prijava iz notifikacije ne postoji', async () => {
    parametri.next(convertToParamMap({ prijava: '99' }));
    const tabs = await loader.getHarness(MatTabGroupHarness);
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/admin/prijave`)
      .flush([prijava(51, 'NOVA')]);

    const tab = await tabs.getSelectedTab();
    expect(await tab.getTextContent()).toContain('Prijava iz notifikacije nije pronađena.');
    expect((fixture.nativeElement as HTMLElement).querySelector('.detalji')).toBeNull();
  });

  it('u administraciji učitava predloge i šalje izabranu alternativnu kategoriju', async () => {
    const http = TestBed.inject(HttpTestingController);
    const url = `${environment.apiUrl}/admin/predlozi-kategorija`;
    const predlog = {
      id: 41,
      element: 'Jabuka',
      predlozeniNaziv: 'Južno voće',
      objasnjenje: 'Predlog korisnika',
      podnosilac: 'korisnik',
      datumPodnosenja: '2026-12-01T10:00:00',
      status: 'NA_CEKANJU',
      usvojenaKategorija: null,
      odgovorAdministratora: null,
    };
    const tabs = await loader.getHarness(MatTabGroupHarness);
    await tabs.selectTab({ label: 'Predlozi kategorija' });
    http.expectOne({ method: 'GET', url }).flush([predlog]);
    const tab = await tabs.getSelectedTab();
    await (await tab.getHarness(MatButtonHarness.with({ text: 'Obradi' }))).click();

    const odluka = await tab.getHarness(
      MatSelectHarness.with({ selector: '[formcontrolname="odluka"]' }),
    );
    await odluka.clickOptions({ text: 'Predloži drugu kategoriju' });
    const sacuvaj = await tab.getHarness(MatButtonHarness.with({ text: 'Sačuvaj odluku' }));
    expect(await sacuvaj.isDisabled()).toBe(true);

    const kategorija = await tab.getHarness(
      MatSelectHarness.with({ selector: '[formcontrolname="kategorijaId"]' }),
    );
    await kategorija.clickOptions({ text: 'Kategorija 02' });
    await sacuvaj.click();
    const zahtev = http.expectOne({ method: 'POST', url: `${url}/41/odluka` });
    expect(zahtev.request.body).toEqual({
      odluka: 'PREDLOZI_DRUGU',
      kategorijaId: 2,
      odgovor: null,
    });
    zahtev.flush({ ...predlog, status: 'ODBIJEN', usvojenaKategorija: 'Kategorija 02' });

    const tabela = await tab.getHarness(MatTableHarness);
    expect((await tabela.getCellTextByIndex())[0][4]).toBe('Predložena druga kategorija');
    expect(await tab.getTextContent()).toContain('Odluka je sačuvana i korisnik je obavešten.');
    http.verify();
  });

  it('pretražuje, sortira i menja strane u tabeli', async () => {
    const tabs = await loader.getHarness(MatTabGroupHarness);
    await tabs.selectTab({ label: 'Kategorije namirnica' });
    const tab = await tabs.getSelectedTab();
    const table = await tab.getHarness(MatTableHarness);
    const paginator = await tab.getHarness(MatPaginatorHarness);
    const sort = await tab.getHarness(MatSortHarness);
    const [naziv] = await sort.getSortHeaders({ label: 'Naziv' });

    expect(await table.getRows()).toHaveLength(10);
    await paginator.goToNextPage();
    expect(await table.getRows()).toHaveLength(2);

    await paginator.goToPreviousPage();
    await naziv.click();
    expect((await table.getCellTextByIndex())[0][0]).toBe('Kategorija 12');

    const search = await tab.getHarness(MatInputHarness.with({ ancestor: 'app-admin-tabela' }));
    await search.setValue('kategorija 02');
    const redovi = await table.getCellTextByIndex();
    expect(redovi).toHaveLength(1);
    expect(redovi[0].slice(0, 2)).toEqual(['Kategorija 02', 'Aktivno']);
  });

  it('prikazuje opis i status postojećeg alergena', async () => {
    const tabs = await loader.getHarness(MatTabGroupHarness);
    await tabs.selectTab({ label: 'Alergeni' });
    const tab = await tabs.getSelectedTab();
    const table = await tab.getHarness(MatTableHarness);

    expect((await table.getCellTextByIndex())[0].slice(0, 3)).toEqual([
      'Gluten',
      'Pšenica',
      'Neaktivno',
    ]);
  });

  it('dodaje alergen sa opisom i ponovo prikazuje vezu pri izmeni', async () => {
    const tabs = await loader.getHarness(MatTabGroupHarness);
    await tabs.selectTab({ label: 'Alergeni' });
    const tab = await tabs.getSelectedTab();
    const naziv = await tab.getHarness(
      MatInputHarness.with({ selector: 'input[maxlength="100"]' }),
    );
    const opis = await tab.getHarness(MatInputHarness.with({ selector: 'textarea' }));
    const namirnice = await tab.getHarness(MatSelectHarness);
    await naziv.setValue('Novi alergen');
    await opis.setValue('Novi opis');
    await namirnice.open();
    await namirnice.clickOptions({ text: 'Pšenično brašno' });
    await namirnice.close();
    await (await tab.getHarness(MatButtonHarness.with({ text: 'Dodaj' }))).click();

    const izmeni = await tab.getHarness(
      MatButtonHarness.with({ selector: '[aria-label="Izmeni Novi alergen"]' }),
    );
    await izmeni.click();
    expect(await naziv.getValue()).toBe('Novi alergen');
    expect(await opis.getValue()).toBe('Novi opis');
    expect(await namirnice.getValueText()).toBe('Pšenično brašno');
  });

  it('dodaje aktivan tip jela i odmah ga prikazuje u tabeli', async () => {
    const tabs = await loader.getHarness(MatTabGroupHarness);
    const tab = await tabs.getSelectedTab();
    const input = await tab.getHarness(
      MatInputHarness.with({ ancestor: 'app-admin-forma-stavke' }),
    );
    const button = await tab.getHarness(MatButtonHarness.with({ text: 'Dodaj' }));

    expect(await button.isDisabled()).toBe(true);
    await input.setValue('  Čorba  ');
    await button.click();

    const table = await tab.getHarness(MatTableHarness);
    const redovi = await table.getCellTextByIndex();
    expect(redovi).toHaveLength(1);
    expect(redovi[0].slice(0, 2)).toEqual(['Čorba', 'Aktivno']);
    expect(await input.getValue()).toBe('');
  });

  it('popunjava formu i menja naziv postojećeg reda', async () => {
    const tabs = await loader.getHarness(MatTabGroupHarness);
    await tabs.selectTab({ label: 'Kategorije namirnica' });
    const tab = await tabs.getSelectedTab();
    const izmeni = await tab.getHarness(
      MatButtonHarness.with({ selector: '[aria-label="Izmeni Kategorija 01"]' }),
    );
    await izmeni.click();

    const input = await tab.getHarness(
      MatInputHarness.with({ ancestor: 'app-admin-forma-stavke' }),
    );
    expect(await input.getValue()).toBe('Kategorija 01');
    await input.setValue('Ažurirana kategorija');
    const sacuvaj = await tab.getHarness(MatButtonHarness.with({ text: 'Sačuvaj izmenu' }));
    await sacuvaj.click();

    const table = await tab.getHarness(MatTableHarness);
    const prveStavke = await table.getCellTextByIndex();
    expect(prveStavke[0].slice(0, 2)).toEqual(['Ažurirana kategorija', 'Aktivno']);
  });

  it('deaktivira stavku samo kad je potvrđeno u dijalogu', async () => {
    const tabs = await loader.getHarness(MatTabGroupHarness);
    await tabs.selectTab({ label: 'Kategorije namirnica' });
    const tab = await tabs.getSelectedTab();
    const tabela = await tab.getHarness(MatTableHarness);
    const deaktiviraj = await tab.getHarness(
      MatButtonHarness.with({ selector: '[aria-label="Deaktiviraj Kategorija 01"]' }),
    );
    const rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);

    await deaktiviraj.click();
    const potvrda = await rootLoader.getHarness(MatDialogHarness);
    expect(await potvrda.getTitleText()).toBe('Deaktivacija stavke');
    expect(await potvrda.getContentText()).toBe('Deaktivirati „Kategorija 01“?');
    await (await potvrda.getHarness(MatButtonHarness.with({ text: 'Odustani' }))).click();
    expect((await tabela.getCellTextByIndex())[0][1]).toBe('Aktivno');

    await deaktiviraj.click();
    const ponovnaPotvrda = await rootLoader.getHarness(MatDialogHarness);
    await (await ponovnaPotvrda.getHarness(MatButtonHarness.with({ text: 'Deaktiviraj' }))).click();
    expect((await tabela.getCellTextByIndex())[0][1]).toBe('Neaktivno');
  });

  it('ponovo aktivira postojeći red kada se ponovo unese njegov naziv', async () => {
    const tabs = await loader.getHarness(MatTabGroupHarness);
    await tabs.selectTab({ label: 'Tipovi obroka' });
    const tab = await tabs.getSelectedTab();
    const table = await tab.getHarness(MatTableHarness);
    const input = await tab.getHarness(
      MatInputHarness.with({ ancestor: 'app-admin-forma-stavke' }),
    );
    const dodaj = await tab.getHarness(MatButtonHarness.with({ text: 'Dodaj' }));

    expect((await table.getCellTextByIndex())[0].slice(0, 2)).toEqual(['Užina', 'Neaktivno']);
    await input.setValue('Užina');
    await dodaj.click();

    const redovi = await table.getCellTextByIndex();
    expect(redovi).toHaveLength(1);
    expect(redovi[0].slice(0, 2)).toEqual(['Užina', 'Aktivno']);
    expect(await tab.getTextContent()).toContain('Stavka je ponovo aktivirana.');
  });
});
