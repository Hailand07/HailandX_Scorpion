import { describe, expect, it } from 'vitest';
import { moisPrecedents } from './controle';

describe('rapports mensuels (C8)', () => {
  it('12 mois, le mois en cours d’abord, en passant l’année', () => {
    const m = moisPrecedents(new Date('2026-02-15T10:00:00Z'), 3);
    expect(m.map((x) => x.debut.slice(0, 10))).toEqual(['2026-02-01', '2026-01-01', '2025-12-01']);
    expect(m[0]!.fin.slice(0, 10)).toBe('2026-03-01');
    expect(m[2]!.libelle).toBe('décembre 2025');
  });
});
