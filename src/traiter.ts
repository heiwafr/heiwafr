// Lancé par .github/workflows/salle.yml. Ordre voulu : lire, décider, dessiner, publier, puis seulement répondre aux visiteurs.
import { COMPTEUR, dessiner, lireChiffres, type Etat, PROFIL } from './rendu'
import { nomSiege, rouvrir, traiter, type Demande, type Reponse } from './salle'

const env = (n: string) => { const v = process.env[n]; if (!v) throw new Error(`Variable ${n} absente`); return v }
const API = process.env.GITHUB_API_URL ?? 'https://api.github.com', DEPOT = env('GITHUB_REPOSITORY'), dossier = process.env.DOSSIER ?? process.cwd(), maintenant = process.env.MAINTENANT ? new Date(process.env.MAINTENANT) : new Date()
const api = async (chemin: string, methode = 'GET', corps?: unknown) => {
  const r = await fetch(API + chemin, { method: methode, headers: { authorization: `Bearer ${env('GITHUB_TOKEN')}`, accept: 'application/vnd.github+json', 'user-agent': 'salle-profil' }, body: corps ? JSON.stringify(corps) : undefined, signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw new Error(`GitHub ${r.status} sur ${methode} ${chemin}`); return r.json() as Promise<any>
}
// Chaque argument est passé tel quel à git, jamais par un shell : un titre piégé ne peut rien exécuter.
const git = async (...a: string[]) => { const p = Bun.spawn(['git', ...a], { cwd: dossier, stdout: 'pipe', stderr: 'pipe' }); const [o, e] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]); return { ok: (await p.exited) === 0, o, e } }
// Signature liée à aucun compte GitHub : le robot n'apparaît pas dans les contributeurs et ne gonfle pas les contributions du profil.
const ROBOT = ['-c', 'user.name=La salle', '-c', 'user.email=robot@salle.invalid']
const sur = async (...a: string[]) => { const r = await git(...a); if (!r.ok) throw new Error(`git ${a[0]} : ${r.e}`); return r.o }

/** Toutes les demandes ouvertes, pas seulement celle qui a lancé le robot : GitHub peut sauter un passage quand plusieurs se suivent. */
const ouvertes = async () => { const l: any[] = []; for (let p = 1; p <= 5; p++) { const r = await api(`/repos/${DEPOT}/issues?state=open&sort=created&direction=asc&per_page=100&page=${p}`); l.push(...r); if (r.length < 100) break } return l.filter((i) => !i.pull_request && i.user && /^place\s/i.test(i.title)) }
const avatar = async (id: number) => { try { const r = await fetch(`${process.env.AVATARS ?? 'https://avatars.githubusercontent.com'}/u/${id}?s=112&v=4`, { signal: AbortSignal.timeout(8000) }), t = r.headers.get('content-type') ?? ''; const o = Buffer.from(await r.arrayBuffer()); return r.ok && /^image\/(png|jpeg|gif)$/.test(t) && o.length < 80_000 ? `data:${t};base64,${o.toString('base64')}` : undefined } catch { return undefined } }

/** Lecture seule : relever le nombre n'ajoute pas de visite. Service en panne ou réponse étrange : on garde l'ancien nombre. */
const relever = async (ancien: number) => { try { const r = await fetch(process.env.COMPTEUR ?? `${COMPTEUR}&query_only=true`, { signal: AbortSignal.timeout(8000) }), n = Number([...(await r.text()).matchAll(/>(\d{1,9})</g)].at(-1)?.[1]); return r.ok && n > ancien ? n : ancien } catch { return ancien } }

const fichier = Bun.file(`${dossier}/etat.json`), avant = (await fichier.json()) as Etat, demandes: Demande[] = []
for (const i of await ouvertes()) { const c = await api(`/user/${i.user.id}`); demandes.push({ numero: i.number, titre: i.title, compte: i.user.id, pseudo: i.user.login, type: i.user.type, cree: c.created_at }) }

const rouverte = rouvrir(avant.salle, maintenant), { salle, reponses } = traiter(avant.salle, demandes, maintenant)
for (const r of reponses) if (r.code === 'assis') { const k = salle.sieges.findIndex((_, j) => nomSiege(j) === r.siege); salle.sieges[k] = { ...salle.sieges[k]!, img: await avatar(salle.sieges[k]!.id) } }
const assis = reponses.filter((r) => r.code === 'assis').at(-1), qui = assis && demandes.find((d) => d.numero === assis.numero)!
const dernier = assis ? `Dernier arrivé : <a href="https://github.com/${qui!.pseudo}">${qui!.pseudo}</a>, siège ${assis.siege}.` : rouverte.seance !== avant.salle.seance ? 'Nouvelle séance, toute la salle est libre.' : avant.dernier
const apres: Etat = { salle: { ...salle, traitees: salle.traitees.slice(-1000) }, dernier, visites: await relever(avant.visites), chiffres: await lireChiffres(dossier, avant.chiffres) }

await Bun.write(`${dossier}/etat.json`, JSON.stringify(apres, null, 1) + '\n'); await dessiner(apres, dossier)
await sur('add', '-A', '--', 'etat.json', 'README.md', 'images')
if (!(await git('diff', '--cached', '--quiet')).ok) {
  await sur(...ROBOT, 'commit', '-q', '-m', assis ? `Salle : ${reponses.filter((r) => r.code === 'assis').map((r) => r.siege).join(', ')}` : 'Salle : mise à jour')
  let fait = false; for (let k = 0; k < 3 && !fait; k++) { if (k) await sur(...ROBOT, 'pull', '--rebase', '-q', 'origin', 'main'); fait = (await git('push', '-q', 'origin', 'HEAD:main')).ok }
  if (!fait) throw new Error('Publication impossible après 3 essais, les demandes restent ouvertes pour le prochain passage')
}

// Une réponse qui échoue ne bloque pas les autres : la demande reste ouverte et sera refermée au passage suivant.
const repondre = async (r: Reponse) => { if (r.code !== 'deja-traitee') await api(`/repos/${DEPOT}/issues/${r.numero}/comments`, 'POST', { body: `${r.texte}\n\n[Retour à la salle](https://github.com/${PROFIL})` }); await api(`/repos/${DEPOT}/issues/${r.numero}`, 'PATCH', { state: 'closed', state_reason: r.code === 'assis' || r.code === 'deja-traitee' ? 'completed' : 'not_planned' }) }
let rates = 0; for (const r of reponses) try { await repondre(r); console.log(`#${r.numero} ${r.code}${r.siege ? ' ' + r.siege : ''}`) } catch (e) { rates++; console.error(`#${r.numero} réponse ratée : ${(e as Error).message}`) }
console.log(`Séance ${salle.seance}, ${salle.sieges.filter((s) => !s).length} places libres`); if (rates) process.exitCode = 1
