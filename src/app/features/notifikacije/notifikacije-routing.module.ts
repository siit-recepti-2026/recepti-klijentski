import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { Notifikacije } from './notifikacije';
import { PredlogOdluka } from './predlog-odluka';

const routes: Routes = [
  { path: 'predlog/:id', component: PredlogOdluka, title: 'Odluka o predlogu | Recepti' },
  { path: '', component: Notifikacije },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class NotifikacijeRoutingModule {}
