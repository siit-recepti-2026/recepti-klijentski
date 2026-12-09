import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatStepperModule } from '@angular/material/stepper';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';

import { DijalogPrijave } from './dijalog-prijave/dijalog-prijave';
import { ReceptiRoutingModule } from './recepti-routing.module';
import { Recepti } from './recepti';
import { DetaljiRecepta } from './detalji-recepta/detalji-recepta';
import { IzborSlika } from './izbor-slika/izbor-slika';
import { NoviRecept } from './novi-recept/novi-recept';

@NgModule({
  declarations: [Recepti, DetaljiRecepta, NoviRecept, IzborSlika, DijalogPrijave],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    ReceptiRoutingModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatStepperModule,
    MatDialogModule,
    MatSnackBarModule,
  ],
})
export class ReceptiModule {}
