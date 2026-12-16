import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';

import { MapaRoutingModule } from './mapa-routing.module';
import { Mapa } from './mapa';

@NgModule({
  declarations: [Mapa],
  imports: [CommonModule, MatButtonModule, MatButtonToggleModule, MapaRoutingModule],
})
export class MapaModule {}
