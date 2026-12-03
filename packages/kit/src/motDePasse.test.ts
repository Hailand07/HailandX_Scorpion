import { describe, expect, it } from 'vitest';
import { emailValide, erreurCompte } from './motDePasse';

describe('e-mail facultatif du compte (§94)', () => {
  it('vérifie une adresse e-mail et traduit les erreurs', () => {
    expect(emailValide('awa@exemple.com')).toBe(true);
    expect(emailValide('awa@exemple')).toBe(false);
    expect(erreurCompte('Email address is invalid')).toMatch(/invalide/);
    expect(erreurCompte('A user with this email address has already been registered')).toMatch(/déjà utilisée/);
    expect(erreurCompte('Too many requests')).toMatch(/Patientez/);
    expect(erreurCompte('autre chose')).toMatch(/erreur est survenue/);
  });
});
