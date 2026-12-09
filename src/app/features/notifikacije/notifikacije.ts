import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, merge, startWith, switchMap } from 'rxjs';
import { NotifikacijeUzivo } from '../../core/services/notifikacije-uzivo';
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
  private readonly uzivo = inject(NotifikacijeUzivo);
  private readonly osvezi = new Subject<void>();

  protected readonly notifikacije = signal<SistemskaNotifikacija[] | null>(null);
  protected readonly greska = signal(false);
  protected readonly greskaStatusa = signal(false);
  protected readonly menjamStatus = signal<ReadonlySet<number>>(new Set());

  ngOnInit(): void {
    merge(this.osvezi, this.uzivo.promene$).pipe(
      startWith(undefined),
      switchMap(() => {
        this.greska.set(false);
        return this.service.moje().pipe(catchError(() => {
          this.greska.set(true);
          return EMPTY;
        }));
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((notifikacije) => this.notifikacije.set(notifikacije));
  }

  protected ucitaj(): void {
    this.osvezi.next();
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
      next: () => {
        this.notifikacije.update((lista) =>
          lista?.map((n) => n.id === id ? { ...n, procitana: !procitana } : n) ?? null);
        this.ucitaj();
      },
      error: () => this.greskaStatusa.set(true),
    });
  }
}
