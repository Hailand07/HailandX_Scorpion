/**
 * Aides du compte Hailand. Plus de mot de passe pour les clients, vendeurs et livreurs (HAILANDX.md §94) : connexion par code SMS ;
 * les fondateurs gardent leur code d'accès, réglé dans Supabase. Restent l'e-mail facultatif et les messages d'erreur lisibles.
 */
export const emailValide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

/** Messages d'erreur de Supabase Auth traduits pour la personne (jamais le message technique brut). */
export function erreurCompte(message: string | undefined): string {
  const m = (message ?? '').toLowerCase();
  if (/rate|too many|security purposes/.test(m)) return 'Trop de tentatives. Patientez une minute avant de réessayer.';
  if (/already (been )?(registered|exists)|email_exists/.test(m)) return 'Cette adresse e-mail est déjà utilisée par un autre compte.';
  if (/email.*invalid|invalid.*email/.test(m)) return 'Adresse e-mail invalide.';
  return 'Une erreur est survenue. Réessayez dans un instant.';
}
