import { describe, expect, it } from 'vitest'
import { creerGraphe, type Notion } from '../notions/notions'
import type { FicheIndex } from '../fiches/modele'
import type { DonneesTheme } from '../themes/modele'
import {
  chercher,
  construireIndex,
  correspondance,
  grouper,
  lireAnnee,
  lireDemandeVecu,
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

describe('ce que j’ai lu, vu, visité', () => {
  it('comprend les demandes, et seulement elles', () => {
    expect(lireDemandeVecu('livres lus')).toEqual({ vecus: ['lu'], nom: 'Livres lus' })
    expect(lireDemandeVecu('Films vus')).toEqual({
      vecus: ['vu'],
      categorie: 'cinema',
      nom: 'Films vus',
    })
    expect(lireDemandeVecu('tableaux')).toBeUndefined()
    expect(lireDemandeVecu('mes tableaux')?.categorie).toBe('peinture')
    expect(lireDemandeVecu('mes lectures')?.vecus).toEqual(['lu'])
    expect(lireDemandeVecu('musées visités')?.vecus).toEqual(['visite'])
    expect(lireDemandeVecu('lu')?.nom).toBe('Lu par moi')
    expect(lireDemandeVecu('lumières')).toBeUndefined()
    expect(lireDemandeVecu('vu de la mer')).toBeUndefined()
  })

  const fiche = (id: string, titre: string, plus: Partial<FicheIndex>): FicheIndex =>
    ({
      id,
      titre,
      type: 'oeuvre',
      approx: false,
      lieux: [],
      themes: [],
      regions: [],
      importance: 3,
      liens: [],
      relations: [],
      images: [],
      sources: [],
      liensTexte: [],
      ...plus,
    }) as unknown as FicheIndex
  const fiches = [
    fiche('monte-cristo', 'Le Comte de Monte-Cristo', { vecu: 'lu', date: '2026-12-01' }),
    fiche('trois-mousquetaires', 'Les Trois Mousquetaires', { vecu: 'lu', date: '2026-12-10' }),
    fiche('metropolis', 'Metropolis', { vecu: 'vu', themes: ['cinema'] }),
    fiche('joconde', 'La Joconde', { vecu: 'vu', themes: ['peinture'] }),
    fiche('lumieres', 'Les Lumières', { type: 'mouvement' }),
  ]
  const graphe = creerGraphe(
    [],
    fiches.map((f) => ({
      id: f.id,
      titre: f.titre,
      type: f.type,
      origine: 'fiche',
      relations: [],
    })),
  )
  const index = construireIndex({ graphe, themes: [], onglet: 'histoire', fiches })

  it('liste ce qui est marqué, le plus récent d’abord, sous son propre titre', () => {
    const groupes = grouper(chercher(index, 'livres lus'))
    expect(groupes[0].nom).toBe('Livres lus')
    expect(groupes[0].liste.map((r) => r.entree.titre)).toEqual([
      'Les Trois Mousquetaires',
      'Le Comte de Monte-Cristo',
    ])
    expect(groupes[0].liste[0].raison).toBe('Lu le 10 décembre 2026')
  })

  it('distingue un film d’un tableau', () => {
    expect(chercher(index, 'films vus').map((r) => r.entree.titre)).toEqual(['Metropolis'])
    expect(chercher(index, 'tableaux vus').map((r) => r.entree.titre)).toEqual(['La Joconde'])
  })

  it('cherche aussi normalement : « lu » trouve les Lumières après mes lectures', () => {
    const titres = chercher(index, 'lu').map((r) => r.entree.titre)
    expect(titres.slice(0, 2)).toEqual(['Les Trois Mousquetaires', 'Le Comte de Monte-Cristo'])
    expect(titres).toContain('Les Lumières')
  })

  it('compte mes notes sur une notion (notes-sur) pour cette notion', () => {
    const confessions = fiche('confessions', 'Les Confessions', { themes: ['philosophie'] })
    const notes = fiche('confessions-mes-notes', 'Les Confessions', {
      vecu: 'lu',
      date: '2026-11-02',
      relations: [{ type: 'notes-sur', vers: 'confessions' }],
    })
    // The notes are folded into their target: they are not a notion of the network.
    const g = creerGraphe(
      [],
      [
        {
          id: 'confessions',
          titre: 'Les Confessions',
          type: 'oeuvre',
          origine: 'fiche',
          relations: [],
        },
      ],
    )
    const i = construireIndex({
      graphe: g,
      themes: [],
      onglet: 'histoire',
      fiches: [confessions, notes],
    })
    const lus = chercher(i, 'livres lus')
    expect(lus.map((r) => [r.entree.notion, r.raison])).toEqual([
      ['confessions', 'Lu le 2 novembre 2026'],
    ])
    expect(i.find((e) => e.notion === 'confessions')?.vecu?.categories).toContain('philosophie')
  })
})
