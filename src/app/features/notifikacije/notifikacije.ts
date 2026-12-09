import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { NotifikacijeService, SistemskaNotifikacija } from './notifikacije.service';

@Component({
  selector: 'app-notifikacije',
  standalone: false,
  styleUrl: './notifikacije.scss',
  templateUrl: './notifikacije.html',
})
export class Notifikacije implements OnInit {
  private readonly service = inject(NotifikacijeService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly notifikacije = signal<SistemskaNotifikacija[] | null>(null);
  protected readonly greska = signal(false);
  protected readonly greskaStatusa = signal(false);
  protected readonly menjamStatus = signal<ReadonlySet<number>>(new Set());

  ngOnInit(): void {
    this.ucitaj();
  }

  protected ucitaj(): void {
    this.greska.set(false);
    this.service.moje().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (notifikacije) => this.notifikacije.set(notifikacije),
      error: () => this.greska.set(true),
    });
  }

  protected promeniStatus(notifikacija: SistemskaNotifikacija): void {
    const { id, procitana } = notifikacija;
    if (this.menjamStatus().has(id)) {
      return;
    }
    this.greskaStatusa.set(false);
    this.menjamStatus.update((ids) => new Set([...ids, id]));
    this.service.promeniStatus(id, !procitana).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.menjamStatus.update((ids) => {
        const sledeci = new Set(ids);
        sledeci.delete(id);
        return sledeci;
      })),
    ).subscribe({
      next: () => this.notifikacije.update((lista) =>
        lista?.map((n) => n.id === id ? { ...n, procitana: !procitana } : n) ?? null),
      error: () => this.greskaStatusa.set(true),
    });
  }
}
