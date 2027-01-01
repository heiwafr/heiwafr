import { expect, test } from 'bun:test'
import { ouvrir, traiter, rouvrir, nomSiege, PLACES, type Demande } from './salle'
const J = new Date('2027-01-10T12:00:00Z'), vieux = '2020-01-01T00:00:00Z'
const d = (numero: number, siege: string, compte = numero, x: Partial<Demande> = {}): Demande => ({ numero, titre: `place ${siege}`, compte, pseudo: `compte-${compte}`, type: 'User', cree: vieux, ...x })
const codes = (l: Demande[], s = ouvrir()) => traiter(s, l, J).reponses.map((r) => r.code)
const assis = (s: ReturnType<typeof ouvrir>) => s.sieges.filter(Boolean).length
test('un compte ne peut pas prendre deux sièges', () => { const r = traiter(ouvrir(), [d(1, 'A1', 7), d(2, 'B4', 7)], J); expect(r.reponses.map((x) => x.code)).toEqual(['assis', 'deja-assis']); expect(r.reponses[1].texte).toContain('A1'); expect(assis(r.salle)).toBe(1) })
test('changer de pseudo ne permet pas de tricher', () => expect(codes([d(1, 'A1', 7), d(2, 'B4', 7, { pseudo: 'autre-nom' })])).toEqual(['assis', 'deja-assis']))
test('reprendre le pseudo d’un autre ne le bloque pas', () => expect(codes([d(1, 'A1', 7, { pseudo: 'bob' }), d(2, 'B4', 8, { pseudo: 'bob' })])).toEqual(['assis', 'assis']))
test('deux personnes sur le même siège : la première arrivée gagne, même reçues dans le désordre', () => { const r = traiter(ouvrir(), [d(9, 'C3', 2), d(4, 'C3', 1)], J); expect(r.salle.sieges[18]!.id).toBe(1); expect(r.reponses.map((x) => x.code)).toEqual(['assis', 'siege-pris']); expect(r.reponses[1].texte).toMatch(/Le (C2|C4) est libre/) })
test('une demande relancée n’est traitée qu’une fois', () => { const a = traiter(ouvrir(), [d(1, 'A1')], J); const b = traiter(a.salle, [d(1, 'A1')], J); expect(b.reponses[0].code).toBe('deja-traitee'); expect(b.salle).toEqual(a.salle) })
test('demandes bizarres, robots et comptes tout neufs refusés', () => expect(codes([d(1, 'D1'), d(2, 'A9'), d(3, 'A1 <script>'), d(4, 'A1', 4, { pseudo: '<svg>' }), d(5, 'A1', 5, { type: 'Bot' }), d(6, 'A1', 6, { cree: '2027-01-08T00:00:00Z' })])).toEqual(['invalide', 'invalide', 'invalide', 'invalide', 'robot', 'compte-trop-recent']))
test('complet, gardé une semaine, puis nouvelle séance où chacun peut revenir', () => {
  const r = traiter(ouvrir(), Array.from({ length: PLACES + 1 }, (_, i) => d(i + 1, nomSiege(i % PLACES))), J); expect(r.reponses.at(-1)!.code).toBe('complet'); expect(r.reponses.at(-1)!.texte).toContain('17 janvier'); expect(r.salle.complete).not.toBeNull()
  expect(rouvrir(r.salle, new Date(+J + (7 * 24 - 1) * 36e5)).seance).toBe(1)
  const l = traiter(r.salle, [d(99, 'A1', 1)], new Date(+J + (7 * 24 + 1) * 36e5)); expect(l.salle.seance).toBe(2); expect(l.reponses[0].code).toBe('assis'); expect(assis(l.salle)).toBe(1); expect(l.salle.passees[0].spectateurs.length).toBe(PLACES) })
test('500 demandes au hasard : jamais deux fois le même compte ni plus d’une personne par siège', () => { let g = 5; const al = (n: number) => (g = (g * 16807) % 2147483647) % n
  for (let k = 0; k < 40; k++) { const r = traiter(ouvrir(), Array.from({ length: 500 }, (_, i) => d(i + 1, nomSiege(al(PLACES)), al(30) + 1)), J), ids = r.salle.sieges.filter(Boolean).map((a) => a!.id); expect(new Set(ids).size).toBe(ids.length); expect(r.reponses.filter((x) => x.code === 'assis').length).toBe(ids.length) } })
