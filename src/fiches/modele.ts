// The "fiche": one Markdown file in contenu/ with a YAML header.
// Every view (map, timeline, graph, review) is a view on these fiches.

import type { Relation } from '../notions/relations'

/** What I did with a notion: a book read, a film seen, a place visited, music heard. */
export const VECUS = ['lu', 'vu', 'visite', 'ecoute'] as const
export type Vecu = (typeof VECUS)[number]
export const LIBELLES_VECU: Record<Vecu, string> = {
  lu: 'Lu',
  vu: 'Vu',
  visite: 'Visité',
  ecoute: 'Écouté',
}

export const TYPES = [
  'evenement',
  'personne',
  'oeuvre',
  'texte',
  'concept',
  'lieu',
  'periode',
  'voyage',
  'etat',
  'mouvement',
] as const

export type TypeFiche = (typeof TYPES)[number]

/** French labels shown in the interface. */
export const LIBELLES_TYPES: Record<TypeFiche, string> = {
  evenement: 'Événement',
  personne: 'Personne',
  oeuvre: 'Œuvre',
  texte: 'Texte',
  concept: 'Concept',
  lieu: 'Lieu',
  periode: 'Période',
  voyage: 'Voyage',
  etat: 'État',
  mouvement: 'Mouvement',
}

export interface Lieu {
  nom: string
  /** [longitude, latitude] */
  coords?: [number, number]
}

export interface ImageFiche {
  /** Path relative to contenu/, e.g. "medias/nicee.jpg". */
  fichier: string
  source: string
  licence: string
  legende?: string
}

export interface Fiche {
  /** Unique, lowercase with dashes; also the file name. */
  id: string
  titre: string
  type: TypeFiche
  /** Years, negative = BC. Absent for undated fiches (some concepts, places). */
  debut?: number
  fin?: number
  approx: boolean
  /**
   * The day I lived it: a trip ("2026-12-15", or "2026-12-15/2026-12-22"), a
   * visit, a film seen. Not the notion's own dates (debut, fin).
   */
  date?: string
  /** That I read, saw, visited or heard it ("lu"), with or without a date. */
  vecu?: Vecu
  lieux: Lieu[]
  themes: string[]
  regions: string[]
  /** 1 to 5: drives what is shown depending on zoom and time distance. */
  importance: 1 | 2 | 3 | 4 | 5
  /** Links declared in the header. */
  liens: string[]
  /** Typed links declared in the header (etats, mouvements, auteurs…). */
  relations: Relation[]
  images: ImageFiche[]
  sources: string[]
  /**
   * Written by someone else and not reviewed yet: who wrote it ("claude").
   * Shown as "Rédigée avec l'aide de Claude (IA), à relire"; removed once reviewed.
   */
  aRelire?: string
  /** Hides the app's notion of the same id (a writer, a period…) everywhere. */
  masque: boolean
  /** Markdown body. */
  corps: string
}

/**
 * What the app keeps in memory for every fiche: all but the text, which is
 * loaded when the fiche is opened (the app stays light with many fiches).
 */
export type FicheIndex = Omit<Fiche, 'corps'> & {
  /** Fiches linked from the text ([[id]]), known without loading it. */
  liensTexte: string[]
}

/** French labels of the usual themes; other themes are shown capitalised. */
const LIBELLES_THEMES: Record<string, string> = {
  art: 'Art',
  peinture: 'Peinture',
  sculpture: 'Sculpture',
  architecture: 'Architecture',
  musique: 'Musique',
  cinema: 'Cinéma',
  photographie: 'Photographie',
  litterature: 'Littérature',
  theologie: 'Théologie',
  philosophie: 'Philosophie',
  sciences: 'Sciences',
  politique: 'Politique',
}

export function libelleTheme(theme: string): string {
  return LIBELLES_THEMES[theme] ?? theme.charAt(0).toUpperCase() + theme.slice(1).replace(/-/g, ' ')
}

/** "Rédigée avec l'aide de Claude (IA), à relire": for a fiche not reviewed yet. */
export function mentionRelecture(f: Pick<Fiche, 'aRelire'>): string | undefined {
  if (!f.aRelire) return undefined
  return f.aRelire.toLowerCase() === 'claude'
    ? 'Rédigée avec l’aide de Claude (IA), à relire'
    : 'À relire'
}
