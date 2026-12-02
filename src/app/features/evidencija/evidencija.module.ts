import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { SharedModule } from '../../shared/shared.module';

import { EvidencijaRoutingModule } from './evidencija-routing.module';
import { Evidencija } from './evidencija';
import { FormaStavke } from './forma-stavke/forma-stavke';
import { PredlogKategorije } from './predlog-kategorije/predlog-kategorije';

@NgModule({
  declarations: [Evidencija, FormaStavke, PredlogKategorije],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    EvidencijaRoutingModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatDatepickerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatTableModule,
    SharedModule,
  ],
  //Kalendar na srpskom (nazivi meseci, nedelja pocinje ponedeljkom)
  providers: [provideNativeDateAdapter(), { provide: MAT_DATE_LOCALE, useValue: 'sr-Latn-RS' }],
})
export class EvidencijaModule {}
