'use client';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { browserClient } from './supabase';
import { emailValide, erreurCompte } from './motDePasse';

/**
 * E-mail facultatif du compte Hailand (HAILANDX.md §94) : la connexion se fait toujours par le numéro et un code SMS (code d'accès
 * pour les fondateurs) ; l'e-mail sert seulement à recevoir les reçus. Plus de mot de passe pour les clients, vendeurs et livreurs.
 */
export function SecuriteCompte() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { void browserClient()?.auth.getUser().then(({ data }) => setUser(data.user)); }, []);
  if (!user) return null;

  async function saveEmail(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    if (!emailValide(email)) return setMsg({ ok: false, text: 'Adresse e-mail invalide.' });
    setBusy(true);
    const { data, error } = await browserClient()!.auth.updateUser({ email: email.trim() });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: erreurCompte(error.message) });
    if (data.user) setUser(data.user);
    setEmail('');
    setMsg({ ok: true, text: `Un e-mail de confirmation a été envoyé à ${email.trim()}. Confirmez-le pour l’activer.` });
  }

  return (
    <section aria-labelledby="securite" className="flex flex-col gap-4 rounded-[22px] border border-line-soft bg-card p-4">
      <h2 id="securite" className="text-[15px] font-extrabold">E-mail (facultatif)</h2>
      <form onSubmit={saveEmail} className="flex flex-col gap-2">
        <span className="text-[12.5px] font-semibold text-muted">
          {user.email ? <>Actuel : <b className="text-ink">{user.email}</b>.</> : 'Pour recevoir vos reçus par e-mail. Vous vous connectez toujours avec votre numéro.'}
          {user.new_email ? <> En attente de confirmation : <b className="text-ink">{user.new_email}</b>.</> : null}
        </span>
        <div className="flex gap-2">
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" placeholder={user.email ? 'Nouvelle adresse' : 'vous@exemple.com'} aria-label="E-mail"
            className="h-12 w-full rounded-2xl border border-line bg-card px-4 text-[16px] font-semibold outline-none focus:border-blue" />
          <button type="submit" disabled={busy || !email.trim()} className="flex h-12 items-center justify-center rounded-2xl bg-ink px-4 text-[14px] font-extrabold text-white disabled:opacity-40">{busy ? '…' : 'Enregistrer'}</button>
        </div>
      </form>
      {msg && <p role="status" className={`rounded-2xl px-4 py-3 text-[13px] font-semibold ${msg.ok ? 'bg-ok-soft text-ok' : 'bg-[#fde8e4] text-[#8a2a1c]'}`}>{msg.text}</p>}
    </section>
  );
}
