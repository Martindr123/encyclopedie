import { describe, expect, it } from 'vitest'
import { instantanePour, instantaneVoisin, type Instantane } from './instantanes'

const liste: Instantane[] = [-2000, -1000, 1, 1492, 1938, 1945].map((annee) => ({
  annee,
  fichier: `${annee}.geojson`,
}))

describe('instantanePour', () => {
  it('picks the latest snapshot at or before the year', () => {
    expect(instantanePour(1944, liste)?.annee).toBe(1938)
    expect(instantanePour(1945, liste)?.annee).toBe(1945)
    expect(instantanePour(1491, liste)?.annee).toBe(1)
    expect(instantanePour(-1, liste)?.annee).toBe(-1000)
  })

  it('falls back to the first snapshot before the range', () => {
    expect(instantanePour(-5000, liste)?.annee).toBe(-2000)
  })

  it('handles an empty list', () => {
    expect(instantanePour(1500, [])).toBeUndefined()
  })
})

describe('instantaneVoisin', () => {
  it('finds the previous and next snapshots', () => {
    expect(instantaneVoisin(liste[3], liste, -1)?.annee).toBe(1)
    expect(instantaneVoisin(liste[3], liste, 1)?.annee).toBe(1938)
    expect(instantaneVoisin(liste[0], liste, -1)).toBeUndefined()
  })
})
