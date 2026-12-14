// When and at which zoom a fiche shows on the map.
// A fiche stays visible some years around its dates, longer when it matters
// more, and fades out as the chosen year moves away from it.

import type { Fiche } from './modele'

type Dates = Pick<Fiche, 'debut' | 'fin' | 'importance'>

/** Years of visibility before and after a fiche's dates, by importance (1 to 5). */
export const MARGES = { 1: 10, 2: 20, 3: 40, 4: 70, 5: 100 } as const

/**
 * Minimum zoom to show a fiche, by importance. At world scale the map shows only
 * territories and capitals: fiches appear from a regional zoom (about 4), the
 * most important first. An open fiche is always shown.
 */
export const ZOOM_MINIMUM = { 1: 6, 2: 5.5, 3: 5, 4: 4.5, 5: 4 } as const

/** Distance in years between a year and a fiche's dates (0 inside them). */
export function distanceTemporelle(fiche: Dates, annee: number): number | undefined {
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
export function presence(fiche: Dates, annee: number): number | undefined {
  const distance = distanceTemporelle(fiche, annee)
  if (distance === undefined) return undefined
  const marge = MARGES[fiche.importance]
  if (distance > marge) return undefined
  return 1 - 0.7 * (distance / marge)
}
