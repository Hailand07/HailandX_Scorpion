/**
 * Photo gardée sur le téléphone (IndexedDB) le temps d'une étape (HAILANDX.md §111) : si Flotte se recharge (Android ferme la page
 * en arrière-plan, réseau, mise à jour), la photo et les étapes déjà faites reviennent. Effacée dès que la remise est confirmée.
 * Tout échec (navigation privée, stockage plein) est silencieux : on revient simplement au comportement d'avant.
 */
const BASE = 'hx-flotte', MAGASIN = 'photos';

function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(MAGASIN)) r.result.createObjectStore(MAGASIN); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  });
}
async function faire<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  try {
    const db = await ouvrir();
    return await new Promise<T | null>((ok) => {
      const t = db.transaction(MAGASIN, mode), r = f(t.objectStore(MAGASIN));
      r.onsuccess = () => ok(r.result ?? null); r.onerror = () => ok(null);
      t.oncomplete = () => db.close();
    });
  } catch { return null; }
}

export interface Brouillon { photo?: Blob | null; etat?: Record<string, unknown>; le: number }

/** Garde (ou complète) le brouillon d'une étape — lecture et écriture dans une même transaction (photo et étapes ne s'écrasent pas). */
export async function garder(cle: string, b: Omit<Brouillon, 'le'>): Promise<void> {
  try {
    const db = await ouvrir();
    await new Promise<void>((ok) => {
      const t = db.transaction(MAGASIN, 'readwrite'), s = t.objectStore(MAGASIN), r = s.get(cle);
      r.onsuccess = () => { const avant = (r.result as Brouillon | undefined) ?? {}; s.put({ ...avant, ...b, le: Date.now() }, cle); };
      t.oncomplete = () => { db.close(); ok(); }; t.onerror = () => { db.close(); ok(); }; t.onabort = () => { db.close(); ok(); };
    });
  } catch { /* stockage indisponible : rien n'est gardé */ }
}
/** Brouillon de moins de 6 heures, sinon rien. */
export async function relire(cle: string): Promise<Brouillon | null> {
  const b = await faire<Brouillon>('readonly', (s) => s.get(cle) as IDBRequest<Brouillon>);
  return b && Date.now() - b.le < 6 * 3600_000 ? b : null;
}
export async function oublier(cle: string): Promise<void> { await faire('readwrite', (s) => s.delete(cle)); }
