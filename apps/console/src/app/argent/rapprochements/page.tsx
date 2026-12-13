'use client';
import { Comptabilite } from '@/components/Comptabilite';
import { VerificationCcp } from '@/components/VerificationCcp';

/** Argent → rapprochements (refonte §105.4) ; en tête, la vérification automatique des encaissements Chap Chap Pay (§113). */
export default function Page() {
  return <Comptabilite vue="rapprochements" avant={<VerificationCcp />} />;
}
