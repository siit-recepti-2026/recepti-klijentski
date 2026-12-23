import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';

import { SharedModule } from '../../shared/shared.module';
import { ProfilRoutingModule } from './profil-routing.module';
import { Profil } from './profil';
import { IzmenaProfila } from './izmena-profila/izmena-profila';
import { ReceptiProfila } from './recepti-profila/recepti-profila';

@NgModule({
  declarations: [Profil, IzmenaProfila, ReceptiProfila],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    ProfilRoutingModule,
    SharedModule,
    MatButtonModule,
    MatCardModule,
    MatDividerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatSelectModule,
  ],
})
export class ProfilModule {}
