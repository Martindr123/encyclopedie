// Where fiches come from. The app keeps a light index of every fiche in memory
// (titles, dates, places, links: prepared at build time from contenu/ by
// vite.config.ts) and loads a fiche's text only when it is opened. Each text is
// a small separate file, stored offline with the rest of the app.
//
// The rest of the app only uses this interface, so the storage can change later
// (IndexedDB at the editing step, then sync) without touching the views.

import { erreurs, index } from 'virtual:fiches'
import { calculerRetroliens } from './liens'
import type { FicheIndex } from './modele'

export interface DepotFiches {
  fiches: FicheIndex[]
  parId: Map<string, FicheIndex>
  retroliens: Map<string, string[]>
  /** Problems found while reading (shown in the console and by verifier-fiches). */
  erreurs: string[]
  /** URL of an image listed in a fiche. */
  urlMedia(fichier: string): string
  /** The Markdown text of a fiche (without its header). */
  chargerCorps(id: string): Promise<string>
}

const ENTETE = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/

export function creerDepot(
  fiches: FicheIndex[],
  problemes: string[],
  baseMedias: string,
  chargeurs: Record<string, () => Promise<string>>,
): DepotFiches {
  return {
    fiches,
    parId: new Map(fiches.map((f) => [f.id, f])),
    retroliens: calculerRetroliens(fiches),
    erreurs: problemes,
    urlMedia: (fichier) => `${baseMedias}${fichier}`,
    async chargerCorps(id) {
      const charger = chargeurs[`/contenu/${id}.md`]
      if (!charger) return ''
      return (await charger()).replace(ENTETE, '').trim()
    },
  }
}

/** The fiches of contenu/. */
export function depotContenu(): DepotFiches {
  const chargeurs = import.meta.glob<string>('/contenu/*.md', { query: '?raw', import: 'default' })
  return creerDepot(index, erreurs, `${import.meta.env.BASE_URL}contenu/`, chargeurs)
}
