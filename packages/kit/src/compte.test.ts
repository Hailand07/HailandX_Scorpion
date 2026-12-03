import { describe, expect, it } from 'vitest';
import { telMasque } from './compte';

describe('Compte Hailand', () => {
  it('numéro masqué', () => {
    expect(telMasque('224622112233')).toBe('+224 622 •• •• 33');
    expect(telMasque('+224622112233')).toBe('+224 622 •• •• 33');
    expect(telMasque(null)).toBe('');
  });
});
