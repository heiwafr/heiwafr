// Briques communes : SVG autonomes (aucun script, aucune ressource externe), seul format animé accepté par un README.
export type Jour = { n: number; l: number; s: number; d: number }
export type Donnees = { jours: Jour[]; total: number; actifs: number; semaines: number; vt: string; inst: string; fjalla: string; planJour: string; planNuit: string; mer: number[][]; kineto: string; avatar: string; logos: Record<string, string>; chiffres: Chiffres }
/** Rempli à la main dans chiffres.json */
export type Chiffres = { afficher: boolean; periode: string; spectateurs: number; spectateursParJour: number; lectures: number }
export let D: Donnees
export const poser = (d: Donnees) => { D = d }
export const BRUN = '#251a20', CREME = '#fff3d4', ROUGE = '#e0301e'
export const police = (q: 'vt' | 'inst' | 'fjalla') => q === 'fjalla' ? `@font-face{font-family:F;src:url(data:font/woff2;base64,${D.fjalla})}text{font-family:F,Impact,sans-serif}` : q === 'vt'
  ? `@font-face{font-family:V;src:url(data:font/woff2;base64,${D.vt})}text{font-family:V,monospace}`
  : `@font-face{font-family:I;font-weight:400 700;src:url(data:font/woff2;base64,${D.inst})}text{font-family:I,sans-serif}`
export const svg = (w: number, h: number, corps: string, css = '', attr = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ${attr}>${css ? `<style>${css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>` : ''}${corps}</svg>`
export const r = (x: number, y: number, w: number, h: number, f: string, a = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${a}/>`
export const hasard = (graine: number) => () => (graine = (graine * 16807) % 2147483647) / 2147483647
export const sprite = (lignes: string[], pal: Record<string, string>, x = 0, y = 0, k = 1) => {
  let o = ''
  lignes.forEach((l, j) => { for (let i = 0; i < l.length;) { const c = l[i]; let n = 1; while (l[i + n] === c) n++; if (pal[c]) o += r(x + i * k, y + j * k, n * k, k, pal[c]); i += n } })
  return o
}
const CH: Record<string, string[]> = { '2': ['111', '001', '111', '100', '111'], '0': ['111', '101', '101', '101', '111'], '7': ['111', '001', '010', '010', '010'] }
export const chiffres = (t: string, x: number, y: number, k: number, f: string) => [...t].map((c, i) => sprite(CH[c], { '1': f }, x + i * 4 * k, y, k)).join('')
/** Parcours du calendrier. Renvoie les positions clés et l'instant de passage (en %) sur chaque case. */
export const parcours = (sens: 'lignes' | 'colonnes', pas: number, fin: number, debut = 2) => {
  const S = D.semaines, pts: [number, number][] = []
  if (sens === 'lignes') for (let j = 0; j < 7; j++) for (let i = 0; i < S; i++) pts.push([j % 2 ? S - 1 - i : i, j])
  else for (let i = 0; i < S; i++) for (let j = 0; j < 7; j++) pts.push([i, j])
  const t = (k: number) => debut + (k / (pts.length - 1)) * (fin - debut)
  const quand = new Map(pts.map((p, k) => [p.join(), t(k)]))
  const coins = pts.map((p, k) => ({ p, k })).filter(({ p, k }) => k === 0 || k === pts.length - 1 || sens === 'lignes' && (p[0] === 0 || p[0] === S - 1))
  const cles = coins.map(({ p, k }) => `${t(k).toFixed(2)}%{transform:translate(${p[0] * pas}px,${p[1] * pas}px)}`).join('')
  return { quand, cles, pts }
}
