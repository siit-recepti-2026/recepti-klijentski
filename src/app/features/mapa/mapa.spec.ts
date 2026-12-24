import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Mapa } from './mapa';
import { MapaService } from './mapa.service';

describe('Mapa', () => {
  let component: Mapa;
  let fixture: ComponentFixture<Mapa>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [Mapa],
      imports: [MatButtonToggleModule, MatAutocompleteModule, MatFormFieldModule, MatInputModule],
      providers: [provideRouter([]), { provide: MapaService, useValue: { recepti: () => of([]) } }],
    }).compileComponents();

    fixture = TestBed.createComponent(Mapa);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.leaflet-control-zoom')).not.toBeNull();
  });

  it('pretražuje zemlje i regione bez obzira na velika slova i dijakritike', () => {
    component.upit.set('MADJARSKA');
    expect(component.predlozi().map(lokacija => lokacija.naziv)).toEqual(['Mađarska']);
    component.upit.set('vojvodina');
    expect(component.predlozi().map(lokacija => lokacija.naziv)).toEqual(['Vojvodina, Srbija']);
    component.upit.set('nepoznata lokacija');
    expect(component.predlozi()).toHaveLength(0);
  });
});
