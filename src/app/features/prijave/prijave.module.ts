import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';

import { SharedModule } from '../../shared/shared.module';
import { PrijaveRoutingModule } from './prijave-routing.module';
import { Prijave } from './prijave';

@NgModule({
  declarations: [Prijave],
  imports: [
    CommonModule,
    RouterModule,
    PrijaveRoutingModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatTableModule,
    SharedModule,
  ],
})
export class PrijaveModule {}
