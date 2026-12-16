import type { TypeFiche } from '../fiches/modele'

/** One marker on the map: a fiche at one of its places. */
export interface RepereFiche {
  /** Unique key: fiche id and place index. */
  cle: string
  id: string
  titre: string
  type: TypeFiche
  importance: 1 | 2 | 3 | 4 | 5
  coords: [number, number]
  /** 0 to 1: fades as the chosen year moves away from the fiche's dates. */
  presence: number
}

/** Where to move the map, e.g. when a fiche is opened from a link. */
export interface Cible {
  /** A place to fly to… */
  coords?: [number, number]
  /** …or a frame to show whole: [west, south, east, north]. */
  zone?: [number, number, number, number]
  /** Changes on every request, so asking twice for the same place still moves. */
  demande: number
}

/** A dot of a Geography game: a capital, or a country too small to tap. */
export interface PointQuiz {
  iso: string
  /** Name shown once found. */
  nom: string
  coords: [number, number]
  /** Waiting, or found with 3, 2, 1 points, or missed (0). */
  etat: EtatQuiz
}

export type EtatQuiz = 'attente' | 3 | 2 | 1 | 0

/** What the map shows during a Geography game. */
export interface QuizCarte {
  /** Capitals: tap a dot. Countries: tap the shape. Rivers: tap the line. */
  sorte: 'capitales' | 'pays' | 'fleuves'
  /** Dots to tap: the capitals, or the countries too small for their shape. */
  points: PointQuiz[]
  /** Countries or rivers of the game, by id: coloured once answered. */
  etats: Record<string, EtatQuiz>
  /** Area to frame: [west, south, east, north]. */
  cadre: [number, number, number, number]
  /** Name shown on the map after an answer. */
  etiquette?: { nom: string; coords: [number, number]; ton: 'juste' | 'faux' | 'rate' }
  /** Names found so far, kept on the map until the end of the game. */
  trouves: { id: string; nom: string; coords: [number, number] }[]
  onclic: (id: string) => void
}

/** A capital shown on the map: a plain dot, named only when its territory is selected. */
export interface PointCapitale {
  nom: string
  coords: [number, number]
  /** Key of the territory it belongs to (see territoires/cleTerritoire). */
  territoire: string
}

/** A city of the open country: a small dot with its name. */
export interface PointVille {
  nom: string
  coords: [number, number]
  population: number
}
