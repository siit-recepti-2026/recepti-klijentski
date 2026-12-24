import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RouterModule } from '@angular/router';
import { Pretraga } from './pretraga';
import { PretragaModule } from './pretraga.module';

describe('Pretraga', () => {
  let component: Pretraga;
  let fixture: ComponentFixture<Pretraga>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PretragaModule, RouterModule.forRoot([])],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Pretraga);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
