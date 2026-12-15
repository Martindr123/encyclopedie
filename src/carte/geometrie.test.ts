import type { Feature, Polygon } from 'geojson'
import { describe, expect, it } from 'vitest'
import { cadreAutour, cadreDe, contient, sous } from './geometrie'

const carre = (x: number, y: number): Feature<Polygon> => ({
  type: 'Feature',
  properties: { x },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, y],
        [x + 10, y],
        [x + 10, y + 10],
        [x, y + 10],
        [x, y],
      ],
      // A hole in the middle.
      [
        [x + 4, y + 4],
        [x + 6, y + 4],
        [x + 6, y + 6],
        [x + 4, y + 6],
        [x + 4, y + 4],
      ],
    ],
  },
})

describe('géométrie', () => {
  it('sait si un point est dans une forme, trous compris', () => {
    expect(contient(carre(0, 0).geometry, [1, 1])).toBe(true)
    expect(contient(carre(0, 0).geometry, [5, 5])).toBe(false)
    expect(contient(carre(0, 0).geometry, [11, 1])).toBe(false)
  })

  it('trouve la forme sous un point', () => {
    expect(sous([15, 2], [carre(0, 0), carre(10, 0)])?.properties?.x).toBe(10)
  })
})

describe('cadreDe', () => {
  const carre = (o: number, s: number, e: number, n: number) => [
    [
      [o, s],
      [e, s],
      [e, n],
      [o, n],
      [o, s],
    ],
  ]

  it('frames a shape', () => {
    expect(cadreDe({ type: 'Polygon', coordinates: carre(-5, 42, 8, 51) })).toEqual([-5, 42, 8, 51])
  })

  it('frames a shape across the 180th meridian past 180, not around the world', () => {
    const russie = {
      type: 'MultiPolygon' as const,
      coordinates: [carre(27, 41, 180, 77), carre(-180, 64, -169, 71)],
    }
    expect(cadreDe(russie)).toEqual([27, 41, 191, 77])
  })
})

describe('cadreAutour', () => {
  const carre = (o: number, s: number, e: number, n: number) => [
    [
      [o, s],
      [e, s],
      [e, n],
      [o, n],
      [o, s],
    ],
  ]

  it('leaves out the pieces far from the capital', () => {
    const france = {
      type: 'MultiPolygon' as const,
      coordinates: [carre(-5, 42, 8, 51), carre(8.5, 41.4, 9.6, 43), carre(-54.6, 2.1, -51.6, 5.8)],
    }
    expect(cadreAutour(france, [2.35, 48.86])).toEqual([-5, 41.4, 9.6, 51])
  })
})
