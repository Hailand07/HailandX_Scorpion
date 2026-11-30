/**
 * Accueil à l'ouverture d'un lien HailandX (demande du fondateur, 2026-12-07, HAILANDX.md §79) : « une belle interface d'ouverture,
 * épurée et fluide, qui souhaite la bienvenue à toute personne qui clique sur un lien, avec un sourire ».
 *
 * - Le logo HailandX se pose, le X tourne et s'efface, le carré s'arrondit en visage : les yeux, un large sourire, un clin d'œil ; puis « Bienvenue » (ou « Bon retour,
 *   Aïssatou » pour un client connu de ce téléphone) et une phrase. Le tout dure ≈ 2,6 s et s'efface vers le haut.
 * - Rendu par le serveur, animé en CSS : visible dès le premier affichage, pendant que la page se charge derrière ; aucune attente
 *   ajoutée. Un toucher n'importe où le passe tout de suite.
 * - Une fois par onglet (même marque que l'ancien écran `Ouverture`) ; animations réduites si le téléphone le demande.
 * À placer en premier dans <body> ; la balise <html> porte `suppressHydrationWarning` (classe posée avant React).
 */
const MARQUE = 'hx.ouverture.hailandx';
// Clé de session de Supabase dans le navigateur : « sb-<projet>-auth-token ».
const PROJET = (() => { try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname.split('.')[0] ?? ''; } catch { return ''; } })();

export function Bienvenue() {
  return (
    <>
      <script
        // Contenu fixe : masque l'accueil si l'onglet l'a déjà montré (stockage indisponible : on le montre, sans gêne).
        dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem('${MARQUE}'))document.documentElement.classList.add('hx-sans-ouverture');sessionStorage.setItem('${MARQUE}','1')}catch(e){}` }}
      />
      <div
        id="hx-bienvenue"
        aria-hidden="true"
        className="hx-bienvenue fixed inset-0 z-[1000] flex flex-col items-center justify-center overflow-hidden bg-bg px-8 text-ink"
      >
        <span className="hx-bv-halo absolute left-1/2 top-1/2 h-[520px] w-[520px] rounded-full" />
        <svg viewBox="0 0 200 200" className="hx-bv-visage relative h-[176px] w-[176px] overflow-visible" aria-hidden="true">
          {/* Le logo HailandX (carré noir, X citron) devient un visage : le carré s'arrondit, le X laisse place aux yeux et au sourire. */}
          <circle cx="100" cy="100" r="92" fill="#12141c" />
          <rect className="hx-bv-carre" x="8" y="8" width="184" height="184" rx="53" fill="#12141c" />
          <path className="hx-bv-x" d="M66 62 134 138M134 62 66 138" fill="none" stroke="#c8f25a" strokeWidth="22" strokeLinecap="round" />
          <g fill="#c8f25a">
            <ellipse className="hx-bv-oeil" cx="70" cy="82" rx="10" ry="13" />
            <ellipse className="hx-bv-oeil hx-bv-clin" cx="130" cy="82" rx="10" ry="13" />
          </g>
          <path className="hx-bv-sourire" d="M44 112c14 24 33 35 56 35s42-11 56-35" fill="none" stroke="#c8f25a" strokeWidth="12" strokeLinecap="round" pathLength={1} />
        </svg>
        <span className="relative mt-9 flex flex-col items-center gap-3 text-center">
          <span id="hx-bienvenue-titre" suppressHydrationWarning className="hx-bv-titre font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.03em]">Bienvenue</span>
          <span className="hx-bv-phrase max-w-[290px] text-[17px] font-semibold leading-snug text-muted">Commandez en confiance, on livre à votre porte.</span>
        </span>
        <span className="hx-bv-marque absolute inset-x-0 bottom-[max(40px,env(safe-area-inset-bottom))] text-center font-display text-[17px] font-semibold tracking-[-0.02em]">Hailand<span className="text-blue">X</span></span>
      </div>
      <script
        // Client déjà connu sur ce téléphone : « Bon retour, <prénom> » (lu dans la session locale, écrit en texte seulement).
        // Un toucher passe l'accueil.
        dangerouslySetInnerHTML={{ __html: `(function(){var e=document.getElementById('hx-bienvenue');if(!e)return;e.addEventListener('pointerdown',function(){e.classList.add('hx-bv-passe')});try{var s=JSON.parse(localStorage.getItem('sb-${PROJET}-auth-token')||'null');var n=s&&s.user&&s.user.user_metadata&&s.user.user_metadata.full_name;n=n&&String(n).trim().split(/\\s+/)[0];if(n&&n.length<=24)document.getElementById('hx-bienvenue-titre').textContent='Bon retour, '+n}catch(x){}})()` }}
      />
    </>
  );
}
