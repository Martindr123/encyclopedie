import { describe, expect, it } from 'vitest'
import donnees from '../../donnees/monde/pays.json'
import { CONTINENTS, type DonneesMonde } from './monde'

const { pays } = donnees as DonneesMonde

describe('pays actuels', () => {
  it('compte les 197 pays du quiz, sans doublon', () => {
    expect(pays).toHaveLength(197)
    expect(new Set(pays.map((p) => p.iso)).size).toBe(197)
  })

  it('donne à chaque pays un continent et une capitale placée', () => {
    for (const p of pays) {
      expect(CONTINENTS, p.nom).toContain(p.continent)
      const [lon, lat] = p.capitale.coords
      expect(Math.abs(lon) <= 180 && Math.abs(lat) <= 90, p.nom).toBe(true)
      expect(p.capitale.nom, p.nom).not.toBe('')
    }
  })

  it('garde les capitales choisies', () => {
    const capitale = (iso: string) => pays.find((p) => p.iso === iso)?.capitale.nom
    expect(capitale('FRA')).toBe('Paris')
    expect(capitale('BOL')).toBe('Sucre')
    expect(capitale('KAZ')).toBe('Astana')
  })
})
