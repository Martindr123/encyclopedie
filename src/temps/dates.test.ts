import { describe, expect, it } from 'vitest'
import { anneeValide, decomposerAnnee, formaterAnnee } from './dates'

describe('dates', () => {
  it('formats BC and AD years', () => {
    expect(formaterAnnee(1492)).toBe('1492')
    expect(formaterAnnee(-500)).toBe('500 av. J.-C.')
    expect(decomposerAnnee(-44)).toEqual({ nombre: '44', ere: 'av. J.-C.' })
  })

  it('has no year 0', () => {
    expect(anneeValide(0)).toBe(1)
    expect(anneeValide(-1)).toBe(-1)
    expect(anneeValide(1453.4)).toBe(1453)
  })
})
