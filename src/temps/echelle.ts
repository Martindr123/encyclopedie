// The time slider is not linear: recent centuries hold many more border changes
// than antiquity, so they get more room. Each segment maps a span of years to a
// share of the slider (from 0 to 1).

export const DEBUT = -2000
export const FIN = new Date().getFullYear()

const SEGMENTS: { de: number; a: number; part: number }[] = [
  { de: DEBUT, a: 0, part: 0.25 },
  { de: 0, a: 1500, part: 0.35 },
  { de: 1500, a: FIN, part: 0.4 },
]

/** Year -> position on the slider, between 0 and 1. */
export function anneeVersPosition(annee: number): number {
  let depart = 0
  for (const s of SEGMENTS) {
    if (annee <= s.a) {
      const t = Math.max(0, (annee - s.de) / (s.a - s.de))
      return depart + t * s.part
    }
    depart += s.part
  }
  return 1
}

/** Position on the slider (0 to 1) -> year. */
export function positionVersAnnee(position: number): number {
  let depart = 0
  for (const s of SEGMENTS) {
    if (position <= depart + s.part) {
      const t = Math.max(0, (position - depart) / s.part)
      return Math.round(s.de + t * (s.a - s.de))
    }
    depart += s.part
  }
  return FIN
}

/** Labels shown under the slider. */
export const GRADUATIONS = [-2000, -1000, 0, 500, 1000, 1500, 1800, FIN]
