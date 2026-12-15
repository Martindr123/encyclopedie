// My notions = the public fiches of contenu/ (built into the app) + the files
// of this device. A device file replaces the contenu/ fiche of the same id; a
// deleted one hides it.

import { indexer } from '../fiches/dossier'
import { lireFiche } from '../fiches/lecture'
import type { FicheIndex } from '../fiches/modele'
import type { FichierLocal } from './stockage'

/** Where a notion comes from. */
export type Origine = 'contenu' | 'appareil'

export const cheminFiche = (id: string) => `fiches/${id}.md`
export const idDuChemin = (chemin: string) => /^fiches\/(.+)\.md$/.exec(chemin)?.[1]

export function fusionner(
  contenu: FicheIndex[],
  locaux: FichierLocal[],
): { fiches: FicheIndex[]; origines: Map<string, Origine>; erreurs: string[] } {
  const parId = new Map(contenu.map((f) => [f.id, f]))
  const origines = new Map<string, Origine>(contenu.map((f) => [f.id, 'contenu']))
  const erreurs: string[] = []
  for (const f of locaux) {
    const id = idDuChemin(f.chemin)
    if (!id) continue
    if (f.supprime) {
      parId.delete(id)
      origines.delete(id)
      continue
    }
    const lecture = lireFiche(`${id}.md`, f.texte ?? '')
    erreurs.push(...lecture.erreurs)
    if (!lecture.fiche) continue
    parId.set(id, indexer(lecture.fiche))
    origines.set(id, 'appareil')
  }
  const fiches = [...parId.values()].sort(
    (a, b) => b.importance - a.importance || a.titre.localeCompare(b.titre, 'fr'),
  )
  return { fiches, origines, erreurs }
}

/** Images of this device that no fiche shows any more. */
export function mediasOrphelins(fiches: FicheIndex[], locaux: FichierLocal[]): string[] {
  const utilises = new Set(fiches.flatMap((f) => f.images.map((i) => i.fichier)))
  return locaux
    .filter((f) => f.chemin.startsWith('medias/') && !f.supprime && !utilises.has(f.chemin))
    .map((f) => f.chemin)
}
