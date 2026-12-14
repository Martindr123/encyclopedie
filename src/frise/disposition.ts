// Which periods the timeline shows at a zoom level, and on which line of their
// lane. Few at first, more when zooming in (principle of visual sobriety): a
// large period is replaced by its parts once they are visible (Égypte antique
// becomes Ancien, Moyen and Nouvel Empire).

import { position } from './echelle'
import type { PeriodeMonde } from './modele'

export type Niveau = 1 | 2 | 3

/** Pixels per unit of position (the whole timeline spans one unit). */
export function niveauPour(pixelsParUnite: number): Niveau {
  return pixelsParUnite < 1700 ? 1 : pixelsParUnite < 4200 ? 2 : 3
}

/** Smallest zoom (pixels per unit) at which a level appears. */
export const SEUILS: Record<Niveau, number> = { 1: 0, 2: 1700, 3: 4200 }

/** Periods shown at this level: a period gives way to its visible parts. */
export function periodesVisibles(periodes: PeriodeMonde[], niveau: Niveau): PeriodeMonde[] {
  const visibles = periodes.filter((p) => p.niveau <= niveau)
  const parents = new Set(visibles.map((p) => p.parent).filter(Boolean))
  return visibles.filter((p) => !parents.has(p.id))
}

export interface Barre {
  periode: PeriodeMonde
  /** Line within the lane, from 0 at the top. */
  ligne: number
  /** Positions on the scale, from 0 to 1. */
  debut: number
  fin: number
}

// Bars may touch (a state and its successor), not overlap; the drawing leaves
// a small gap between them.
const ECART = 1e-9

/** Level of a period's oldest ancestor: the parts of a major period stay on top. */
function rang(p: PeriodeMonde, parId: Map<string, PeriodeMonde>): number {
  let n: number = p.niveau
  for (let q = p.parent && parId.get(p.parent); q; q = q.parent && parId.get(q.parent)) {
    n = Math.min(n, q.niveau)
  }
  return n
}

/**
 * Places the periods of one lane on lines, without overlap. Major periods are
 * placed first, at the top; a period goes on the line of the one it continues
 * (or of its parent) when there is room, so successions read along a line.
 */
export function disposer(periodes: PeriodeMonde[], tous: PeriodeMonde[] = periodes): Barre[] {
  const parId = new Map(tous.map((p) => [p.id, p]))
  const ordre = periodes.toSorted(
    (a, b) => rang(a, parId) - rang(b, parId) || a.debut - b.debut || b.niveau - a.niveau,
  )
  const lignes: [number, number][][] = []
  const ligneDe = new Map<string, number>()
  const libre = (l: number, d: number, f: number) =>
    !lignes[l]?.some(([a, b]) => d < b - ECART && f > a + ECART)

  const barres: Barre[] = []
  for (const p of ordre) {
    const debut = position(p.debut)
    const fin = Math.max(position(p.fin ?? Infinity), debut + 0.0008)
    const preferees = [p.suite, p.parent]
      .map((id) => id && ligneDe.get(id))
      .filter((l): l is number => l !== undefined)
    let ligne = preferees.find((l) => libre(l, debut, fin))
    if (ligne === undefined) {
      ligne = 0
      while (!libre(ligne, debut, fin)) ligne++
    }
    ;(lignes[ligne] ??= []).push([debut, fin])
    ligneDe.set(p.id, ligne)
    barres.push({ periode: p, ligne, debut, fin })
  }
  return barres
}

/** Number of lines used by a lane's bars. */
export const nombreDeLignes = (barres: Barre[]) =>
  barres.reduce((n, b) => Math.max(n, b.ligne + 1), 0)

/** Periods of a region at a year, the most detailed first. */
export function periodesA(periodes: PeriodeMonde[], annee: number): PeriodeMonde[] {
  return periodes
    .filter((p) => p.debut <= annee && annee <= (p.fin ?? Infinity))
    .sort((a, b) => b.niveau - a.niveau || a.debut - b.debut)
}
