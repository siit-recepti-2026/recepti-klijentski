import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { prijavljenGuard } from '../../core/guards/auth.guards';
import { Recepti } from './recepti';
import { DetaljiRecepta } from './detalji-recepta/detalji-recepta';
import { NoviRecept } from './novi-recept/novi-recept';

//Stranica recepta (/recepti/5) je javna, kao i pocetna strana sa koje se do nje dolazi.
//Novi recept i izmena traze prijavu i koriste istu formu. Ruta "novi" mora biti pre ":id", inace bi se "novi" citao kao id.
const routes: Routes = [
  { path: '', component: Recepti },
  {
    path: 'novi',
    component: NoviRecept,
    canActivate: [prijavljenGuard],
    title: 'Novi recept | Recepti',
  },
  {
    path: ':id/izmena',
    component: NoviRecept,
    canActivate: [prijavljenGuard],
    title: 'Izmena recepta | Recepti',
  },
  { path: ':id', component: DetaljiRecepta, title: 'Recept | Recepti' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ReceptiRoutingModule {}
