import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';

import { RouterModule } from '@angular/router';
import { AuthRoutingModule } from './auth-routing.module';
import { Aktivacija } from './aktivacija/aktivacija';
import { Auth } from './auth';
import { Prijava } from './prijava/prijava';
import { PromenaLozinke } from './promena-lozinke/promena-lozinke';
import { ResetLozinke } from './reset-lozinke/reset-lozinke';
import { Registracija } from './registracija/registracija';
import { ZaboravljenaLozinka } from './zaboravljena-lozinka/zaboravljena-lozinka';

@NgModule({
  declarations: [
    Auth,
    Registracija,
    Aktivacija,
    Prijava,
    PromenaLozinke,
    ZaboravljenaLozinka,
    ResetLozinke,
  ],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    AuthRoutingModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
  ],
})
export class AuthModule {}
