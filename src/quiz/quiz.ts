// The capitals quiz, in the spirit of Seterra: the game names a capital and
// the player taps its dot on the map. Three tries per capital: 3 points on the
// first, 2 on the second, 1 on the third, 0 after three mistakes.
// Pure functions only, so the rules can be tested without the map.

import type { Continent, Pays } from '../monde/monde'

export const ESSAIS = 3

export interface Question {
  iso: string
  capitale: string
  pays: string
  coords: [number, number]
}

/** Points won on a capital: 3, 2 or 1 by try, 0 when missed. */
export type Resultat = 0 | 1 | 2 | 3

export interface Partie {
  /** The continent played, or null for the whole world. */
  continent: Continent | null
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

/**
 * A new game on a continent (or the whole world). `seulement` limits it to
 * some countries, e.g. to replay the mistakes.
 */
export function nouvellePartie(
  pays: Pays[],
  continent: Continent | null,
  options: { seulement?: string[]; hasard?: () => number } = {},
): Partie {
  const choisis = pays.filter(
    (p) =>
      (continent === null || p.continent === continent) &&
      (!options.seulement || options.seulement.includes(p.iso)),
  )
  return {
    continent,
    questions: melanger(
      choisis.map((p) => ({
        iso: p.iso,
        capitale: p.capitale.nom,
        pays: p.nom,
        coords: p.capitale.coords,
      })),
      options.hasard,
    ),
    index: 0,
    erreurs: 0,
    resultats: {},
  }
}

export const questionActuelle = (p: Partie): Question | undefined => p.questions[p.index]
export const terminee = (p: Partie) => p.index >= p.questions.length

/** The player tapped the dot of `iso`. Returns the new game and what happened. */
export function repondre(partie: Partie, iso: string): { partie: Partie; verdict: Verdict } {
  const question = questionActuelle(partie)
  // Already answered dots (and taps after the end) do not count.
  if (!question || iso in partie.resultats) return { partie, verdict: { type: 'ignore' } }

  if (iso === question.iso) {
    const points = (ESSAIS - partie.erreurs) as Resultat
    return {
      partie: suivante(partie, question.iso, points),
      verdict: { type: 'juste', points },
    }
  }
  const erreurs = partie.erreurs + 1
  if (erreurs >= ESSAIS) {
    return { partie: suivante(partie, question.iso, 0), verdict: { type: 'rate' } }
  }
  return { partie: { ...partie, erreurs }, verdict: { type: 'faux', restants: ESSAIS - erreurs } }
}

function suivante(partie: Partie, iso: string, points: Resultat): Partie {
  return {
    ...partie,
    index: partie.index + 1,
    erreurs: 0,
    resultats: { ...partie.resultats, [iso]: points },
  }
}

/** Score so far, in percent of the points that could have been won. */
export function pourcentage(partie: Partie): number {
  const reponses = Object.values(partie.resultats)
  if (reponses.length === 0) return 100
  const gagnes = reponses.reduce<number>((total, r) => total + r, 0)
  return Math.round((gagnes / (reponses.length * ESSAIS)) * 100)
}

/** Countries not found on the first try, to replay them. */
export function aRevoir(partie: Partie): string[] {
  return Object.entries(partie.resultats)
    .filter(([, r]) => r < ESSAIS)
    .map(([iso]) => iso)
}

// --- Best scores, kept on this device ----------------------------------------

export interface Record_ {
  pourcentage: number
  secondes: number
}

const CLE_RECORDS = 'encyclopedie.quiz.records'

export const cleContinent = (continent: Continent | null) => continent ?? 'Monde'

export function lireRecords(stockage: Storage = localStorage): Record<string, Record_> {
  try {
    return JSON.parse(stockage.getItem(CLE_RECORDS) ?? '{}') as Record<string, Record_>
  } catch {
    return {}
  }
}

/** Keeps the score if it beats the previous one (higher score, then faster). */
export function enregistrerRecord(
  continent: Continent | null,
  nouveau: Record_,
  stockage: Storage = localStorage,
): boolean {
  const records = lireRecords(stockage)
  const cle = cleContinent(continent)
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
