import { DOCUMENT } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FeatureGroup, Map as LeafletMap, circleMarker, featureGroup, map, tileLayer } from 'leaflet';
import { environment } from '../../../environments/environment';
import { MapaService, ReceptNaMapi } from './mapa.service';

@Component({
  selector: 'app-mapa',
  standalone: false,
  styleUrl: './mapa.scss',
  templateUrl: './mapa.html',
})
export class Mapa implements AfterViewInit {
  private readonly okvir = viewChild.required<ElementRef<HTMLElement>>('mapa');
  private readonly mapaService = inject(MapaService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private mapa!: LeafletMap;
  private oznake!: FeatureGroup;

  readonly ucitavanje = signal(true);
  readonly greska = signal(false);
  readonly greskaPodloge = signal(false);
  readonly brojRecepata = signal(0);

  ngAfterViewInit(): void {
    this.mapa = map(this.okvir().nativeElement).setView([44.1, 20.9], 6);
    const podloga = tileLayer(environment.mapaPodloga, {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    podloga.on('tileerror', () => this.greskaPodloge.set(true));
    podloga.on('tileload', () => this.greskaPodloge.set(false));
    podloga.addTo(this.mapa);
    this.oznake = featureGroup().addTo(this.mapa);
    this.destroyRef.onDestroy(() => this.mapa.remove());
    this.ucitajRecepte();
  }

  ucitajRecepte(): void {
    this.ucitavanje.set(true);
    this.greska.set(false);
    this.mapaService.recepti().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (recepti) => {
        this.oznaciRecepte(recepti);
        this.brojRecepata.set(recepti.length);
        this.ucitavanje.set(false);
      },
      error: () => {
        this.greska.set(true);
        this.ucitavanje.set(false);
      },
    });
  }

  private oznaciRecepte(recepti: ReceptNaMapi[]): void {
    this.oznake.clearLayers();
    for (const recept of recepti) {
      const sadrzaj = this.document.createElement('div');
      const naziv = this.document.createElement('strong');
      naziv.textContent = recept.naziv;
      const mesto = this.document.createElement('div');
      mesto.textContent = [recept.grad, recept.region, recept.drzava].filter(Boolean).join(', ');
      sadrzaj.append(naziv, mesto);

      circleMarker([recept.geografskaSirina, recept.geografskaDuzina], {
        radius: 8,
        color: '#fffbf4',
        weight: 2,
        fillColor: '#565449',
        fillOpacity: 1,
      }).bindPopup(sadrzaj).addTo(this.oznake);
    }
    const granice = this.oznake.getBounds();
    if (granice.isValid()) {
      this.mapa.fitBounds(granice, { maxZoom: 9, padding: [36, 36] });
    }
  }
}
