import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Evidencija } from './evidencija';
import { EvidencijaModule } from './evidencija.module';

describe('Evidencija', () => {
  let component: Evidencija;
  let fixture: ComponentFixture<Evidencija>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EvidencijaModule],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Evidencija);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
