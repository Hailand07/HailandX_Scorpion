/**
 * Fiche du lieu (HAILANDX.md §108, plan validé par le fondateur le 2026-12-09) : le même modèle pour le relevé du livreur (Flotte),
 * l'arrivée pré-remplie dans HailandMap et la fiche montrée au livreur suivant. Une seule question décide du parcours (`genre`) ;
 * chaque bâtiment touché sur la vue du ciel est une pastille numérotée avec sa petite fiche.
 * ⚠️ Copie identique dans HailandMap_EMC (`src/lib/lieu.ts`) : modifier les deux ensemble.
 */
export type LngLat = [number, number];
export type GenreLieu = 'batiment' | 'cour' | 'immeuble';
export type Usage = 'habitation' | 'commerce' | 'mixte' | 'bureau' | 'autre';
export type Occupation = 'famille' | 'logements';
export type CotePorte = 'gauche' | 'milieu' | 'droite';

export interface BatimentLieu {
  /** Numéro de la pastille (1, 2, 3…), dans l'ordre des touches. */
  n: number;
  /** Point touché sur la vue du ciel. */
  at: LngLat;
  /** Contour repris de la carte quand elle connaît le bâtiment (anneau fermé), sinon absent : HailandMap le tracera. */
  contour?: LngLat[] | null;
  usage: Usage;
  /** Une famille (une seule unité) ou des logements séparés. */
  occupation: Occupation;
  /** Étages au-dessus du rez-de-chaussée (0 = RDC seul). */
  etages: number;
  /** Logements séparés : appartements par niveau (le même partout, sauf `parNiveau`). */
  apparts?: number | null;
  /** Exceptions par niveau (« varie selon l'étage ») : { RDC: 1, E1: 3 }. */
  parNiveau?: Record<string, number> | null;
  /**
   * Le client habite ici : son niveau (RDC, E1, E2…) et sa porte, vue de face. `appt` (§110) : rang de son appartement à son
   * étage selon la Règle d'Or HailandCode (de droite à gauche, face au palier : 1 = la porte de droite ; au 2ᵉ étage, porte 201),
   * demandé quand l'étage en compte plus de 3 (« gauche / milieu / droite » ne suffit plus).
   */
  client?: { niveau: string; porte: CotePorte; appt?: number | null } | null;
}

export interface FicheLieu {
  v: 1;
  genre: GenreLieu;
  /** Mur ou clôture de la cour (anneau fermé), pour une cour. */
  cour?: LngLat[] | null;
  /** Portail ou porte d'entrée. */
  portail?: LngLat | null;
  couleur?: CouleurPortail | null;
  batiments: BatimentLieu[];
}

export const USAGES: { id: Usage; nom: string }[] = [
  { id: 'habitation', nom: 'Habitation' }, { id: 'commerce', nom: 'Commerce' }, { id: 'mixte', nom: 'Mixte' }, { id: 'bureau', nom: 'Bureau' }, { id: 'autre', nom: 'Autre' },
];
export const COULEURS = [
  { id: 'noir', nom: 'Noir', hex: '#111111' }, { id: 'gris', nom: 'Gris', hex: '#8a8f99' }, { id: 'blanc', nom: 'Blanc', hex: '#f2f2f2' },
  { id: 'bleu', nom: 'Bleu', hex: '#1f5fa8' }, { id: 'vert', nom: 'Vert', hex: '#2f8a3e' }, { id: 'rouge', nom: 'Rouge', hex: '#b3261e' },
  { id: 'marron', nom: 'Marron', hex: '#7a4b2a' }, { id: 'jaune', nom: 'Jaune', hex: '#e6c229' },
] as const;
export type CouleurPortail = (typeof COULEURS)[number]['id'];
export const COTES: { id: CotePorte; nom: string }[] = [{ id: 'gauche', nom: 'Gauche' }, { id: 'milieu', nom: 'Milieu' }, { id: 'droite', nom: 'Droite' }];

/** Niveaux d'un bâtiment, du bas vers le haut : RDC, E1, E2… */
export const niveaux = (etages: number): string[] => ['RDC', ...Array.from({ length: Math.max(0, Math.min(60, Math.round(etages || 0))) }, (_, i) => `E${i + 1}`)];
/** « RDC », « 1ᵉʳ étage », « 2ᵉ étage »… */
export function niveauTexte(id: string): string {
  if (id === 'RDC') return 'RDC';
  const n = Number(id.replace(/^E/, ''));
  return Number.isFinite(n) && n > 0 ? (n === 1 ? '1ᵉʳ étage' : `${n}ᵉ étage`) : id;
}
/** Nombre de logements (ou d'unités) d'un bâtiment : 1 pour une famille. */
export function logements(b: Pick<BatimentLieu, 'occupation' | 'etages' | 'apparts' | 'parNiveau'>): number {
  if (b.occupation === 'famille') return 1;
  return niveaux(b.etages).reduce((s, nv) => s + Math.max(0, Math.round(b.parNiveau?.[nv] ?? b.apparts ?? 1)), 0);
}
const nomUsage = (u: Usage) => USAGES.find((x) => x.id === u)?.nom ?? 'Autre';
/** « Habitation · RDC + 2 · 6 logements » */
export function resumeBatiment(b: BatimentLieu): string {
  const haut = b.etages > 0 ? `RDC + ${b.etages}` : 'RDC';
  const n = logements(b);
  const qui = b.occupation === 'famille' ? (b.usage === 'commerce' ? 'un commerce' : b.usage === 'bureau' ? 'un bureau' : 'une famille') : `${n} ${b.usage === 'commerce' ? 'boutique' : 'logement'}${n > 1 ? 's' : ''}`;
  return `${nomUsage(b.usage)} · ${haut} · ${qui}`;
}
/** Numéro de porte selon la Règle d'Or HailandCode (comme HailandMap) : RDC → 001, 002… ; 2ᵉ étage → 201, 202… */
export function numeroPorte(niveau: string, rang: number): string {
  const k = Math.max(1, Math.round(rang));
  return niveau === 'RDC' ? String(k).padStart(3, '0') : `${niveau.replace(/^E/, '')}${String(k).padStart(2, '0')}`;
}
/** « 2ᵉ étage · porte de droite », ou « 2ᵉ étage · porte 204 » quand le rang est connu. */
export function clientTexte(c: NonNullable<BatimentLieu['client']>): string {
  const porte = c.appt ? `porte ${numeroPorte(c.niveau, c.appt)}` : c.porte === 'milieu' ? 'porte du milieu' : `porte de ${c.porte}`;
  return `${niveauTexte(c.niveau)} · ${porte}`;
}
/** Appartements à un niveau donné (1 pour une famille). */
export function appartsAuNiveau(b: Pick<BatimentLieu, 'occupation' | 'apparts' | 'parNiveau'>, niveau: string): number {
  return b.occupation === 'logements' ? Math.max(1, Math.round(b.parNiveau?.[niveau] ?? b.apparts ?? 1)) : 1;
}
/** Rang (Règle d'Or : 1 = la porte de droite) → côté de la porte, pour les lecteurs qui ne connaissent que gauche / milieu / droite. */
export const porteDeAppt = (k: number, n: number): CotePorte => (k <= 1 ? 'droite' : k >= n ? 'gauche' : 'milieu');
export const couleurDe = (id: string | null | undefined) => COULEURS.find((c) => c.id === id) ?? null;

/** Ce que le livreur suivant lit sur la fiche de l'emplacement. */
export function lignesLieu(f: FicheLieu | null | undefined): { libelle: string; valeur: string; couleur?: string }[] {
  if (!f) return [];
  const out: { libelle: string; valeur: string; couleur?: string }[] = [];
  const c = couleurDe(f.couleur);
  if (c) out.push({ libelle: f.genre === 'cour' ? 'Portail' : 'Porte d’entrée', valeur: c.nom, couleur: c.hex });
  const chezClient = f.batiments.find((b) => b.client);
  if (f.genre === 'cour') out.push({ libelle: 'Le lieu', valeur: `Cour · ${f.batiments.length} bâtiment${f.batiments.length > 1 ? 's' : ''}` });
  const b = chezClient ?? f.batiments[0];
  if (b) out.push({ libelle: f.genre === 'cour' ? `Bâtiment n° ${b.n}` : 'Bâtiment', valeur: resumeBatiment(b) });
  if (chezClient?.client) out.push({ libelle: 'Le client', valeur: clientTexte(chezClient.client) });
  return out;
}

const estPoint = (p: unknown): p is LngLat => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'number' && Number.isFinite(x)) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
const estAnneau = (a: unknown): a is LngLat[] => Array.isArray(a) && a.length >= 4 && a.length <= 200 && a.every(estPoint);

/** Ce qui manque ou ne va pas (vide = la fiche peut partir). Les mêmes règles sont vérifiées par la base. */
export function erreursFiche(f: FicheLieu): string[] {
  const e: string[] = [];
  if (!['batiment', 'cour', 'immeuble'].includes(f.genre)) e.push('Type de lieu inconnu.');
  if (!f.batiments.length) e.push(f.genre === 'cour' ? 'Touchez au moins un bâtiment de la cour.' : 'Touchez le bâtiment.');
  if (f.genre !== 'cour' && f.batiments.length > 1) e.push('Un seul bâtiment pour ce type de lieu.');
  if (f.batiments.length > 30) e.push('30 bâtiments au plus.');
  if (f.genre === 'cour' && f.cour && !estAnneau(f.cour)) e.push('Le contour de la cour est incomplet.');
  if (f.portail && !estPoint(f.portail)) e.push('Le portail est mal placé.');
  if (f.batiments.filter((b) => b.client).length > 1) e.push('Le client n’habite que dans un bâtiment.');
  f.batiments.forEach((b) => {
    if (!estPoint(b.at)) e.push(`Bâtiment n° ${b.n} : position manquante.`);
    if (b.contour && !estAnneau(b.contour)) e.push(`Bâtiment n° ${b.n} : contour incomplet.`);
    if (!(b.etages >= 0 && b.etages <= 60)) e.push(`Bâtiment n° ${b.n} : nombre d’étages invalide.`);
    if (b.occupation === 'logements' && !(Number(b.apparts) >= 1 || Object.values(b.parNiveau ?? {}).some((x) => x >= 1))) e.push(`Bâtiment n° ${b.n} : combien d’appartements par étage ?`);
    if (b.client && !niveaux(b.etages).includes(b.client.niveau)) e.push(`Bâtiment n° ${b.n} : l’étage du client n’existe pas.`);
    if (b.client?.appt != null && !(Number.isInteger(b.client.appt) && b.client.appt >= 1 && b.client.appt <= appartsAuNiveau(b, b.client.niveau))) e.push(`Bâtiment n° ${b.n} : l’appartement du client n’existe pas à cet étage.`);
  });
  return e;
}

/** Fiche prête à envoyer : nombres arrondis, champs inutiles retirés (un bâtiment « famille » n'a pas d'appartements). */
export function nettoyerFiche(f: FicheLieu): FicheLieu {
  const r6 = (p: LngLat): LngLat => [Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6];
  return {
    v: 1, genre: f.genre, couleur: f.couleur ?? null,
    portail: f.portail ? r6(f.portail) : null,
    cour: f.genre === 'cour' && f.cour ? f.cour.map(r6) : null,
    batiments: f.batiments.map((b, i) => ({
      n: i + 1, at: r6(b.at), contour: b.contour ? b.contour.map(r6) : null, usage: b.usage, occupation: b.occupation,
      etages: Math.max(0, Math.min(60, Math.round(b.etages))),
      apparts: b.occupation === 'logements' ? Math.max(1, Math.round(b.apparts ?? 1)) : null,
      parNiveau: b.occupation === 'logements' && b.parNiveau && Object.keys(b.parNiveau).length ? b.parNiveau : null,
      client: b.client ? { niveau: b.client.niveau, porte: b.client.porte, ...(b.client.appt ? { appt: Math.round(b.client.appt) } : {}) } : null,
    })),
  };
}

/** Nouveau bâtiment touché : il reprend la fiche du précédent (« Comme le n° 1 » par défaut), sans le client. */
export function nouveauBatiment(at: LngLat, contour: LngLat[] | null, precedent?: BatimentLieu, n = 1): BatimentLieu {
  return precedent
    ? { ...precedent, n, at, contour, client: null }
    : { n, at, contour, usage: 'habitation', occupation: 'famille', etages: 0, apparts: null, parNiveau: null, client: null };
}

/**
 * Cour proposée automatiquement autour des bâtiments touchés : l'enveloppe de leurs contours (ou de leurs points), élargie d'environ
 * 4 m pour passer derrière les murs. Le livreur l'ajuste ensuite en glissant les coins.
 */
export function courProposee(batiments: Pick<BatimentLieu, 'at' | 'contour'>[], marge_m = 4): LngLat[] | null {
  const pts = batiments.flatMap((b) => (b.contour?.length ? b.contour.slice(0, -1) : [b.at]));
  if (!pts.length) return null;
  const lat0 = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180), ky = 110_540;
  // Enveloppe convexe (chaîne monotone d'Andrew) en mètres locaux.
  const m = pts.map((p) => [p[0] * kx, p[1] * ky] as [number, number]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const croix = (o: number[], a: number[], b: number[]) => (a[0]! - o[0]!) * (b[1]! - o[1]!) - (a[1]! - o[1]!) * (b[0]! - o[0]!);
  const bas: [number, number][] = [], haut: [number, number][] = [];
  for (const p of m) { while (bas.length >= 2 && croix(bas[bas.length - 2]!, bas[bas.length - 1]!, p) <= 0) bas.pop(); bas.push(p); }
  for (const p of [...m].reverse()) { while (haut.length >= 2 && croix(haut[haut.length - 2]!, haut[haut.length - 1]!, p) <= 0) haut.pop(); haut.push(p); }
  let env = [...bas.slice(0, -1), ...haut.slice(0, -1)];
  if (env.length < 3) {
    // Un seul point (ou alignés) : un carré de 2 × marge autour.
    const [cx, cy] = env.length ? [env.reduce((s, p) => s + p[0], 0) / env.length, env.reduce((s, p) => s + p[1], 0) / env.length] : [m[0]![0], m[0]![1]];
    const d = Math.max(marge_m, 6);
    env = [[cx - d, cy - d], [cx + d, cy - d], [cx + d, cy + d], [cx - d, cy + d]];
  } else {
    const cx = env.reduce((s, p) => s + p[0], 0) / env.length, cy = env.reduce((s, p) => s + p[1], 0) / env.length;
    env = env.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1; return [x + ((x - cx) / l) * marge_m, y + ((y - cy) / l) * marge_m]; });
  }
  const anneau = env.map(([x, y]) => [Math.round((x / kx) * 1e7) / 1e7, Math.round((y / ky) * 1e7) / 1e7] as LngLat);
  return [...anneau, anneau[0]!];
}

/** Lecture prudente d'une fiche venue de la base (null si absente ou d'un format inconnu). */
export function lireFiche(x: unknown): FicheLieu | null {
  if (!x || typeof x !== 'object') return null;
  const f = x as Partial<FicheLieu>;
  if (f.v !== 1 || !Array.isArray(f.batiments)) return null;
  return f as FicheLieu;
}
