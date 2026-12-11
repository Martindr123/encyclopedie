// Where fiches come from. For now they are the Markdown files of contenu/,
// bundled into the app at build time (so they work offline). The rest of the
// app only uses this interface, so the storage can change later (IndexedDB at
// the editing step, then sync) without touching the views.

import { calculerRetroliens } from './liens'
import { lireFiche } from './lecture'
import type { Fiche } from './modele'
import { verifierEnsemble } from './verification'

export interface DepotFiches {
  fiches: Fiche[]
  parId: Map<string, Fiche>
  retroliens: Map<string, string[]>
  /** Problems found while reading (shown in the console and by verifier-fiches). */
  erreurs: string[]
  /** URL of an image listed in a fiche. */
  urlMedia(fichier: string): string
}

export function creerDepot(fichiers: Record<string, string>, baseMedias: string): DepotFiches {
  const fiches: Fiche[] = []
  const erreurs: string[] = []
  for (const [chemin, texte] of Object.entries(fichiers)) {
    const nom = chemin.split('/').pop() ?? chemin
    const lecture = lireFiche(nom, texte)
    erreurs.push(...lecture.erreurs)
    if (lecture.fiche) fiches.push(lecture.fiche)
  }
  erreurs.push(...verifierEnsemble(fiches))
  fiches.sort((a, b) => b.importance - a.importance || a.titre.localeCompare(b.titre, 'fr'))
  return {
    fiches,
    parId: new Map(fiches.map((f) => [f.id, f])),
    retroliens: calculerRetroliens(fiches),
    erreurs,
    urlMedia: (fichier) => `${baseMedias}${fichier}`,
  }
}

/** The fiches of contenu/, read once when the app starts. */
export function depotContenu(): DepotFiches {
  const fichiers = import.meta.glob<string>('/contenu/*.md', {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  return creerDepot(fichiers, `${import.meta.env.BASE_URL}contenu/`)
}
