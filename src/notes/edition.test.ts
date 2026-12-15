import { describe, expect, it } from 'vitest'
import { ecrireCoordonnees, lieuProche, lireCoordonnees } from './edition'

describe('édition', () => {
  it('lit des coordonnées copiées de Google Maps (latitude, longitude)', () => {
    expect(lireCoordonnees('43.947, 4.535')).toEqual([4.535, 43.947])
    expect(lireCoordonnees('43,947; 4,535')).toEqual([4.535, 43.947])
    expect(lireCoordonnees('Nîmes')).toBeUndefined()
    expect(ecrireCoordonnees([4.535, 43.947])).toBe('43.947, 4.535')
  })

  it('trouve le lieu connu le plus proche, s’il est près', () => {
    const lieux = [
      { nom: 'Nîmes', coords: [4.36, 43.84] as [number, number] },
      { nom: 'Paris', coords: [2.35, 48.86] as [number, number] },
    ]
    expect(lieuProche([4.4, 43.85], lieux)?.nom).toBe('Nîmes')
    expect(lieuProche([0, 45], lieux)).toBeUndefined()
  })
})
