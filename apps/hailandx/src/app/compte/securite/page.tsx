'use client';
import { BackHeader, Screen, SecuriteCompte } from '@hailandx/kit';

/** E-mail facultatif du client (§94) : la connexion se fait toujours par le numéro et un code SMS, sans mot de passe. */
export default function SecuritePage() {
  return (
    <Screen className="gap-4 pt-4">
      <BackHeader href="/compte" title="E-mail (facultatif)" label="Retour à mon compte" />
      <SecuriteCompte sansMotDePasse />
    </Screen>
  );
}
