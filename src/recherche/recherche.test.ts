import { describe, expect, it } from 'vitest'
import { creerGraphe, type Notion } from '../notions/notions'
import type { DonneesTheme } from '../themes/modele'
import {
  chercher,
  construireIndex,
  correspondance,
  grouper,
  lireAnnee,
  normaliser,
  type Entree,
} from './recherche'

describe('recherche', () => {
  it('ignore les accents, la casse, les ligatures et la ponctuation', () => {
    expect(normaliser('L’Œuvre au NOIR — Écrits')).toBe('l oeuvre au noir ecrits')
  })

  it('classe les correspondances : exacte, début, mots, milieu', () => {
    expect(correspondance('victor hugo', 'victor hugo')).toBe(100)
    expect(correspondance('victor hugo', 'vic')).toBe(85)
    expect(correspondance('victor hugo', 'hug vic')).toBe(70)
    expect(correspondance('empire ottoman', 'otto')).toBe(70)
    expect(correspondance('byzance', 'zan')).toBe(40)
    expect(correspondance('victor hugo', 'zola')).toBe(0)
  })

  it('reconnaît une année', () => {
    expect(lireAnnee('1789')).toBe(1789)
    expect(lireAnnee('-500')).toBe(-500)
    expect(lireAnnee('500 av. J.-C.')).toBe(-500)
    expect(lireAnnee('Hugo')).toBeUndefined()
  })

  const notion = (id: string, titre: string, plus: Partial<Notion> = {}): Notion => ({
    id,
    titre,
    type: 'personne',
    origine: 'reference',
    relations: [],
    ...plus,
  })
  const theme = {
    id: 'litterature',
    nom: 'Littérature',
    metier: 'Écrivain',
    couloirs: [{ id: 'poesie', nom: 'Poésie', metier: 'Poète' }],
    items: [
      {
        id: 'victor-hugo',
        nom: 'Victor Hugo',
        court: 'Hugo',
        sorte: 'personne',
        couloir: 'poesie',
        debut: 1802,
        fin: 1885,
        niveau: 1,
        oeuvres: [{ titre: 'Les Contemplations', annee: 1856 }],
      },
      {
        id: 'hugues-capet-poete',
        nom: 'Hugues le Poète',
        sorte: 'personne',
        couloir: 'poesie',
        debut: 1100,
        fin: 1150,
        niveau: 3,
      },
    ],
  } as unknown as DonneesTheme
  const graphe = creerGraphe(
    [
      notion('victor-hugo', 'Victor Hugo'),
      notion('hugues-capet-poete', 'Hugues le Poète'),
      notion('tunisie', 'Tunisie', { type: 'etat', wikidata: 'Q948' }),
    ],
    [notion('nicee', 'Concile de Nicée', { type: 'evenement', origine: 'fiche' })],
  )
  const index: Entree[] = construireIndex({
    graphe,
    themes: [theme],
    onglet: 'histoire',
    monde: {
      source: '',
      pays: [
        {
          iso: 'TUN',
          nom: 'Tunisie',
          continent: 'Afrique',
          capitale: { nom: 'Tunis', coords: [10.18, 36.8], wikidata: null },
          wikidata: 'Q948',
        },
      ],
    },
    periodesPays: {
      pays: {
        TUN: [
          {
            nom: 'Protectorat français de Tunisie',
            debut: 1881,
            fin: 1956,
            statut: 'Protectorat français',
            capitales: [],
          },
        ],
      },
    },
  })

  it('trouve un écrivain par son nom court, avant un moins connu', () => {
    const r = chercher(index, 'hug')
    expect(r.map((x) => x.entree.titre).slice(0, 2)).toEqual(['Victor Hugo', 'Hugues le Poète'])
    expect(r[0].entree.destination).toEqual({
      sorte: 'savoir',
      id: 'victor-hugo',
      onglets: ['litterature'],
    })
  })

  it('trouve un écrivain par une de ses œuvres, et dit pourquoi', () => {
    const [r] = chercher(index, 'contemplations')
    expect(r.entree.titre).toBe('Victor Hugo')
    expect(r.raison).toBe('œuvre : Les Contemplations')
  })

  it('trouve un pays par sa capitale, et une colonie dans la frise du pays', () => {
    expect(chercher(index, 'tunis').map((r) => r.entree.titre)).toEqual([
      'Tunisie',
      'Protectorat français de Tunisie',
    ])
    const [protectorat] = chercher(index, 'protectorat tunisie')
    expect(protectorat.entree.destination).toEqual({ sorte: 'pays', iso: 'TUN', annee: 1919 })
  })

  it('range mes fiches à part et propose une année', () => {
    expect(chercher(index, 'nicee')[0].entree.groupe).toBe('fiches')
    const r = chercher(index, '1881')
    expect(r[0].entree.destination).toEqual({ sorte: 'annee', annee: 1881 })
    expect(grouper(chercher(index, 'tunis')).map((g) => g.nom)).toEqual(['Pays', 'Histoire'])
  })
})
