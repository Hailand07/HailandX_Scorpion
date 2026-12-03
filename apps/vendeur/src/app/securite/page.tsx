'use client';
import { BackHeader, Screen, SecuriteCompte } from '@hailandx/kit';

/** E-mail facultatif du compte (§94) : plus de mot de passe pour les vendeurs, connexion par code SMS. */
export default function SecuritePage() {
  return (
    <Screen className="gap-4 pt-4">
      <BackHeader href="/plus" title="E-mail (facultatif)" label="Retour à mon compte" />
      <SecuriteCompte sansMotDePasse />
    </Screen>
  );
}
