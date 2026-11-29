import { HAILANDX_URL } from './links';

let last = 0;

/**
 * Demande au serveur de HailandX d'envoyer les SMS de livraison en attente (§72). Sans danger : la route n'envoie que ce que la
 * base a mis en file. Au plus une fois toutes les 20 s par page ; ne bloque jamais (erreurs ignorées).
 */
export function relancerSms(force = false): void {
  const now = Date.now();
  if (!force && now - last < 20_000) return;
  last = now;
  if (typeof fetch === 'undefined') return;
  void fetch(`${HAILANDX_URL}/api/sms/envoyer`, { method: 'POST', keepalive: true }).catch(() => undefined);
}
