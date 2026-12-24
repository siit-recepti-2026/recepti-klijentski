import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';

export interface PodaciPregledaSlike {
  //Pune adrese slika (sa adresom servera)
  slike: string[];
  //Slika koja se prva prikazuje
  indeks: number;
  opis: string;
}

//Uvecan prikaz fotografije u dijalogu; strelice (i tasteri levo/desno) listaju ostale slike iz iste grupe (S2-10)
@Component({
  selector: 'app-pregled-slike',
  standalone: false,
  templateUrl: './pregled-slike.html',
  styleUrl: './pregled-slike.scss',
  host: {
    '(document:keydown.arrowleft)': 'prethodna()',
    '(document:keydown.arrowright)': 'sledeca()',
  },
})
export class PregledSlike {
  protected readonly podaci = inject<PodaciPregledaSlike>(MAT_DIALOG_DATA);

  protected readonly indeks = signal(this.podaci.indeks);
  protected readonly trenutna = computed(() => this.podaci.slike[this.indeks()]);
  protected readonly vise = this.podaci.slike.length > 1;

  //Posle poslednje slike ide prva, i obrnuto
  protected prethodna(): void {
    const broj = this.podaci.slike.length;
    this.indeks.update((indeks) => (indeks - 1 + broj) % broj);
  }

  protected sledeca(): void {
    this.indeks.update((indeks) => (indeks + 1) % this.podaci.slike.length);
  }
}
