// La billetterie. Logique pure, sans réseau : la même sert à la maquette et servira à l'Action GitHub.
export const PLACES = 24
export const nomSiege = (i: number) => `${'ABC'[Math.floor(i / 8)]}${(i % 8) + 1}`
export type Assis = { id: number; p: string; img?: string }
export type Salle = { seance: number; sieges: (Assis | null)[]; traitees: number[]; complete: string | null; passees: { seance: number; spectateurs: string[] }[] }
/** compte = numéro interne GitHub : il ne change jamais, même quand la personne change de pseudo. */
export type Demande = { numero: number; titre: string; compte: number; pseudo: string; type: string; cree: string; img?: string }
export type Code = 'assis' | 'deja-assis' | 'siege-pris' | 'complet' | 'invalide' | 'robot' | 'compte-trop-recent' | 'deja-traitee'
export type Reponse = { numero: number; code: Code; siege?: string; texte: string }
/** Une salle pleine garde son public une semaine avant de se vider. */
export const JOURS_PLEINE = 7
const JOUR = 864e5, AGE_MIN = 7
const reouverture = (complete: string) => new Date(+new Date(complete) + JOURS_PLEINE * JOUR).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
export const ouvrir = (): Salle => ({ seance: 1, sieges: Array(PLACES).fill(null), traitees: [], complete: null, passees: [] })

/** Rouvre la salle une semaine après le dernier siège pris et archive les spectateurs. */
export const rouvrir = (s: Salle, maintenant: Date): Salle => !s.complete || +maintenant - +new Date(s.complete) < JOURS_PLEINE * JOUR ? s
  : { ...s, seance: s.seance + 1, sieges: Array(PLACES).fill(null), complete: null, passees: [...s.passees, { seance: s.seance, spectateurs: s.sieges.map((a) => a!.p) }] }

const voisin = (s: Salle, i: number) => { const libres = s.sieges.map((a, k) => a ? -1 : k).filter((k) => k >= 0), d = (k: number) => Math.abs((k >> 3) - (i >> 3)) * 1.5 + Math.abs(k % 8 - i % 8); return nomSiege(libres.sort((a, b) => d(a) - d(b))[0]) }

export const reserver = (s: Salle, d: Demande, maintenant: Date): { salle: Salle; reponse: Reponse } => {
  const dire = (code: Code, texte: string, siege?: string, salle = s) => ({ salle: code === 'deja-traitee' ? s : { ...salle, traitees: [...salle.traitees, d.numero] }, reponse: { numero: d.numero, code, siege, texte } })
  if (s.traitees.includes(d.numero)) return dire('deja-traitee', 'Cette demande a déjà été traitée.')
  const m = /^place ([ABC])([1-8])$/.exec(d.titre.trim())
  if (!m || !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(d.pseudo)) return dire('invalide', 'Je n’ai pas compris cette demande. Clique sur un siège depuis mon profil.')
  if (d.type !== 'User') return dire('robot', 'La salle est réservée aux humains.')
  const deja = s.sieges.findIndex((a) => a?.id === d.compte)
  if (deja >= 0) return dire('deja-assis', `Tu as déjà le siège ${nomSiege(deja)} pour cette séance.`, nomSiege(deja))
  if (s.complete || s.sieges.every(Boolean)) return dire('complet', s.complete ? `Toutes les places sont prises. La salle rouvre le ${reouverture(s.complete)}.` : 'Toutes les places sont prises.')
  if (+maintenant - +new Date(d.cree) < AGE_MIN * JOUR) return dire('compte-trop-recent', `Ton compte GitHub doit avoir au moins ${AGE_MIN} jours.`)
  const i = 'ABC'.indexOf(m[1]) * 8 + Number(m[2]) - 1, nom = m[1] + m[2]
  if (s.sieges[i]) return dire('siege-pris', `Le siège ${nom} vient d’être pris. Le ${voisin(s, i)} est libre juste à côté.`, nom)
  const sieges = s.sieges.map((a, k) => k === i ? { id: d.compte, p: d.pseudo, img: d.img } : a), plein = sieges.every(Boolean)
  return dire('assis', plein ? `Le siège ${nom} est à toi. C’était la dernière place, la salle reste comme ça une semaine !` : `Le siège ${nom} est à toi. Bonne séance !`, nom, { ...s, sieges, complete: plein ? maintenant.toISOString() : null })
}

/** Traite toutes les demandes ouvertes d'un coup, dans l'ordre d'arrivée : deux clics simultanés ne peuvent pas prendre le même siège. */
export const traiter = (s: Salle, demandes: Demande[], maintenant: Date) => { let salle = rouvrir(s, maintenant); const reponses: Reponse[] = []
  for (const d of [...demandes].sort((a, b) => a.numero - b.numero)) { const r = reserver(salle, d, maintenant); salle = r.salle; reponses.push(r.reponse) }
  return { salle, reponses } }
