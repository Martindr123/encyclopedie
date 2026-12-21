// Reads a whole folder of fiches (contenu/) and builds the light index the app
// loads at startup. Runs at build time (vite.config.ts) and in the tests, so it
// must not use anything specific to the browser or to Vite.

import { liensDuCorps } from './liens'
import { lireFiche } from './lecture'
import type { Fiche, FicheIndex } from './modele'
import { verifierEnsemble } from './verification'

/** A fiche without its text, plus the links found in the text. */
export function indexer(fiche: Fiche): FicheIndex {
  const { corps, ...reste } = fiche
  return { ...reste, liensTexte: [...new Set(liensDuCorps(corps))] }
}

/**
 * @param fichiers file path -> text of the Markdown file
 * @param autres ids of the app's own notions, which links may also lead to
 * @returns the fiches, sorted (most important first), and the problems found
 */
export function lireDossier(
  fichiers: Record<string, string>,
  autres?: ReadonlySet<string>,
): {
  fiches: Fiche[]
  erreurs: string[]
} {
  const fiches: Fiche[] = []
  const erreurs: string[] = []
  for (const [chemin, texte] of Object.entries(fichiers)) {
    const nom = chemin.split('/').pop() ?? chemin
    const lecture = lireFiche(nom, texte)
    erreurs.push(...lecture.erreurs)
    if (lecture.fiche) fiches.push(lecture.fiche)
  }
  erreurs.push(...verifierEnsemble(fiches.map(indexer), autres))
  fiches.sort((a, b) => b.importance - a.importance || a.titre.localeCompare(b.titre, 'fr'))
  return { fiches, erreurs }
}
