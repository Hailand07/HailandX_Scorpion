import { describe, expect, it } from 'vitest';
import { apptDePorte, couchesHailand, decouper, niveauDe, texteLogement } from './batiments3d';
import { styleCarte } from './carteNuit';
import { CHANTIER, couchesVille, DESIGNS_HAILAND, DESIGNS_VILLE, vignetteDesign } from './designs3d';

// Rectangle d'environ 18 m × 11 m à Conakry (sens horaire, comme souvent dans les données).
const R: [number, number][] = [[-13.665638, 9.553968], [-13.665504, 9.553893], [-13.665546, 9.553806], [-13.665685, 9.553877], [-13.665638, 9.553968]];

describe('designs des bâtiments (§110)', () => {
  it('5 designs pour la ville, 4 pour Hailand, chacun avec sa vignette', () => {
    expect(DESIGNS_VILLE.map((d) => d.id)).toEqual(['fil', 'maquette', 'empreinte', 'projecteur', 'terre']);
    expect(DESIGNS_HAILAND.map((d) => d.id)).toEqual(['verre', 'blocs', 'ossature', 'monolithe']);
    for (const d of [...DESIGNS_VILLE, ...DESIGNS_HAILAND]) expect(vignetteDesign(d.id)).toMatch(/^<svg [^>]*>.*<polygon/);
  });
  it('chaque design de ville garde les couches bati, bati-relief, bati-toit (de nuit comme de jour)', () => {
    for (const d of DESIGNS_VILLE) for (const m of ['nuit', 'papier'] as const) {
      const ids = styleCarte(m, d.id).layers.map((l) => l.id);
      expect(ids).toEqual(expect.arrayContaining(['bati', 'bati-relief', 'bati-toit']));
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(styleCarte('nuit', 'terre')).toBe(styleCarte('nuit', 'terre')); // gardé en mémoire
  });
  it('chantier : volume et contour lus dans l’état de chaque bâtiment (aucune distance recalculée en roulant)', () => {
    for (const d of DESIGNS_VILLE) {
      const { sol, volumes } = couchesVille(d.id, 'nuit', { at: [-13.66, 9.55], chantier: true });
      const tout = JSON.stringify([sol, volumes]);
      expect(tout).not.toContain('"distance"');
      expect(JSON.stringify(sol[0]!.paint)).toContain('["feature-state","c"]');
      if (d.id !== 'empreinte') expect(JSON.stringify(volumes[0]!.paint)).toContain('["feature-state","k"]');
      // Mapbox ignore l'état d'un bâtiment mêlé au zoom : aucune expression de chantier ne dépend du zoom.
      expect(JSON.stringify([volumes[0]!.paint, volumes[1]!.paint])).not.toContain('["zoom"]');
    }
    // Réglage du fondateur : cercle resserré (90 m), construction lente (montée ≥ 2 s), contour tracé avant le volume.
    expect(CHANTIER.RAYON).toBe(90);
    expect(CHANTIER.MONTEE_MS).toBeGreaterThanOrEqual(2000);
    expect(CHANTIER.TRACE_MS).toBeLessThan(CHANTIER.MONTEE_MS);
    // Hors navigation : aucune distance (sauf le design « Projecteur » avec un centre).
    expect(JSON.stringify(couchesVille('maquette', 'nuit').volumes)).not.toContain('distance');
    expect(JSON.stringify(couchesVille('projecteur', 'papier', { at: [-13.66, 9.55], chantier: false }).volumes)).toContain('distance');
  });
  it('chaque design Hailand a ses couches, dont celle de l’appartement du client', () => {
    for (const d of DESIGNS_HAILAND) for (const m of ['nuit', 'papier'] as const) {
      const ids = couchesHailand(d.id, m).map((l) => l.id);
      expect(ids).toContain('hx-b3d-client');
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('découpe en étages et appartements', () => {
  it('niveaux : RDC + étages du relevé, sinon d’après la hauteur', () => {
    expect(decouper(R, 4).niveaux).toBe(4);
    expect(decouper(R, 4, { etages: 3 }).niveaux).toBe(4);
    expect(decouper(R, 1, { etages: 0 }).niveaux).toBe(1);
  });
  it('3 appartements : 3 tranches de même largeur, 2 cloisons qui coupent la façade avant et arrière', () => {
    const d = decouper(R, 4, { etages: 3, apparts: 3, client: { niveau: 2, appt: 2 } });
    expect(d.tranches).toHaveLength(3);
    expect(d.coupures).toHaveLength(2);
    for (const c of d.coupures) expect(c).toHaveLength(2);
    const aire = (p: [number, number][]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
    const [a, b, c] = d.tranches.map(aire);
    expect(a! + b! + c!).toBeCloseTo(aire(d.contour), 3);
    expect(d.client).toEqual({ niveau: 2, appt: 2 });
  });
  it('le client reste dans le bâtiment (étage ou appartement trop grands ramenés)', () => {
    expect(decouper(R, 2, { etages: 1, apparts: 2, client: { niveau: 5, appt: 9 } }).client).toEqual({ niveau: 1, appt: 2 });
  });
  it('porte gauche / milieu / droite → appartement ; étages lus du relevé ou du client', () => {
    // Règle d'Or HailandCode : de droite à gauche, face au palier.
    expect(apptDePorte('droite', 3)).toBe(1);
    expect(apptDePorte('milieu', 3)).toBe(2);
    expect(apptDePorte('gauche', 3)).toBe(3);
    expect(apptDePorte('202', 4)).toBe(2);
    expect(apptDePorte('003', 4)).toBe(3);
    expect(apptDePorte('droite', 1)).toBe(1);
    expect(niveauDe('RDC')).toBe(0);
    expect(niveauDe('E2')).toBe(2);
    expect(niveauDe('3')).toBe(3);
    expect(niveauDe('')).toBeNull();
    expect(texteLogement({ niveau: 2, appt: 2 }, 3)).toBe('2ᵉ étage · porte 202');
    expect(texteLogement({ niveau: 0, appt: 1 }, 2)).toBe('Rez-de-chaussée · porte 001');
    expect(texteLogement({ niveau: 1, appt: 1 }, 1)).toBe('1er étage');
  });
});
