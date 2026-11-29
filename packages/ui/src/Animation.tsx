'use client';
import React, { useEffect, useRef } from 'react';
import type { AnimationItem } from 'lottie-web';

/**
 * Animation Lottie des parcours Hailand (flux client cible, `HAILANDX.md` §68) : le fichier JSON est servi par l'application
 * (`/animations/…`), lu une seule fois, et le lecteur (`lottie_light`, sans `eval`, ≈ 45 Ko compressé) n'est chargé
 * que sur les pages qui montrent une animation.
 *
 * - `segment` : les images à jouer (en boucle si `loop`) ; en changer relance la lecture sur le nouveau segment
 *   (ex. étape adresse : cercle qui se resserre pendant la mesure, puis épingle qui tombe).
 * - Animations réduites dans les réglages du téléphone : l'image finale du segment, fixe.
 * - Hors de l'écran : en pause (batterie).
 */
export interface AnimationProps {
  src: string;
  /** Texte lu par les lecteurs d'écran ; vide = décorative. */
  label?: string;
  loop?: boolean;
  segment?: [number, number];
  /** Recadrage de l'image d'origine (« x y largeur hauteur »), pour une animation entourée de vide. */
  viewBox?: string;
  className?: string;
  style?: React.CSSProperties;
  onComplete?: () => void;
}

const cache = new Map<string, Promise<unknown>>();
const load = (src: string): Promise<unknown> => {
  let p = cache.get(src);
  if (!p) {
    p = fetch(src).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    p.catch(() => cache.delete(src));
    cache.set(src, p);
  }
  return p;
};

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function Animation({ src, label, loop = false, segment, viewBox, className, style, onComplete }: AnimationProps) {
  const box = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationItem | null>(null);
  const done = useRef(onComplete);
  done.current = onComplete;
  const seg = segment ? `${segment[0]}-${segment[1]}` : '';

  useEffect(() => {
    let alive = true;
    let io: IntersectionObserver | null = null;
    void Promise.all([import('lottie-web/build/player/lottie_light'), load(src)]).then(([mod, data]) => {
      if (!alive || !box.current) return;
      const lottie = (mod as { default: typeof import('lottie-web/build/player/lottie_light').default }).default;
      const a = lottie.loadAnimation({
        container: box.current,
        renderer: 'svg',
        loop,
        autoplay: false,
        animationData: structuredClone(data),
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet', ...(viewBox ? { viewBoxSize: viewBox } : {}), progressiveLoad: true },
      });
      anim.current = a;
      a.addEventListener('complete', () => done.current?.());
      const play = () => {
        if (reducedMotion()) { a.goToAndStop((segment?.[1] ?? a.totalFrames) - 1, true); return; }
        if (segment) a.playSegments(segment, true); else a.play();
      };
      a.addEventListener('DOMLoaded', play);
      io = new IntersectionObserver(([e]) => { if (!e || reducedMotion()) return; if (e.isIntersecting) a.play(); else a.pause(); });
      io.observe(box.current);
    }).catch(() => { /* animation absente : la page reste lisible sans elle */ });
    return () => { alive = false; io?.disconnect(); anim.current?.destroy(); anim.current = null; };
    // Le segment est rejoué par l'effet suivant, sans recharger l'animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, loop, viewBox]);

  useEffect(() => {
    const a = anim.current;
    if (!a || !segment) return;
    if (reducedMotion()) a.goToAndStop(segment[1] - 1, true); else a.playSegments(segment, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seg]);

  return <div ref={box} className={className} style={style} role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} />;
}
