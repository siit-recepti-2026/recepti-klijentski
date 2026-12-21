import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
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
      imports: [MatButtonToggleModule],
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
});
