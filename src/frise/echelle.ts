// The timeline's time scale. Like the date slider, it is not linear: the
// recent centuries, much better known and fuller of states, get more room.
// A "position" goes from 0 (3500 BC) to 1 (today); the view shows a window of
// positions, which zooming narrows.

import { FIN } from '../temps/echelle'

export const DEBUT_FRISE = -3500

const SEGMENTS: { de: number; a: number; part: number }[] = [
  { de: DEBUT_FRISE, a: -1000, part: 0.2 },
  { de: -1000, a: 1, part: 0.15 },
  { de: 1, a: 1000, part: 0.2 },
  { de: 1000, a: 1500, part: 0.13 },
  { de: 1500, a: 1800, part: 0.14 },
  { de: 1800, a: FIN, part: 0.18 },
]

/** Year -> position, from 0 to 1 (years before the start are at 0). */
export function position(annee: number): number {
  let depart = 0
  for (const s of SEGMENTS) {
    if (annee <= s.a) return depart + (Math.max(0, annee - s.de) / (s.a - s.de)) * s.part
    depart += s.part
  }
  return 1
}

/** Position -> year (not rounded). */
export function anneeA(pos: number): number {
  let depart = 0
  for (const s of SEGMENTS) {
    if (pos <= depart + s.part) return s.de + (Math.max(0, pos - depart) / s.part) * (s.a - s.de)
    depart += s.part
  }
  return FIN
}

/** A whole year at a position: there is no year 0. */
export function anneeEntiere(pos: number): number {
  const a = Math.round(anneeA(pos))
  return a === 0 ? 1 : a
}

const PAS = [1000, 500, 250, 100, 50, 25, 10, 5, 1]

/**
 * Years to mark on the axis between two positions, at least `ecart` pixels
 * apart: round thousands first, then finer steps where there is room (the
 * scale is not linear, so steps differ along the axis).
 */
export function graduations(debut: number, fin: number, largeur: number, ecart = 70): number[] {
  const px = (a: number) => ((position(a) - debut) / (fin - debut)) * largeur
  const premiere = Math.floor(anneeA(debut))
  const derniere = Math.ceil(anneeA(fin))
  const gardees: { annee: number; x: number }[] = []
  for (const pas of PAS) {
    if ((derniere - premiere) / pas > 4000) continue
    for (let a = Math.ceil(premiere / pas) * pas; a <= derniere; a += pas) {
      const annee = a === 0 ? 1 : a
      const x = px(annee)
      if (x < -1 || x > largeur + 1) continue
      if (gardees.some((g) => g.annee === annee || Math.abs(g.x - x) < ecart)) continue
      gardees.push({ annee, x })
    }
  }
  return gardees.map((g) => g.annee).sort((a, b) => a - b)
}

/** "500 av.", "an 1", "1453" */
export function libelleGraduation(a: number): string {
  return a < 0 ? `${-a} av.` : a === 1 ? 'an 1' : String(a)
}
