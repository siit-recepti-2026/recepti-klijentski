import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { MapaRoutingModule } from './mapa-routing.module';
import { Mapa } from './mapa';

@NgModule({
  declarations: [Mapa],
  imports: [
    CommonModule, MatButtonModule, MatButtonToggleModule, MatAutocompleteModule,
    MatFormFieldModule, MatInputModule, MapaRoutingModule,
  ],
})
export class MapaModule {}
