import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { gostGuard, prijavljenGuard } from '../../core/guards/auth.guards';
import { Aktivacija } from './aktivacija/aktivacija';
import { Auth } from './auth';
import { Prijava } from './prijava/prijava';
import { PromenaLozinke } from './promena-lozinke/promena-lozinke';
import { Registracija } from './registracija/registracija';

const routes: Routes = [
  {
    path: '',
    component: Auth,
    canActivateChild: [gostGuard],
    children: [
      { path: 'prijava', component: Prijava, title: 'Prijava | Recepti' },
      { path: 'registracija', component: Registracija, title: 'Registracija | Recepti' },
      { path: 'aktivacija', component: Aktivacija, title: 'Aktivacija naloga | Recepti' },
      { path: '', pathMatch: 'full', redirectTo: 'prijava' },
    ],
  },
  //Isti okvir, ali za prijavljenog korisnika
  {
    path: '',
    component: Auth,
    canActivateChild: [prijavljenGuard],
    children: [
      { path: 'promena-lozinke', component: PromenaLozinke, title: 'Promena lozinke | Recepti' },
    ],
  },
];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class AuthRoutingModule {}
