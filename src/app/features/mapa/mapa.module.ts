import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';

import { MapaRoutingModule } from './mapa-routing.module';
import { Mapa } from './mapa';

@NgModule({
  declarations: [Mapa],
  imports: [CommonModule, MatButtonModule, MapaRoutingModule],
})
export class MapaModule {}
