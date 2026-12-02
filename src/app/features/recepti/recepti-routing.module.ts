import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Recepti } from './recepti';
import { DetaljiRecepta } from './detalji-recepta/detalji-recepta';

//Stranica recepta (/recepti/5) je javna, kao i pocetna strana sa koje se do nje dolazi
const routes: Routes = [
  { path: '', component: Recepti },
  { path: ':id', component: DetaljiRecepta, title: 'Recept | Recepti' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ReceptiRoutingModule {}
