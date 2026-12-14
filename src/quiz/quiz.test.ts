import { describe, expect, it } from 'vitest'
import type { Pays } from '../monde/monde'
import {
  aRevoir,
  enregistrerRecord,
  lireRecords,
  nouvellePartie,
  pourcentage,
  questionActuelle,
  repondre,
  terminee,
} from './quiz'

const pays = (iso: string, continent: Pays['continent']): Pays => ({
  iso,
  nom: iso,
  continent,
  capitale: { nom: `capitale-${iso}`, coords: [0, 0], wikidata: null },
  wikidata: null,
})
const MONDE = [pays('FRA', 'Europe'), pays('ESP', 'Europe'), pays('PER', 'Amérique du Sud')]
const sansHasard = () => 0

function memoire(): Storage {
  const valeurs = new Map<string, string>()
  return {
    getItem: (c) => valeurs.get(c) ?? null,
    setItem: (c, v) => void valeurs.set(c, v),
  } as Storage
}

describe('quiz des capitales', () => {
  it('ne pose que les capitales du continent choisi', () => {
    const partie = nouvellePartie(MONDE, 'Europe', { hasard: sansHasard })
    expect(partie.questions.map((q) => q.iso).sort()).toEqual(['ESP', 'FRA'])
    expect(nouvellePartie(MONDE, null).questions).toHaveLength(3)
  })

  it('donne 3, 2 puis 1 point selon l’essai', () => {
    let partie = nouvellePartie(MONDE, null, { hasard: sansHasard })
    const [a, b, c] = partie.questions.map((q) => q.iso)

    let r = repondre(partie, a)
    expect(r.verdict).toEqual({ type: 'juste', points: 3 })
    partie = r.partie

    r = repondre(partie, c)
    expect(r.verdict).toEqual({ type: 'faux', restants: 2 })
    r = repondre(r.partie, b)
    expect(r.verdict).toEqual({ type: 'juste', points: 2 })
    partie = r.partie
    expect(questionActuelle(partie)?.iso).toBe(c)
  })

  it('ignore un point déjà trouvé, sans coûter d’essai', () => {
    const depart = nouvellePartie(MONDE, null, { hasard: sansHasard })
    const deja = depart.questions[0].iso
    const partie = repondre(depart, deja).partie
    const r = repondre(partie, deja)
    expect(r.verdict.type).toBe('ignore')
    expect(r.partie.erreurs).toBe(0)
  })

  it('passe à la question suivante après trois erreurs', () => {
    const partie = nouvellePartie(MONDE, null, { hasard: sansHasard })
    const [a, b, c] = partie.questions.map((q) => q.iso)
    let r = repondre(partie, b)
    r = repondre(r.partie, c)
    r = repondre(r.partie, b)
    expect(r.verdict).toEqual({ type: 'rate' })
    expect(r.partie.resultats[a]).toBe(0)
    expect(questionActuelle(r.partie)?.iso).toBe(b)
  })

  it('calcule le score en pourcentage et la liste à revoir', () => {
    let partie = nouvellePartie(MONDE, null, { hasard: sansHasard })
    const [a, b, c] = partie.questions.map((q) => q.iso)
    partie = repondre(partie, a).partie // 3
    partie = repondre(repondre(partie, c).partie, b).partie // 2
    partie = repondre(partie, c).partie // 3
    expect(terminee(partie)).toBe(true)
    expect(pourcentage(partie)).toBe(Math.round((8 / 9) * 100))
    expect(aRevoir(partie)).toEqual([b])
  })

  it('ne garde que le meilleur score', () => {
    const stockage = memoire()
    expect(enregistrerRecord('Europe', { pourcentage: 80, secondes: 90 }, stockage)).toBe(true)
    expect(enregistrerRecord('Europe', { pourcentage: 70, secondes: 30 }, stockage)).toBe(false)
    expect(enregistrerRecord('Europe', { pourcentage: 80, secondes: 60 }, stockage)).toBe(true)
    expect(lireRecords(stockage).Europe).toEqual({ pourcentage: 80, secondes: 60 })
  })
})
