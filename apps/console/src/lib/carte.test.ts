import { describe, expect, it } from 'vitest';
import { COULEUR, couchesCarte, couchesTrajet, perdu, type CarteDirect, type Trajet } from './carte';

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
