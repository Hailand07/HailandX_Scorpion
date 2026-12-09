import { describe, expect, it } from 'vitest';
import { batimentsCarte, COULEUR, couchesCarte, couchesTrajet, perdu, VOLUME, type CarteDirect, type Trajet } from './carte';

const maintenant = Date.parse('2026-12-08T10:00:00Z');
const c: CarteDirect = {
  livreurs: [
    { id: 'l1', nom: 'Mamadou Bah', lat: 9.6, lng: -13.6, vu_le: '2026-12-08T09:58:00Z', disponible: true, vehicule: 'moto', especes_gnf: 0, mission: { id: 'p1', statut: 'retire' } },
    { id: 'l2', nom: 'Alpha', lat: 9.61, lng: -13.61, vu_le: '2026-12-08T08:00:00Z', disponible: true, vehicule: 'moto', especes_gnf: 0, mission: null },
  ],
  missions: [{ id: 'p1aaaa', statut: 'retire', livreur: 'l1', boutique: 'Kadi Wax', cree_le: '', retrait: { lat: 9.6, lng: -13.6 }, depot: { lat: 9.62, lng: -13.62 } },
    { id: 'p2bbbb', statut: 'prepare', livreur: null, boutique: 'T8', cree_le: '', retrait: { lat: 9.6, lng: -13.6 }, depot: { lat: null, lng: null } }],
  boutiques: [{ id: 's1', nom: 'Kadi Wax', vendeur: 'v1', statut: 'ouverte', lat: 9.6, lng: -13.6 }],
  a: '',
};
const tout = { livreurs: true, missions: true, boutiques: true, domiciles: true };

describe('carte en direct (C11)', () => {
  it('couleur des livreurs : en mission, perdu de vue (> 10 min)', () => {
    const { points } = couchesCarte(c, [], tout, null, maintenant);
    expect(points.find((p) => p.id === 'l:l1')!.couleur).toBe(COULEUR.enMission);
    expect(points.find((p) => p.id === 'l:l2')!.couleur).toBe(COULEUR.perdu);
    expect(perdu(null)).toBe(true);
  });
  it('missions : pointillé retrait → dépôt seulement si les deux lieux sont connus', () => {
    const { traces } = couchesCarte(c, [], tout, null, maintenant);
    expect(traces.map((t) => t.id)).toEqual(['m:p1aaaa']);
  });
  it('un seul livreur : ses missions, sans boutiques ni domiciles', () => {
    const r = couchesCarte(c, [{ client: 'u', adresse: 'a', nom: 'X', quartier: null, lat: 9.6, lng: -13.6, commandes: 1, derniere: '' }], tout, 'l1', maintenant);
    expect(r.points.map((p) => p.id).sort()).toEqual(['l:l1', 'm:p1aaaa']);
  });
  it('domiciles seulement quand la couche est demandée', () => {
    const dom = [{ client: 'u', adresse: 'a', nom: 'X', quartier: null, lat: 9.6, lng: -13.6, commandes: 1, derniere: '' }];
    expect(couchesCarte(c, dom, { ...tout, domiciles: false }, null, maintenant).points.some((p) => p.id.startsWith('d:'))).toBe(false);
    expect(couchesCarte(c, dom, tout, null, maintenant).points.some((p) => p.id === 'd:a')).toBe(true);
  });
});

describe('bâtiments en 3D (§107)', () => {
  const P = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]], niveaux: 3 };
  const c3: CarteDirect = { ...c, missions: [{ ...c.missions[0]!, retrait: { lat: 9.6, lng: -13.6, contour: P }, depot: { lat: 9.62, lng: -13.62, contour: P } }, { ...c.missions[1]!, retrait: { lat: 9.6, lng: -13.6, contour: null } }],
    boutiques: [{ ...c.boutiques[0]!, contour: P }] };
  it('retrait, dépôt et boutiques qui ont un contour ; rien sans contour', () => {
    const b = batimentsCarte(c3, tout, null, null);
    expect(b.map((x) => x.id)).toEqual(['r:p1aaaa', 'd:p1aaaa', 'b:s1']);
    expect(b.find((x) => x.id === 'd:p1aaaa')!.couleur).toBe(VOLUME.depot);
    expect(b.every((x) => !x.etiquette)).toBe(true);
  });
  it('le colis choisi porte ses étiquettes R et D ; un seul livreur : pas de boutiques', () => {
    const b = batimentsCarte(c3, tout, null, 'm:p1aaaa');
    expect(b.filter((x) => x.etiquette).map((x) => x.etiquette!.lettre)).toEqual(['R', 'D']);
    expect(batimentsCarte(c3, tout, 'l1', null).some((x) => x.id.startsWith('b:'))).toBe(false);
    expect(batimentsCarte(c3, { ...tout, missions: false, boutiques: false }, null, null)).toEqual([]);
  });
});

describe('trajets (C12)', () => {
  const t: Trajet = {
    livreur: { id: 'l1', nom: 'M', vehicule: 'moto' }, jour: '2026-12-08',
    points: [[-13.6, 9.6, 1000, 'libre', null], [-13.6, 9.61, 1060, 'libre', null], [-13.6, 9.62, 1120, 'vers_retrait', 'p1'], [-13.6, 9.63, 1180, 'vers_client', 'p1'], [-13.6, 9.70, 3000, 'vers_client', 'p1'], [-13.6, 9.71, 3060, 'vers_client', 'p1']],
    resume: { points: 6, debut: null, fin: null, distance_km: 0, en_mission_min: 0, libre_min: 0 },
    missions: [{ id: 'p1', code: 'HX-P1', statut: 'remis', boutique: 'K', accepte_le: null, retire_le: null, remis_le: null, frais_gnf: 0, distance_km: null, incident: null, retrait: { lat: 9.6, lng: -13.6 }, depot: { lat: 9.71, lng: -13.6 } }],
    jours: ['2026-12-08'],
  };
  it('tracé coupé par phase (raccordé) et par trou de plus de 10 minutes (non raccordé)', () => {
    const r = couchesTrajet(t, null, null);
    expect(r.traces.map((x) => [x.couleur, x.coords.length])).toEqual([[COULEUR.libre, 2], [COULEUR.trajet, 3], [COULEUR.trajet, 2]]);
    expect(r.ici).toEqual([-13.6, 9.71]);
  });
  it('rejeu jusqu’à un instant ; une mission choisie', () => {
    const r = couchesTrajet(t, 1120, 'p1');
    expect(r.ici).toEqual([-13.6, 9.62]);
    expect(r.points.filter((p) => p.id !== 'ici').map((p) => p.id)).toEqual(['r:p1', 'd:p1']);
    expect(couchesTrajet(t, null, 'autre').points.map((p) => p.id)).toEqual(['ici']);
  });
});
