// When and at which zoom a fiche shows on the map.
// A fiche stays visible some years around its dates, longer when it matters
// more, and fades out as the chosen year moves away from it.

import type { Fiche } from './modele'

/** Years of visibility before and after a fiche's dates, by importance (1 to 5). */
export const MARGES = { 1: 10, 2: 20, 3: 40, 4: 70, 5: 100 } as const

/** Minimum zoom to show a fiche, by importance: only the essential at world scale. */
export const ZOOM_MINIMUM = { 1: 5, 2: 4, 3: 3, 4: 1.5, 5: 0 } as const

/** Distance in years between a year and a fiche's dates (0 inside them). */
export function distanceTemporelle(fiche: Fiche, annee: number): number | undefined {
  if (fiche.debut === undefined) return undefined
  const fin = fiche.fin ?? fiche.debut
  if (annee < fiche.debut) return fiche.debut - annee
  if (annee > fin) return annee - fin
  return 0
}

/**
 * Opacity of a fiche at a year: 1 within its dates, down to 0.3 at the edge of
 * its margin, undefined when it is not shown (out of range, or undated).
 */
export function presence(fiche: Fiche, annee: number): number | undefined {
  const distance = distanceTemporelle(fiche, annee)
  if (distance === undefined) return undefined
  const marge = MARGES[fiche.importance]
  if (distance > marge) return undefined
  return 1 - 0.7 * (distance / marge)
}
