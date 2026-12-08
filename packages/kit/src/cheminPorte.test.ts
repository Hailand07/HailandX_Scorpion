import { describe, expect, it } from 'vitest';
import { ligneJusquaPorte, texteCheminPorte, type CheminPorte } from './cheminPorte';

const c: CheminPorte = { points: [[-13.5643, 9.692], [-13.5643, 9.6922], [-13.5643, 9.69242]], longueur_m: 47, passages: 2, certifie_le: '' };

describe('chemin jusqu’à la porte (DK3)', () => {
  it('raccorde la fin de l’itinéraire au chemin quand elle est proche', () => {
    expect(ligneJusquaPorte([-13.5644, 9.6919], c)).toHaveLength(4);
  });
  it('itinéraire loin ou absent : le chemin seul ; pas de chemin : rien', () => {
    expect(ligneJusquaPorte([-13.60, 9.70], c)).toHaveLength(3);
    expect(ligneJusquaPorte(null, c)).toHaveLength(3);
    expect(ligneJusquaPorte([-13.5644, 9.6919], null)).toEqual([]);
  });
  it('texte court', () => {
    expect(texteCheminPorte(c)).toBe('Chemin Hailand jusqu’à la porte · 47 m · vérifié 2 fois');
    expect(texteCheminPorte({ ...c, passages: 1 })).toBe('Chemin Hailand jusqu’à la porte · 47 m');
  });
});
