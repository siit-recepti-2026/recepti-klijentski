import { DOCUMENT } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CircleMarker, FeatureGroup, Map as LeafletMap, circleMarker, featureGroup, map, tileLayer } from 'leaflet';
import { Subscription } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MapaService, NacinPrikazaMape, ReceptNaMapi } from './mapa.service';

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
  private readonly oznakeRecepata = new Map<number, CircleMarker>();
  private zahtev?: Subscription;

  readonly prema = signal<NacinPrikazaMape>('REGION_AUTORA');
  readonly recepti = signal<ReceptNaMapi[]>([]);
  readonly ucitavanje = signal(true);
  readonly greska = signal(false);
  readonly greskaPodloge = signal(false);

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
    this.zahtev?.unsubscribe();
    this.ucitavanje.set(true);
    this.greska.set(false);
    this.recepti.set([]);
    this.oznakeRecepata.clear();
    this.oznake.clearLayers();
    this.zahtev = this.mapaService.recepti(this.prema()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (recepti) => {
        this.oznaciRecepte(recepti);
        this.recepti.set(recepti);
        this.ucitavanje.set(false);
      },
      error: () => {
        this.greska.set(true);
        this.ucitavanje.set(false);
      },
    });
  }

  promeniPrikaz(prema: NacinPrikazaMape): void {
    if (this.prema() !== prema) {
      this.prema.set(prema);
      this.ucitajRecepte();
    }
  }

  prikaziRecept(id: number): void {
    const oznaka = this.oznakeRecepata.get(id);
    if (oznaka) {
      this.mapa.setView(oznaka.getLatLng(), Math.max(8, this.mapa.getZoom()));
      oznaka.openPopup();
    }
  }

  mesto(recept: ReceptNaMapi): string {
    return [...new Set([recept.grad, recept.region, recept.drzava].filter(Boolean))].join(', ');
  }

  private oznaciRecepte(recepti: ReceptNaMapi[]): void {
    for (const recept of recepti) {
      const sadrzaj = this.document.createElement('div');
      const naziv = this.document.createElement('strong');
      naziv.textContent = recept.naziv;
      const mesto = this.document.createElement('div');
      mesto.textContent = this.mesto(recept);
      sadrzaj.append(naziv, mesto);

      const oznaka = circleMarker([recept.geografskaSirina, recept.geografskaDuzina], {
        radius: 8,
        color: '#fffbf4',
        weight: 2,
        fillColor: '#565449',
        fillOpacity: 1,
      }).bindPopup(sadrzaj).addTo(this.oznake);
      this.oznakeRecepata.set(recept.id, oznaka);
    }
    const granice = this.oznake.getBounds();
    if (granice.isValid()) {
      this.mapa.fitBounds(granice, { maxZoom: 9, padding: [36, 36] });
    }
  }
}
