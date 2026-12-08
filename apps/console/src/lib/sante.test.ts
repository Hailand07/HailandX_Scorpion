import { describe, expect, it } from 'vitest';
import { pire, resumeSante, services, type Sante } from './sante';

const T = Date.parse('2026-12-08T18:00:00Z');
const il_y_a = (min: number) => new Date(T - min * 60_000).toISOString();
const ok: Sante = {
  sms: { passerelle_hors_ligne_depuis: null, en_attente: 0, plus_ancien_en_attente: null, partis_24h: 22, echecs_24h: 0, dernier_parti: il_y_a(3) },
  paiement: { mode: 'chapchappay', dernier_paiement_en_ligne: il_y_a(90) }, resume_du_soir: '1',
  taches: [{ nom: 'hailandx-sms-minute', statut: 'succeeded', fin: il_y_a(1) }], anomalies: [],
};

describe('santé du système (§105.6)', () => {
  it('tout va bien', () => {
    const l = services(ok, T);
    expect(pire(l)).toBe('ok');
    expect(resumeSante(l, 0)).toBe('Tout fonctionne. Aucune anomalie repérée.');
    expect(l.find((x) => x.cle === 'paiement')?.texte).toBe('Chap Chap Pay · dernier paiement il y a 1 h.');
  });
  it('passerelle hors ligne, paiement en test, tâche en échec, anomalies', () => {
    const l = services({ ...ok, sms: { ...ok.sms, passerelle_hors_ligne_depuis: il_y_a(40), en_attente: 5, plus_ancien_en_attente: il_y_a(38) },
      paiement: { mode: 'chapchappay_test', dernier_paiement_en_ligne: null }, taches: [{ nom: 'hailandx-sms-bilan', statut: 'failed', fin: il_y_a(1000) }] }, T);
    expect(l.find((x) => x.cle === 'passerelle')).toMatchObject({ etat: 'panne', texte: expect.stringContaining('Hors ligne depuis 40 min') });
    expect(l.find((x) => x.cle === 'sms')?.texte).toBe('22 partis en 24 h · 5 en attente depuis 38 min.');
    expect(l.find((x) => x.cle === 'taches')?.texte).toBe('En échec : Résumé du soir (20 h).');
    expect(pire(l)).toBe('panne');
    expect(resumeSante(l, 2)).toBe('En panne : téléphone sms, tâches automatiques · à surveiller : sms, paiement en ligne · 2 anomalies repérées.');
  });
});
