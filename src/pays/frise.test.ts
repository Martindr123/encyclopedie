import { describe, expect, it } from 'vitest'
import type { Pays } from '../monde/monde'
import type { DonneesTerritoires } from '../territoires/territoires'
import { construireFrise, periodeA } from './frise'

const territoires = {
  sources: {},
  territoires: {
    France: [
      { wikidata: 'Q70972', jusqua: 1791 },
      { wikidata: 'Q142', depuis: 1792 },
    ],
    'Frankish Kingdom': [{ wikidata: 'Q146246' }],
    'Roman Empire': [{ wikidata: 'Q2277' }],
  },
  entites: {
    Q142: { nom: 'France', debut: 1792, capitales: [] },
    Q70972: { nom: 'royaume de France', debut: 987, fin: 1791, capitales: [] },
    Q146246: { nom: 'royaume des Francs', capitales: [] },
    Q2277: { nom: 'Empire romain', capitales: [] },
  },
  noms: { Franks: 'Francs' },
} as unknown as DonneesTerritoires

const france = { iso: 'FRA', nom: 'France', wikidata: 'Q142' } as Pays

describe('frise d’un pays', () => {
  const frise = construireFrise(
    [
      { debut: -1, fin: 399, cle: 'Roman Empire' },
      { debut: 400, fin: 499, cle: 'Franks' },
      { debut: 500, fin: 599, cle: 'Frankish Kingdom' },
      { debut: 600, fin: 999, cle: 'Frankish Kingdom' },
      { debut: 1000, fin: null, cle: 'France' },
    ],
    territoires,
    france,
  )

  it('relie chaque période à son État, en français, en coupant aux changements d’État', () => {
    expect(frise.map((p) => [p.debut, p.fin, p.titre])).toEqual([
      [-1, 399, 'Empire romain'],
      [400, 499, 'Francs'],
      [500, 999, 'Royaume des Francs'],
      [1000, 1791, 'Royaume de France'],
      [1792, null, 'France'],
    ])
  })

  it('trouve la période d’une année', () => {
    expect(periodeA(frise, 1500)?.titre).toBe('Royaume de France')
    expect(periodeA(frise, 2026)?.titre).toBe('France')
  })

  it('fond dans le pays actuel les noms non reliés qui suivent sa fondation', () => {
    const turquie = construireFrise(
      [
        { debut: 1400, fin: 1929, cle: 'Roman Empire' },
        { debut: 1930, fin: 1937, cle: 'Republic of Turkey' },
        { debut: 1938, fin: null, cle: 'Turkey' },
      ],
      {
        ...territoires,
        entites: { ...territoires.entites, Q43: { nom: 'Turquie', debut: 1923, capitales: [] } },
      } as DonneesTerritoires,
      { iso: 'TUR', nom: 'Turquie', wikidata: 'Q43' } as Pays,
    )
    expect(turquie.map((p) => [p.debut, p.fin, p.titre])).toEqual([
      [1400, 1922, 'Empire romain'],
      [1923, null, 'Turquie'],
    ])
  })

  it('termine par le pays actuel quand les cartes s’arrêtent sur un autre nom', () => {
    const f = construireFrise([{ debut: 1945, fin: null, cle: 'USA' }], territoires, {
      iso: 'XXX',
      nom: 'Pays',
      wikidata: null,
    } as Pays)
    expect(f.map((p) => [p.debut, p.fin, p.titre])).toEqual([
      [1945, 2012, 'USA'],
      [2013, null, 'Pays'],
    ])
  })
})
