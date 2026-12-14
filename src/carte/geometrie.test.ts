import type { Feature, Polygon } from 'geojson'
import { describe, expect, it } from 'vitest'
import { contient, sous } from './geometrie'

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
