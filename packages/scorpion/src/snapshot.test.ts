import { describe, expect, it } from 'vitest';
import { hailandCodeShareText, satelliteSnapshotUrl } from './snapshot';

describe('vue satellite de l’adresse (§68, lot B)', () => {
  const sq: GeoJSON.Polygon = { type: 'Polygon', coordinates: [[[-13.6, 9.5], [-13.5999, 9.5], [-13.5999, 9.5001], [-13.6, 9.5]]] };
  it('centre, épingle et contour', () => {
    const u = satelliteSnapshotUrl('pk.test', [-13.60000049, 9.5000004], sq)!;
    expect(u).toContain('pin-l+2563eb(-13.6,9.5)');
    expect(u).toContain('/-13.6,9.5,18,0/600x320@2x');
    expect(u).toContain('geojson(');
    expect(u).toContain('access_token=pk.test');
  });
  it('contour trop long : seulement l’épingle', () => {
    const big: GeoJSON.Polygon = { type: 'Polygon', coordinates: [Array.from({ length: 900 }, (_, i) => [-13.6 + i * 1e-6, 9.5 + i * 1e-6])] };
    const u = satelliteSnapshotUrl('pk.test', [-13.6, 9.5], big)!;
    expect(u).not.toContain('geojson(');
    expect(u.length).toBeLessThan(7800);
  });
  it('sans jeton : rien', () => { expect(satelliteSnapshotUrl('', [-13.6, 9.5])).toBeNull(); });
  it('texte de partage', () => {
    expect(hailandCodeShareText('GN-CKY-RAT-012', 'Nongo · Ratoma')).toBe('Mon adresse Hailand : GN-CKY-RAT-012 (Nongo · Ratoma). Un livreur de la Flotte Hailand trouve ma porte avec ce code.');
  });
});
