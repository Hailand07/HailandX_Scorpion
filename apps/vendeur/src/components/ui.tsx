import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type EtatChargement, type ICONS } from '@hailandx/kit';

/**
 * Composants d'interface de HailandX Vendeur (refonte du design, HAILANDX.md §52). Une seule échelle :
 *  - boutons : 54 px (action principale), 48 px (action secondaire), 40 px (action dans une ligne) ; arrondi 16 px ;
 *  - cartes : arrondi 20 px, bordure fine ; textes : 12 (légende), 13, 14 (texte), 15 (titre de ligne), 20 (titre de bloc), 26 (titre de page).
 * Les pages n'écrivent plus leurs propres styles de bouton : elles passent par ici.
 */
type Variant = 'primary' | 'secondary' | 'lime' | 'danger' | 'quiet';
type Size = 'lg' | 'md' | 'sm';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-ink text-white',
  secondary: 'border border-line bg-card text-ink',
  lime: 'bg-lime text-ink',
  danger: 'bg-danger text-white',
  quiet: 'text-blue-ink',
};
const SIZE: Record<Size, string> = { lg: 'h-[54px] rounded-2xl px-5 text-[15px]', md: 'h-12 rounded-2xl px-4 text-[14px]', sm: 'h-10 rounded-full px-3.5 text-[13px]' };
export const btn = (variant: Variant = 'primary', size: Size = 'lg', block = true) =>
  `${block ? 'flex w-full' : 'inline-flex'} items-center justify-center gap-2 font-extrabold transition active:opacity-80 disabled:opacity-40 ${SIZE[size]} ${VARIANT[variant]}`;

export function Btn({ variant, size, block, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; block?: boolean }) {
  return <button type="button" {...rest} className={`${btn(variant, size, block)} ${className}`} />;
}
export function BtnLink({ href, variant, size, block, className = '', children }: { href: string; variant?: Variant; size?: Size; block?: boolean; className?: string; children: ReactNode }) {
  return <Link href={href} className={`${btn(variant, size, block)} ${className}`}>{children}</Link>;
}

/** Titre d'un onglet de la barre du bas (pas de flèche de retour), avec une action éventuelle à droite. */
export function PageTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return <header className="flex min-h-11 items-center justify-between gap-3"><h1 className="font-display text-[26px] font-semibold tracking-tight">{children}</h1>{right}</header>;
}

/** Écran ou bloc vide : une icône, une phrase, et l'action qui fait avancer (jamais un simple cadre pointillé). */
export function EmptyState({ icon, title, text, action }: { icon: keyof typeof ICONS; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-[20px] border border-line-soft bg-card px-5 py-7 text-center">
      <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sand text-muted"><Icon name={icon} size={22} /></span>
      <p className="text-[15px] font-extrabold">{title}</p>
      {text && <p className="max-w-[280px] text-[13px] font-semibold leading-snug text-muted">{text}</p>}
      {action && <div className="mt-1 w-full">{action}</div>}
    </div>
  );
}

/**
 * Barre d'action collée en bas, sous le pouce : l'action principale d'un écran est toujours ici.
 * `nav` : la barre d'onglets est visible dessous (la barre d'action se place au-dessus).
 */
export function ActionBar({ children, nav = false }: { children: ReactNode; nav?: boolean }) {
  return (
    <>
      <div aria-hidden="true" className="h-[86px]" />
      <div className={`fixed inset-x-0 z-30 mx-auto flex max-w-md flex-col gap-2 border-t border-line-soft bg-bg/95 px-5 pt-3 backdrop-blur ${nav ? 'bottom-[76px] pb-3' : 'bottom-0 pb-[max(16px,env(safe-area-inset-bottom))]'}`}>{children}</div>
    </>
  );
}

/**
 * Lot V1 (`HAILANDX.md` §104.5) : une donnée qui n'a pas pu être lue n'est jamais affichée comme vide.
 * `ErreurLecture` remplace la liste quand rien n'a encore été reçu ; `PasAJour` s'affiche au-dessus de la dernière donnée reçue.
 */
export function ErreurLecture({ etat, quoi, onReessayer }: { etat: 'hors_ligne' | 'erreur'; quoi: string; onReessayer: () => void }) {
  const reseau = etat === 'hors_ligne';
  return (
    <div role="alert" className="flex flex-col items-center gap-2.5 rounded-[20px] border border-line-soft bg-card px-5 py-7 text-center">
      <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warn-soft text-warn"><Icon name="alert" size={22} /></span>
      <p className="text-[15px] font-extrabold">{reseau ? 'Pas de connexion Internet' : `Impossible d’afficher ${quoi}`}</p>
      <p className="max-w-[290px] text-[13px] font-semibold leading-snug text-muted">{reseau ? 'Vérifiez votre connexion, puis réessayez. Rien n’est perdu.' : 'Le serveur Hailand n’a pas répondu. Rien n’est perdu : réessayez dans un instant.'}</p>
      <div className="mt-1 w-full"><Btn variant="secondary" size="md" onClick={onReessayer}><Icon name="refresh" size={17} stroke={2.2} />Réessayer</Btn></div>
    </div>
  );
}

export function PasAJour({ etat, majLe, onReessayer }: { etat: 'hors_ligne' | 'erreur'; majLe: string; onReessayer: () => void }) {
  return (
    <div role="status" className="flex items-center gap-2.5 rounded-2xl bg-warn-soft px-3.5 py-2.5">
      <Icon name="alert" size={17} stroke={2.2} />
      <span className="min-w-0 flex-1 text-[12.5px] font-bold leading-snug text-ink">{etat === 'hors_ligne' ? 'Connexion perdue' : 'Mise à jour impossible'}{majLe ? ` · affiché : mis à jour ${majLe}` : ''}</span>
      <button type="button" onClick={onReessayer} className="shrink-0 text-[12.5px] font-extrabold text-blue-ink">Réessayer</button>
    </div>
  );
}

/** Affiche l'erreur ou le bandeau selon ce qui a déjà été reçu ; rien si la dernière lecture a réussi ou est en cours. */
export function EtatLecture({ etat, aDesDonnees, majLe, quoi, onReessayer }: { etat: EtatChargement; aDesDonnees: boolean; majLe: string; quoi: string; onReessayer: () => void }) {
  if (etat !== 'hors_ligne' && etat !== 'erreur') return null;
  return aDesDonnees ? <PasAJour etat={etat} majLe={majLe} onReessayer={onReessayer} /> : <ErreurLecture etat={etat} quoi={quoi} onReessayer={onReessayer} />;
}
