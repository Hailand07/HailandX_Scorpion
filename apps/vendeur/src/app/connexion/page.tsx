import { PhoneLogin, SUPPORT_WHATSAPP } from '@hailandx/kit';
import { AppMark, Wordmark } from '@hailandx/ui';

/**
 * Connexion du vendeur (§119) : bandeau sombre « Votre boutique, dans votre poche », puis le numéro et le bouton juste dessous
 * (le clavier ne le cache plus), et l'aide sur WhatsApp. Même numéro, même compte Hailand que partout ailleurs.
 */
export default function ConnexionPage() {
  return (
    <PhoneLogin
      defaultNext="/"
      entete={
        <div className="-mx-6 -mt-4 flex flex-col gap-6 bg-ink px-6 pb-7 pt-[max(20px,env(safe-area-inset-top))] text-white">
          <span className="inline-flex items-center gap-2.5"><AppMark app="vendeur" size={34} /><Wordmark /><span className="rounded-full bg-lime px-2 py-0.5 text-[12px] font-extrabold text-ink">Vendeur</span></span>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-[30px] font-semibold leading-[1.1] tracking-[-0.02em]">Votre boutique,<br />dans votre poche</h1>
            <p className="text-[15px] font-semibold leading-snug text-[#b9bfd3]">Commandes, stock et argent au même endroit. Hailand livre pour vous.</p>
          </div>
        </div>
      }
      pied={SUPPORT_WHATSAPP ? (
        <a href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noreferrer" className="flex h-[50px] items-center justify-center gap-2.5 rounded-2xl border border-line bg-card text-[14.5px] font-extrabold">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ok" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7L4 20z" /></svg>
          Besoin d’aide ? Écrire à Hailand
        </a>
      ) : null}
    />
  );
}
