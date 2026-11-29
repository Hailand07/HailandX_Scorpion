import { describe, expect, it } from 'vitest';
import { compter, enLigne, groupeOf, maskCode, maskPhone } from './smsConsole';

describe('Console SMS (§76)', () => {
  it('numéro masqué, code de remise masqué', () => {
    expect(maskPhone('+224612746342')).toBe('+224 6•• •• 63 42');
    expect(maskPhone('+33612345678')).toBe('+•••••••5678');
    expect(maskCode('HailandX : votre colis X est en route. Code de remise : 4821, à donner au livreur seulement.')).toContain('Code de remise : ••••,');
    expect(maskCode('… Il attend 10 min, puis le rapporte. Code : 4821.')).toContain('Code : ••••.');
  });
  it('groupes et taux de remise', () => {
    expect(groupeOf('abandonne')).toBe('echec');
    expect(groupeOf('envoi')).toBe('attente');
    expect(compter(['remis', 'remis', 'envoye', 'echec', 'a_envoyer', 'simule'])).toEqual({ total: 6, remis: 2, envoye: 1, attente: 1, echec: 1, simule: 1, tauxRemise: 50 });
    expect(compter(['simule']).tauxRemise).toBeNull();
  });
  it('téléphone en ligne : vu il y a moins de 10 min', () => {
    const now = Date.parse('2026-12-05T10:00:00Z');
    expect(enLigne('2026-12-05T09:55:00Z', now)).toBe(true);
    expect(enLigne('2026-12-05T09:40:00Z', now)).toBe(false);
    expect(enLigne(null, now)).toBe(false);
  });
});
