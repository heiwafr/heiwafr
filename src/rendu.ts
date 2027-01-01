// Dessine la page : chaque image porte l'empreinte de son contenu dans son nom, une image modifiée n'est donc jamais servie depuis le cache.
import { mkdir, readdir, unlink } from 'node:fs/promises'
import { poser, type Chiffres } from './commun'
import * as gen from './generique'
import { nomSiege, PLACES, type Salle } from './salle'

export type Etat = { salle: Salle; dernier: string; visites: number; chiffres: Chiffres }
export const PROFIL = 'heiwafr'
// Cette image d'un pixel compte la visite ; le nombre, lui, est dessiné sur le ticket par le robot.
export const COMPTEUR = `https://visitor-badge.laobi.icu/badge?page_id=${PROFIL}`
const DEPOT = `${PROFIL}/${PROFIL}`, racine = new URL('..', import.meta.url).pathname
const N: Record<string, number> = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 }
const COULEUR: Record<string, string> = { 'hono-si': '#e36002', 'gsap-si': '#0ae448', 'drizzle-si': '#c5f74f' }

/** Lit chiffres.json. Une faute de frappe dedans ne casse rien : on garde les derniers chiffres valables. */
export const lireChiffres = async (dossier: string, avant?: Chiffres): Promise<Chiffres> => { try { const c = await Bun.file(`${dossier}/chiffres.json`).json(), n = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 1e9
  if (typeof c.afficher !== 'boolean' || typeof c.periode !== 'string' || !/^[\p{L}\d .'’-]{1,24}$/u.test(c.periode) || ![c.spectateurs, c.spectateursParJour, c.lectures].every(n)) throw new Error('un champ est absent ou mal écrit')
  return { afficher: c.afficher, periode: c.periode, spectateurs: c.spectateurs, spectateursParJour: c.spectateursParJour, lectures: c.lectures } } catch (e) { if (!avant) throw e; console.error(`chiffres.json ignoré : ${(e as Error).message}`); return avant } }

const charger = async (chiffres: Chiffres) => {
  const lire = (n: string) => Bun.file(`${racine}sources/${n}`), b = async (n: string) => Buffer.from(await lire(n).arrayBuffer()).toString('base64'), logos: Record<string, string> = {}
  for (const f of await readdir(`${racine}sources/logos`)) { const n = f.replace('.svg', ''), t = await lire(`logos/${f}`).text(); logos[n] = Buffer.from(COULEUR[n] ? t.replace('<path', `<path fill="${COULEUR[n]}"`) : t).toString('base64') }
  const c = (await lire('cal.json').json()).data.viewer.contributionsCollection.contributionCalendar
  const jours = c.weeks.flatMap((w: any, s: number) => w.contributionDays.map((d: any) => ({ n: d.contributionCount, l: N[d.contributionLevel], s, d: d.weekday })))
  poser({ jours, total: c.totalContributions, actifs: 0, semaines: c.weeks.length, fjalla: await b('fjalla-one-latin-400-normal.woff2'), kineto: await b('kineto-icone.svg'), logos, chiffres } as any)
}

const lisezMoi = (image: (n: string) => string, { salle, dernier, visites, chiffres }: Etat) => {
  const une = (n: string, alt: string) => `<picture><img width="100%" align="top" alt="${alt}" src="${image(n)}"></picture>`
  const siege = (i: number) => { const n = nomSiege(i), s = salle.sieges[i]
    const vers = s ? `https://github.com/${s.p}` : `https://github.com/${DEPOT}/issues/new?title=place+${n}&body=${encodeURIComponent('Clique sur « Create » et reviens sur mon profil.').replace(/%20/g, '+')}`
    return `<a href="${vers}"><img width="12.5%" align="top" alt="${s ? `${s.p}, siège ${n}` : `Siège ${n}, libre`}" title="${s ? `${s.p}, siège ${n}` : `Siège ${n}, libre`}" src="${image(`siege-${n}`)}"></a>` }
  const lanyard = (t: string) => `https://lanyard.cnrad.dev/api/1086606341990256650?animated=true&theme=${t}&borderRadius=10px&idleMessage=Probably%20touching%20the%20sky`
  return `<!-- Page écrite par src/rendu.ts : modifie ce fichier plutôt que le README. -->
<p align="center">${une('titre', 'Heiwa')}<br>${une('bobine', 'Mes contributions de 2026 en bobine de film')}<br>${une('outils', 'Mes outils : TypeScript, Bun, React, Tailwind, Vite, Hono, Three.js, GSAP, PostgreSQL, Drizzle, Redis, discord.js, Docker, Swift, Kotlin et GitHub')}<br>${une('ticket', `${visites} visites sur mon GitHub`)}<br>${une('projecteur', 'Heiwa’Stream, des soirées ciné à plusieurs')}${chiffres.afficher ? `<br>${une('chiffres', `HeiwaStream en ${chiffres.periode} : plus de ${chiffres.spectateurs} spectateurs, ${chiffres.spectateursParJour} par jour, ${chiffres.lectures} lectures`)}` : ''}<br>${une('salle-haut', salle.complete ? 'La salle est pleine' : 'Choisis ta place')}<br>${[0, 1, 2].map((r) => Array.from({ length: 8 }, (_, k) => siege(r * 8 + k)).join('')).join('<br>')}</p>
<p align="center">${dernier}<img width="1" height="1" alt="" src="${COMPTEUR}"></p>

<details open><summary><b>En direct de Discord</b></summary><br><p align="center"><a href="https://discord.com/users/1086606341990256650"><picture><source media="(prefers-color-scheme: dark)" srcset="${lanyard('dark')}"><img alt="Mon statut Discord" src="${lanyard('light')}"></picture></a></p></details>
`
}

/** Écrit README.md et images/ dans `dossier`, puis retire les images qui ne servent plus. */
export const dessiner = async (e: Etat, dossier: string) => {
  await charger(e.chiffres); const s = e.salle.sieges, svg: Record<string, string> = { titre: gen.titre(), projecteur: gen.projecteur(), bobine: gen.bobine(), outils: gen.outils(), 'salle-haut': gen.salleHaut(s, e.salle.seance), ticket: gen.ticket(e.visites), ...(e.chiffres.afficher ? { chiffres: gen.chiffres() } : {}) }
  for (let i = 0; i < PLACES; i++) svg[`siege-${nomSiege(i)}`] = gen.siege(i, s[i])
  const noms = Object.fromEntries(Object.entries(svg).map(([n, t]) => [n, `${n}.${new Bun.CryptoHasher('sha256').update(t).digest('hex').slice(0, 10)}.svg`])), img = `${dossier}/images`; await mkdir(img, { recursive: true })
  for (const [n, t] of Object.entries(svg)) if (!(await Bun.file(`${img}/${noms[n]}`).exists())) await Bun.write(`${img}/${noms[n]}`, t)
  const utiles = new Set(Object.values(noms)); for (const f of await readdir(img)) if (!utiles.has(f)) await unlink(`${img}/${f}`)
  await Bun.write(`${dossier}/README.md`, lisezMoi((n) => `https://raw.githubusercontent.com/${DEPOT}/main/images/${noms[n]}`, e))
}
