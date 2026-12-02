'use client';
import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { browserClient, ConnexionCode } from '@hailandx/kit';

/**
 * Connexion des clients (HAILANDX.md §94, phase 1) : numéro → code SMS → prénom et nom pour un nouveau compte. Sans mot de passe.
 * Sans lien vers l'accueil : le client reste dans sa commande (§49).
 */
function Connexion() {
  const router = useRouter();
  const p = useSearchParams().get('next');
  const next = p && p.startsWith('/') && !p.startsWith('//') ? p : '/commandes';
  // Déjà connecté et nommé (retour arrière, lien enregistré) : on va directement là où il voulait aller.
  useEffect(() => {
    void browserClient()?.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (u && !u.is_anonymous && (u.user_metadata as { full_name?: string } | undefined)?.full_name?.trim()) router.replace(next);
    });
  }, [router, next]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-bg px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-4">
      <ConnexionCode onConnecte={() => router.replace(next)} />
      <span className="pt-5 text-center font-display text-[17px] font-semibold tracking-[-0.02em]">Hailand<span className="text-blue">X</span></span>
    </main>
  );
}

export default function ConnexionPage() {
  return <Suspense><Connexion /></Suspense>;
}
