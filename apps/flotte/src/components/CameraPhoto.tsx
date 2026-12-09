'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * Appareil photo intégré à Flotte (HAILANDX.md §111, signalé par le fondateur le 2026-12-09 : « la page se recharge et la photo
 * est perdue à chaque fois »). Avec `<input capture>`, le téléphone ouvre son application d'appareil photo : Flotte passe en
 * arrière-plan et Android ferme souvent la page pour libérer de la mémoire (la carte 3D en prend beaucoup) ; au retour, la page
 * se recharge et la photo est perdue. Ici, la photo est prise dans la page même (caméra arrière, déclencheur), sans quitter Flotte.
 * Repli : l'appareil photo du téléphone, si la caméra n'est pas disponible ou refusée.
 */
export function CameraPhoto({ titre, onPhoto, onFermer }: { titre: string; onPhoto: (f: File) => void; onFermer: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const fichier = useRef<HTMLInputElement>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pret, setPret] = useState(false);
  const [prise, setPrise] = useState(false);

  useEffect(() => {
    let flux: MediaStream | null = null, fini = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setErreur('La caméra n’est pas disponible ici.'); return; }
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
        if (fini || !video.current) { flux.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = flux;
        await video.current.play().catch(() => undefined);
        setPret(true);
      } catch { setErreur('Caméra refusée ou occupée.'); }
    })();
    return () => { fini = true; flux?.getTracks().forEach((t) => t.stop()); };
  }, []);

  async function declencher() {
    const v = video.current; if (!v || !v.videoWidth || prise) return;
    setPrise(true);
    const c = document.createElement('canvas');
    const k = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight));
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    if (!blob) { setPrise(false); setErreur('Photo illisible : réessayez.'); return; }
    navigator.vibrate?.(40);
    onPhoto(new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' }));
  }

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-black text-white" role="dialog" aria-label={titre}>
      <div className="flex items-center justify-between px-4 pb-2 pt-[max(14px,env(safe-area-inset-top))]">
        <p className="text-[15px] font-extrabold">{titre}</p>
        <button type="button" onClick={onFermer} className="rounded-xl px-3 py-2 text-[14px] font-bold text-white/80">Annuler</button>
      </div>
      <div className="relative min-h-0 flex-1">
        <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {!pret && !erreur && <p className="absolute inset-0 flex items-center justify-center text-[14px] font-bold text-white/70">Ouverture de la caméra…</p>}
        {erreur && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
            <p className="text-[15px] font-bold">{erreur}</p>
            <p className="text-[13px] text-white/70">Utilisez l’appareil photo du téléphone. Si Flotte se recharge au retour, la photo est quand même gardée si elle a pu être enregistrée.</p>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
        <button type="button" onClick={() => fichier.current?.click()} className="w-24 text-left text-[12.5px] font-bold text-white/80">Appareil du téléphone</button>
        <button type="button" onClick={declencher} disabled={!pret || prise} aria-label="Prendre la photo" className="h-[74px] w-[74px] rounded-full border-[5px] border-white bg-white/20 active:bg-white/60 disabled:opacity-40" />
        <span className="w-24" />
        <input ref={fichier} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPhoto(f); }} />
      </div>
    </div>
  );
}
