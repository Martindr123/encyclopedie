import { describe, expect, it } from 'vitest'
import type { DonneesTerritoires } from '../territoires/territoires'
import { creerGraphe, notionsDeReference, slug, type Notion } from './notions'

const territoires = {
  sources: {},
  territoires: {},
  entites: {
    Q142: { nom: 'France', debut: 1792, capitales: [], remplace: ['Q70972'] },
    Q70972: { nom: 'royaume de France', debut: 987, fin: 1791, capitales: [] },
    Q999999: { nom: 'France', debut: 2100, capitales: [] },
  },
} as unknown as DonneesTerritoires

const fiche = (id: string, autres: Partial<Notion> = {}): Notion => ({
  id,
  titre: id,
  type: 'personne',
  origine: 'fiche',
  relations: [],
  ...autres,
})

describe('notions', () => {
  it('fait des identifiants lisibles', () => {
    expect(slug('Royaume de France')).toBe('royaume-de-france')
    expect(slug("Côte d'Ivoire")).toBe('cote-d-ivoire')
  })

  it('crée les États de référence, sans doublon d’identifiant, avec leurs successions', () => {
    const notions = notionsDeReference(territoires, undefined)
    expect(notions.map((n) => n.id)).toEqual(['france', 'royaume-de-france', 'france-q999999'])
    expect(notions[0].relations).toEqual([{ type: 'successeur-de', vers: 'royaume-de-france' }])
  })

  it('relie mes fiches aux États, par identifiant ou par Wikidata', () => {
    const graphe = creerGraphe(notionsDeReference(territoires, undefined), [
      fiche('victor-hugo', {
        relations: [
          { type: 'etats', vers: 'Q142' },
          { type: 'mouvements', vers: 'romantisme' },
        ],
      }),
    ])
    expect(graphe.entrants('france').map((e) => e.notion.id)).toEqual(['victor-hugo'])
    const [etat, mouvement] = graphe.sortants('victor-hugo')
    expect(etat.notion?.id).toBe('france')
    // A notion not written yet: the link is kept, to create later.
    expect(mouvement).toEqual({ type: 'mouvements', id: 'romantisme', notion: undefined })
  })

  it('complète une notion de référence par la fiche du même nom', () => {
    const graphe = creerGraphe(notionsDeReference(territoires, undefined), [
      fiche('royaume-de-france', { type: 'etat', titre: 'Royaume de France', debut: undefined }),
    ])
    const n = graphe.parId.get('royaume-de-france')!
    expect(n.origine).toBe('fiche')
    expect(n.wikidata).toBe('Q70972')
    expect(n.debut).toBe(987)
  })
})
