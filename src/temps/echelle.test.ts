import { describe, expect, it } from 'vitest'
import { DEBUT, FIN, anneeVersPosition, positionVersAnnee } from './echelle'

describe('time slider scale', () => {
  it('maps the ends of the range', () => {
    expect(anneeVersPosition(DEBUT)).toBe(0)
    expect(anneeVersPosition(FIN)).toBe(1)
    expect(positionVersAnnee(0)).toBe(DEBUT)
    expect(positionVersAnnee(1)).toBe(FIN)
  })

  it('round-trips years', () => {
    for (const annee of [-2000, -753, -44, 0, 476, 1492, 1789, 1945]) {
      expect(positionVersAnnee(anneeVersPosition(annee))).toBe(annee)
    }
  })

  it('gives recent centuries more room than antiquity', () => {
    const antiquite = anneeVersPosition(-1000) - anneeVersPosition(-1500)
    const moderne = anneeVersPosition(1900) - anneeVersPosition(1400)
    expect(moderne).toBeGreaterThan(antiquite)
  })
})
