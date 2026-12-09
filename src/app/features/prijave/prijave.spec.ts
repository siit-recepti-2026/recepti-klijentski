import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RouterModule } from '@angular/router';
import { Prijave } from './prijave';
import { PrijaveModule } from './prijave.module';

describe('Prijave', () => {
  let component: Prijave;
  let fixture: ComponentFixture<Prijave>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrijaveModule, RouterModule.forRoot([])],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Prijave);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
