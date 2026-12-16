// The Geography games, in the spirit of Seterra: the game names a country, a
// capital or a river, and the player finds it on the map. Three tries per
// question: 3 points on the first, 2 on the second, 1 on the third, 0 after
// three mistakes.
// Pure functions only, so the rules can be tested without the map.

import type { Pays } from '../monde/monde'

export const ESSAIS = 3

/** What is played: countries (tap the shape), capitals (the dot), rivers (the line). */
export type SorteJeu = 'pays' | 'capitales' | 'fleuves'

export interface Question {
  /** Country code, or river id. */
  id: string
  /** What the game asks: "France", "Paris", "Loire". */
  nom: string
  /** What is told once answered: the country of a capital, a river's length… */
  detail?: string
  /** A point to name it on the map: the capital, the country's or river's label. */
  coords: [number, number]
  /** The sets it can be played in: a continent, or France, Europe, Monde for rivers. */
  groupes: string[]
}

/** Points won on a question: 3, 2 or 1 by try, 0 when missed. */
export type Resultat = 0 | 1 | 2 | 3

export interface Partie {
  sorte: SorteJeu
  /** The set played (a continent…), or null for the whole world. */
  groupe: string | null
  questions: Question[]
  /** Position of the current question. Equal to questions.length when over. */
  index: number
  /** Mistakes on the current question. */
  erreurs: number
  resultats: Record<string, Resultat>
}

export type Verdict =
  | { type: 'juste'; points: Resultat }
  | { type: 'faux'; restants: number }
  | { type: 'rate' }
  | { type: 'ignore' }

export function melanger<T>(liste: T[], hasard: () => number = Math.random): T[] {
  const copie = [...liste]
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1))
    ;[copie[i], copie[j]] = [copie[j], copie[i]]
  }
  return copie
}

/** The questions of a set (all of them for null). */
export const questionsDu = (questions: Question[], groupe: string | null) =>
  questions.filter((q) => groupe === null || q.groupes.includes(groupe))

/**
 * A new game on a set (or the whole world). `seulement` limits it to some
 * questions, e.g. to replay the mistakes.
 */
export function nouvellePartie(
  sorte: SorteJeu,
  questions: Question[],
  groupe: string | null,
  options: { seulement?: string[]; hasard?: () => number } = {},
): Partie {
  const choisies = questionsDu(questions, groupe).filter(
    (q) => !options.seulement || options.seulement.includes(q.id),
  )
  return {
    sorte,
    groupe,
    questions: melanger(choisies, options.hasard),
    index: 0,
    erreurs: 0,
    resultats: {},
  }
}

export const questionActuelle = (p: Partie): Question | undefined => p.questions[p.index]
export const terminee = (p: Partie) => p.index >= p.questions.length

/** The player tapped `id` (a country, a capital, a river). */
export function repondre(partie: Partie, id: string): { partie: Partie; verdict: Verdict } {
  const question = questionActuelle(partie)
  // Already answered ones (and taps after the end) do not count.
  if (!question || id in partie.resultats) return { partie, verdict: { type: 'ignore' } }

  if (id === question.id) {
    const points = (ESSAIS - partie.erreurs) as Resultat
    return {
      partie: suivante(partie, question.id, points),
      verdict: { type: 'juste', points },
    }
  }
  const erreurs = partie.erreurs + 1
  if (erreurs >= ESSAIS) {
    return { partie: suivante(partie, question.id, 0), verdict: { type: 'rate' } }
  }
  return { partie: { ...partie, erreurs }, verdict: { type: 'faux', restants: ESSAIS - erreurs } }
}

function suivante(partie: Partie, id: string, points: Resultat): Partie {
  return {
    ...partie,
    index: partie.index + 1,
    erreurs: 0,
    resultats: { ...partie.resultats, [id]: points },
  }
}

/** Score so far, in percent of the points that could have been won. */
export function pourcentage(partie: Partie): number {
  const reponses = Object.values(partie.resultats)
  if (reponses.length === 0) return 100
  const gagnes = reponses.reduce<number>((total, r) => total + r, 0)
  return Math.round((gagnes / (reponses.length * ESSAIS)) * 100)
}

/** Questions not found on the first try, to replay them. */
export function aRevoir(partie: Partie): string[] {
  return Object.entries(partie.resultats)
    .filter(([, r]) => r < ESSAIS)
    .map(([id]) => id)
}

// --- The questions of each game ------------------------------------------------

const nombre = new Intl.NumberFormat('fr-FR')

export function questionsCapitales(pays: Pays[]): Question[] {
  return pays.map((p) => ({
    id: p.iso,
    nom: p.capitale.nom,
    detail: p.nom,
    coords: p.capitale.coords,
    groupes: [p.continent],
  }))
}

export function questionsPays(pays: Pays[]): Question[] {
  return pays.map((p) => ({
    id: p.iso,
    nom: p.nom,
    detail: `capitale : ${p.capitale.nom}`,
    coords: p.etiquette ?? p.capitale.coords,
    groupes: [p.continent],
  }))
}

/** A river as the games and the map see it (donnees/monde/fleuves.geojson). */
export interface Fleuve {
  id: string
  nom: string
  /** "france,europe": the lists it belongs to. */
  listes: string
  /** 1: the greatest rivers, drawn widest. */
  rang: 1 | 2 | 3
  longueur: number
  mer: string
  etiquette: [number, number]
  cadre: [number, number, number, number]
}

/** The lists of rivers, as the games name them. */
export const LISTES_FLEUVES = [
  { id: 'france', nom: 'France' },
  { id: 'europe', nom: 'Europe' },
  { id: 'monde', nom: 'Monde' },
] as const
export type ListeFleuves = (typeof LISTES_FLEUVES)[number]['id']

const nomDeListe = (id: string) => LISTES_FLEUVES.find((l) => l.id === id)?.nom ?? id

export function questionsFleuves(fleuves: Fleuve[]): Question[] {
  return fleuves.map((f) => ({
    id: f.id,
    nom: f.nom,
    detail: `${nombre.format(f.longueur)} km, se jette dans : ${f.mer}`,
    coords: f.etiquette,
    groupes: f.listes.split(',').map(nomDeListe),
  }))
}

// --- Best scores, kept on this device ----------------------------------------

export interface Record_ {
  pourcentage: number
  secondes: number
}

const CLE_RECORDS = 'encyclopedie.quiz.records'

/** Key of a game's record. Capitals keep their first keys ("Europe", "Monde"). */
export const cleRecord = (sorte: SorteJeu, groupe: string | null) =>
  sorte === 'capitales' ? (groupe ?? 'Monde') : `${sorte}:${groupe ?? 'Monde'}`

export function lireRecords(stockage: Storage = localStorage): Record<string, Record_> {
  try {
    return JSON.parse(stockage.getItem(CLE_RECORDS) ?? '{}') as Record<string, Record_>
  } catch {
    return {}
  }
}

/** Keeps the score if it beats the previous one (higher score, then faster). */
export function enregistrerRecord(
  cle: string,
  nouveau: Record_,
  stockage: Storage = localStorage,
): boolean {
  const records = lireRecords(stockage)
  const ancien = records[cle]
  const meilleur =
    !ancien ||
    nouveau.pourcentage > ancien.pourcentage ||
    (nouveau.pourcentage === ancien.pourcentage && nouveau.secondes < ancien.secondes)
  if (meilleur) {
    records[cle] = nouveau
    stockage.setItem(CLE_RECORDS, JSON.stringify(records))
  }
  return meilleur
}
