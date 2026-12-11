import { describe, expect, it } from 'vitest'
import { capitaleA, entitePour, type DonneesTerritoires, type Entite } from './territoires'

const ottoman: Entite = {
  nom: 'Empire ottoman',
  capitales: [
    { nom: 'Söğüt', coords: [30.18, 40.02], debut: 1299, fin: 1329 },
    { nom: 'Bursa', coords: [29.06, 40.18], debut: 1329, fin: 1365 },
    { nom: 'Didymotique', coords: [26.5, 41.35], debut: 1361, fin: 1363 },
    { nom: 'Edirne', coords: [26.56, 41.68], debut: 1365, fin: 1453 },
    { nom: 'Constantinople', coords: [28.98, 41.01], debut: 1453, fin: 1922 },
    { nom: 'Istanbul', coords: [28.98, 41.01] },
  ],
}

describe('capital at a year', () => {
  it('follows dated capitals', () => {
    expect(capitaleA(ottoman, 1300)?.nom).toBe('Söğüt')
    expect(capitaleA(ottoman, 1400)?.nom).toBe('Edirne')
    expect(capitaleA(ottoman, 1600)?.nom).toBe('Constantinople')
  })

  it('prefers the most recent when two overlap', () => {
    expect(capitaleA(ottoman, 1362)?.nom).toBe('Didymotique')
  })

  it('ignores undated capitals when others are dated', () => {
    expect(capitaleA(ottoman, 1250)).toBeUndefined()
  })

  it('uses the main undated capital when none is dated', () => {
    const achemenides: Entite = {
      nom: 'Empire achéménide',
      capitales: [
        { nom: 'Babylone', coords: [44.42, 32.54] },
        { nom: 'Persépolis', coords: [52.89, 29.93], principale: true },
      ],
    }
    expect(capitaleA(achemenides, -450)?.nom).toBe('Persépolis')
  })

  it('shows nothing without a capital', () => {
    expect(capitaleA({ nom: 'X', capitales: [] }, 1000)).toBeUndefined()
  })
})

describe('entity at a year', () => {
  const donnees: DonneesTerritoires = {
    sources: {
      wikidata: { lien: '', licence: 'CC0' },
      wikipedia: { lien: '', licence: 'CC BY-SA 4.0' },
    },
    territoires: {
      France: [
        { wikidata: 'Q70972', jusqua: 1791 },
        { wikidata: 'Q142', depuis: 1792 },
      ],
    },
    entites: {
      Q70972: { nom: 'royaume de France', capitales: [] },
      Q142: { nom: 'France', capitales: [] },
    },
  }

  it('picks the period that contains the year', () => {
    expect(entitePour(donnees, 'France', 1500)?.nom).toBe('royaume de France')
    expect(entitePour(donnees, 'France', 1900)?.id).toBe('Q142')
    expect(entitePour(donnees, 'Atlantide', 1500)).toBeUndefined()
  })
})
