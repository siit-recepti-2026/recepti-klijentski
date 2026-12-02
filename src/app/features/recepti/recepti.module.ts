import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ReceptiRoutingModule } from './recepti-routing.module';
import { Recepti } from './recepti';
import { DetaljiRecepta } from './detalji-recepta/detalji-recepta';

@NgModule({
  declarations: [Recepti, DetaljiRecepta],
  imports: [
    CommonModule,
    RouterModule,
    ReceptiRoutingModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
})
export class ReceptiModule {}
