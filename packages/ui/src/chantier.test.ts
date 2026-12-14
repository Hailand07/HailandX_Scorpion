import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { centrerChantier, arreterChantier } from './chantier';

/** Carte factice : bâtiments « chargés » (tuiles), états posés, événements `sourcedata`. */
function carteFactice() {
  const features: { id: number; geometry: GeoJSON.Polygon }[] = [];
  const etats = new Map<number, { k: number; c: number }>();
  const ecouteurs: ((e: unknown) => void)[] = [];
  const carte = {
    getSource: () => ({}),
    querySourceFeatures: () => features,
    setFeatureState: (f: { id: number }, s: { k: number; c: number }) => etats.set(f.id, s),
    removeFeatureState: () => etats.clear(),
    on: (_: string, f: (e: unknown) => void) => ecouteurs.push(f),
    off: () => undefined,
  };
  const carre = (lng: number, lat: number): GeoJSON.Polygon => ({ type: 'Polygon', coordinates: [[[lng, lat], [lng + 0.0001, lat], [lng + 0.0001, lat + 0.0001], [lng, lat + 0.0001], [lng, lat]]] });
  return {
    carte, etats,
    ajouter: (id: number, lng: number, lat: number) => { features.push({ id, geometry: carre(lng, lat) }); },
    nouvelleTuile: () => ecouteurs.forEach((f) => f({ sourceId: 'rues', tile: {} })),
  };
}

describe('chantier de navigation (§110, §114)', () => {
  let images: FrameRequestCallback[] = [];
  let t = 1000;
  beforeEach(() => {
    images = []; t = 1000;
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { images.push(f); return images.length; });
    vi.stubGlobal('performance', { now: () => t });
  });
  afterEach(() => vi.unstubAllGlobals());
  /** Fait avancer le temps image par image (16 ms). */
  const avancer = (ms: number) => { for (let fin = t + ms; t < fin;) { t += 16; const f = images.shift(); if (!f) return; f(t); } };

  it('relit les bâtiments des nouvelles tuiles pendant le trajet : ils s’élèvent aussi plus loin', () => {
    const f = carteFactice();
    f.ajouter(1, -13.6455, 9.6045); // au départ, sous le livreur
    centrerChantier(f.carte as never, [-13.6455, 9.6045]);
    avancer(5000);
    expect(f.etats.get(1)?.k).toBe(1);
    // Le livreur avance de ~1 km : une nouvelle tuile arrive avec un bâtiment sous lui.
    f.ajouter(2, -13.6455, 9.6135);
    f.nouvelleTuile();
    centrerChantier(f.carte as never, [-13.6455, 9.6135]);
    avancer(6000);
    expect(f.etats.get(2)?.k).toBe(1); // avant la correction : jamais relu, resté à plat
    expect(f.etats.get(1)?.k).toBe(0); // l'ancien est redescendu
    arreterChantier(f.carte as never);
  });

  it('ne touche pas aux bâtiments hors du cercle qui n’ont jamais bougé', () => {
    const f = carteFactice();
    f.ajouter(3, -13.6455, 9.6045);
    f.ajouter(4, -13.6455 + 0.0025, 9.6045); // ~275 m : hors du cercle et de la trace
    centrerChantier(f.carte as never, [-13.6455, 9.6045]);
    avancer(5000);
    expect(f.etats.has(4)).toBe(false);
    arreterChantier(f.carte as never);
  });
});
