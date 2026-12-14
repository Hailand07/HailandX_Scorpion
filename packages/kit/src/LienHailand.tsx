'use client';
import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { browserClient } from './supabase';
import { adresseAvecSession, type AppHailand } from './passage';

/**
 * Lien vers une autre application Hailand : ouvre toujours l'adresse simple. Depuis §118 (sécurité), aucune session ne voyage
 * dans une adresse : on se connecte dans chaque application avec son numéro et le code SMS (même compte partout).
 */
export function LienHailand({ app, href, target, rel, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { app: AppHailand; href: string }) {
  async function go(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // Nouvel onglet : il est ouvert tout de suite (sinon le navigateur le bloque).
    const onglet = target === '_blank' ? window.open('about:blank', '_blank') : null;
    let url = href;
    try { url = await adresseAvecSession(browserClient(), app, href); } catch { /* adresse simple */ }
    if (onglet) { onglet.opener = null; onglet.location.href = url; }
    else if (target === '_blank') window.open(url, '_blank', 'noopener');
    else window.location.assign(url);
  }
  return <a href={href} target={target} rel={target === '_blank' ? 'noreferrer' : rel} onClick={go} {...rest} />;
}
