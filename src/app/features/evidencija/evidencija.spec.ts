import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { environment } from '../../../environments/environment';
import { Evidencija } from './evidencija';
import { EvidencijaModule } from './evidencija.module';

describe('Evidencija', () => {
  let component: Evidencija;
  let fixture: ComponentFixture<Evidencija>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EvidencijaModule],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Evidencija);
    component = fixture.componentInstance;
    fixture.detectChanges();
    http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.apiUrl}/evidencija`).flush([]);
  });

  afterEach(() => http.verify());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('šalje predlog sa izabranom namirnicom i bez objašnjenja', async () => {
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const root = TestbedHarnessEnvironment.documentRootLoader(fixture);
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Predloži kategoriju' }))).click();
    http.expectOne(`${environment.apiUrl}/namirnice`).flush([{ id: 7, naziv: 'Paradajz' }]);
    const dijalog = await root.getHarness(MatDialogHarness);
    const opcije = await dijalog.getHarness(MatSelectHarness);
    await opcije.open();
    await opcije.clickOptions({ text: 'Paradajz' });
    const naziv = await dijalog.getHarness(MatInputHarness.with({ selector: 'input' }));
    await naziv.setValue('  Plodovito povrće  ');
    await (await dijalog.getHarness(MatButtonHarness.with({ text: 'Pošalji predlog' }))).click();

    const zahtev = http.expectOne({ url: `${environment.apiUrl}/predlozi-kategorija`, method: 'POST' });
    expect(zahtev.request.body).toEqual({ namirnicaId: 7, predlozeniNaziv: 'Plodovito povrće', objasnjenje: null });
    zahtev.flush({ id: 1 }, { status: 201, statusText: 'Created' });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Predlog kategorije je poslat.');
    });
  });
});
