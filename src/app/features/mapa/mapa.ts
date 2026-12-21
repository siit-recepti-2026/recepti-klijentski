import { DOCUMENT, LocationStrategy } from '@angular/common';
import { AfterViewInit, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { CircleMarker, FeatureGroup, LatLngTuple, Map as LeafletMap, circleMarker, featureGroup, map, tileLayer } from 'leaflet';
import { Subscription } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GRUPE_REGIONA } from '../../core/data/regioni';
import { LokacijaOdgovor } from '../../core/models/profil.models';
import { ADRESA_SERVERA } from '../../core/services/slika.service';
import { MapaService, NacinPrikazaMape, ReceptNaMapi } from './mapa.service';

interface LokacijaPretrage {
  drzava: string;
  region: string | null;
  naziv: string;
  tacke: LatLngTuple[];
}

function normalizuj(naziv: string): string {
  return naziv.trim().toLocaleLowerCase('sr-Latn').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'dj');
}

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
  private readonly router = inject(Router);
  private readonly location = inject(LocationStrategy);
  private mapa!: LeafletMap;
  private oznake!: FeatureGroup;
  private readonly oznakeRecepata = new Map<number, CircleMarker>();
  private zahtev?: Subscription;

  readonly prema = signal<NacinPrikazaMape>('REGION_AUTORA');
  private readonly sviRecepti = signal<ReceptNaMapi[]>([]);
  readonly recepti = signal<ReceptNaMapi[]>([]);
  readonly upit = signal('');
  readonly izabranaLokacija = signal<LokacijaPretrage | null>(null);
  readonly predlozi = computed(() => {
    const upit = normalizuj(this.upit());
    return this.lokacije().filter(lokacija => normalizuj(lokacija.naziv).includes(upit));
  });
  private readonly lokacije = computed(() => {
    const lokacije = new Map<string, LokacijaPretrage>();
    const izvori = [
      ...GRUPE_REGIONA.flatMap(grupa => grupa.regioni.map(region => region.lokacija)),
      ...this.sviRecepti(),
    ];
    const dodaj = (drzava: string, region: string | null, tacka: LatLngTuple) => {
      const kljuc = JSON.stringify([normalizuj(drzava), normalizuj(region ?? '')]);
      let lokacija = lokacije.get(kljuc);
      if (!lokacija) {
        lokacija = { drzava, region, naziv: region ? region + ', ' + drzava : drzava, tacke: [] };
        lokacije.set(kljuc, lokacija);
      }
      lokacija.tacke.push(tacka);
    };
    for (const izvor of izvori) {
      const tacka: LatLngTuple = [izvor.geografskaSirina, izvor.geografskaDuzina];
      dodaj(izvor.drzava, null, tacka);
      if (izvor.region) {
        dodaj(izvor.drzava, izvor.region, tacka);
      }
    }
    return [...lokacije.values()].sort((a, b) => a.naziv.localeCompare(b.naziv, 'sr-Latn'));
  });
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
    this.sviRecepti.set([]);
    this.recepti.set([]);
    this.oznakeRecepata.clear();
    this.oznake.clearLayers();
    this.zahtev = this.mapaService.recepti(this.prema()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (recepti) => {
        this.sviRecepti.set(recepti);
        this.osveziPrikaz();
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

  nazivLokacije(lokacija: LokacijaPretrage | string | null): string {
    return typeof lokacija === 'string' ? lokacija : lokacija?.naziv ?? '';
  }

  izaberiLokaciju(lokacija: LokacijaPretrage): void {
    this.izabranaLokacija.set(lokacija);
    this.upit.set(lokacija.naziv);
    this.osveziPrikaz();
  }

  ocistiPretragu(): void {
    this.izabranaLokacija.set(null);
    this.upit.set('');
    this.osveziPrikaz();
  }

  private osveziPrikaz(): void {
    const lokacija = this.izabranaLokacija();
    const recepti = lokacija
      ? this.sviRecepti().filter(recept => normalizuj(recept.drzava) === normalizuj(lokacija.drzava)
          && (!lokacija.region || normalizuj(recept.region ?? '') === normalizuj(lokacija.region)))
      : this.sviRecepti();
    this.recepti.set(recepti);
    this.oznakeRecepata.clear();
    this.oznake.clearLayers();
    this.oznaciRecepte(recepti);
    if (lokacija && recepti.length === 0) {
      this.mapa.fitBounds(lokacija.tacke, { maxZoom: lokacija.region ? 9 : 6, padding: [36, 36] });
    }
  }

  prikaziRecept(id: number): void {
    const oznaka = this.oznakeRecepata.get(id);
    if (oznaka) {
      this.mapa.setView(oznaka.getLatLng(), Math.max(8, this.mapa.getZoom()));
      oznaka.openPopup();
    }
  }

  mesto(recept: LokacijaOdgovor): string {
    return [...new Set([recept.grad, recept.region, recept.drzava].filter(Boolean))].join(', ');
  }

  private oznaciRecepte(recepti: ReceptNaMapi[]): void {
    for (const recept of recepti) {
      const oznaka = circleMarker([recept.geografskaSirina, recept.geografskaDuzina], {
        radius: 8,
        color: '#fffbf4',
        weight: 2,
        fillColor: '#565449',
        fillOpacity: 1,
      }).bindPopup(this.sadrzajRecepta(recept)).addTo(this.oznake);
      this.oznakeRecepata.set(recept.id, oznaka);
    }
    const granice = this.oznake.getBounds();
    if (granice.isValid()) {
      this.mapa.fitBounds(granice, { maxZoom: 9, padding: [36, 36] });
    }
  }

  private sadrzajRecepta(recept: ReceptNaMapi): HTMLElement {
    const sadrzaj = this.document.createElement('div');
    sadrzaj.className = 'mapa-recept';
    const link = this.document.createElement('a');
    const putanja = this.router.createUrlTree(['/recepti', recept.id]);
    link.href = this.location.prepareExternalUrl(this.router.serializeUrl(putanja));
    link.addEventListener('click', (event) => {
      if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        void this.router.navigateByUrl(putanja);
      }
    });
    if (recept.glavnaFotografija) {
      const slika = this.document.createElement('img');
      slika.src = ADRESA_SERVERA + recept.glavnaFotografija;
      slika.alt = recept.naziv;
      link.append(slika);
    }
    const naziv = this.document.createElement('strong');
    naziv.textContent = recept.naziv;
    link.append(naziv);
    sadrzaj.append(link);

    const informacije = [
      'Autor: ' + recept.autor,
      'Tip jela: ' + recept.tipJela,
      'Poreklo: ' + (recept.poreklo ? this.mesto(recept.poreklo) : 'Nije navedeno'),
      'Lokacija na mapi: ' + this.mesto(recept),
    ];
    if (recept.brojOcena > 0) {
      informacije.push('Ocena: ' + recept.prosecnaOcena.toFixed(1) + ' / 5 (' + recept.brojOcena + ')');
    }
    for (const informacija of informacije) {
      const red = this.document.createElement('div');
      red.textContent = informacija;
      sadrzaj.append(red);
    }
    return sadrzaj;
  }
}
