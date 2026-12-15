import { describe, expect, it } from 'vitest'
import { creerGraphe, notionsDeReference } from '../notions/notions'
import {
  age,
  contemporains,
  dates,
  friseDuTheme,
  presenceItem,
  type DonneesTheme,
  type ItemTheme,
} from './modele'

const item = (id: string, autres: Partial<ItemTheme>): ItemTheme => ({
  id,
  nom: id,
  sorte: 'personne',
  couloir: 'poesie',
  debut: 1800,
  fin: 1850,
  niveau: 1,
  ...autres,
})

const theme: DonneesTheme = {
  id: 'litterature',
  nom: 'Littérature',
  description: '',
  etendue: [-900, 2026],
  metier: 'Écrivain',
  sources: {
    redaction: '',
    wikidata: { lien: '', licence: '' },
    wikipedia: { lien: '', licence: '' },
  },
  eres: [],
  couloirs: [
    { id: 'courants', nom: 'Courants', couleur: '#888' },
    { id: 'poesie', nom: 'Poésie', couleur: '#b05', metier: 'Poète' },
  ],
  items: [
    item('romantisme', { sorte: 'mouvement', couloir: 'courants', debut: 1820, fin: 1850 }),
    item('victor-hugo', { debut: 1802, fin: 1885, courants: ['romantisme'] }),
    item('les-contemplations', {
      sorte: 'oeuvre',
      debut: 1856,
      fin: undefined,
      niveau: 2,
      auteur: 'victor-hugo',
      resume: 'Recueil.',
    }),
    item('bible', { sorte: 'oeuvre', debut: -900, fin: -150, essentiel: ['Livres.'] }),
    item('alfred-de-musset', { debut: 1810, fin: 1857, niveau: 2 }),
    item('annie-ernaux', { debut: 1940, fin: null, niveau: 2 }),
  ],
}

describe('theme tabs', () => {
  it('draws people and movements as bars, works as diamonds, long works as bars', () => {
    const frise = friseDuTheme(theme)
    expect(frise.regions.map((r) => r.id)).toEqual(['courants', 'poesie'])
    expect(frise.periodes.map((p) => [p.id, p.type])).toEqual([
      ['romantisme', 'mouvement'],
      ['victor-hugo', 'personne'],
      ['bible', 'oeuvre'],
      ['alfred-de-musset', 'personne'],
      ['annie-ernaux', 'personne'],
    ])
    // A living person: a bar that runs to today.
    expect(frise.periodes.at(-1)?.fin).toBeNull()
    expect(frise.evenements).toMatchObject([
      { id: 'les-contemplations', region: 'poesie', resume: 'Recueil.' },
    ])
  })

  it('links works to their author and people to their movements, both ways', () => {
    const graphe = creerGraphe(notionsDeReference(undefined, undefined, undefined, [theme]), [])
    expect(graphe.entrants('victor-hugo').map((e) => [e.type, e.notion.id])).toEqual([
      ['auteurs', 'les-contemplations'],
    ])
    expect(graphe.entrants('romantisme').map((e) => e.notion.id)).toEqual(['victor-hugo'])
  })

  it('merges an item two tabs share, with the links of both', () => {
    const autre: DonneesTheme = {
      ...theme,
      id: 'philosophie',
      items: [item('victor-hugo', { courants: ['humanisme'] })],
    }
    const notions = notionsDeReference(undefined, undefined, undefined, [theme, autre])
    const hugo = notions.filter((n) => n.id === 'victor-hugo')
    expect(hugo).toHaveLength(1)
    expect(hugo[0].relations.map((r) => r.vers)).toEqual(['romantisme', 'humanisme'])
  })

  it('writes dates and ages, a living person up to today', () => {
    const [, hugo, , , , ernaux] = theme.items
    expect(dates(hugo)).toBe('1802 – 1885')
    expect(age(hugo, 2026)).toBe(83)
    expect(dates(ernaux)).toBe("1940 – aujourd'hui")
    expect(age(ernaux, 2026)).toBe(86)
  })

  it('shows an item on the map during its life, fading just after', () => {
    const hugo = theme.items[1]
    expect(presenceItem(hugo, 1850, 2026)).toBe(1)
    expect(presenceItem(hugo, 1900, 2026)).toBeCloseTo(0.58)
    expect(presenceItem(hugo, 1950, 2026)).toBeUndefined()
  })

  it('finds the contemporaries whose lives overlap long enough', () => {
    const hugo = theme.items[1]
    expect(contemporains(hugo, theme).map((i) => i.id)).toEqual(['alfred-de-musset'])
  })
})
