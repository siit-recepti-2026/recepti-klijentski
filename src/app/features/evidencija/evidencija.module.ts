import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';

import { EvidencijaRoutingModule } from './evidencija-routing.module';
import { Evidencija } from './evidencija';

@NgModule({
  declarations: [Evidencija],
  imports: [
    CommonModule,
    EvidencijaRoutingModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatTableModule,
  ],
})
export class EvidencijaModule {}
