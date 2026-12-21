import { describe, expect, it } from 'vitest'
import type { DonneesFrise } from '../frise/modele'
import type { DonneesMonde } from '../monde/monde'
import type { DonneesTerritoires } from '../territoires/territoires'
import type { DonneesTheme } from '../themes/modele'
import { cheminDetail, construireDetails } from './details'

const territoires = {
  sources: {
    wikidata: { lien: 'https://www.wikidata.org/', licence: 'CC0' },
    wikipedia: { lien: 'https://fr.wikipedia.org/', licence: 'CC BY-SA 4.0' },
  },
  territoires: {},
  entites: {},
} as unknown as DonneesTerritoires
const frise = { periodes: [], evenements: [], regions: [], eres: [] } as unknown as DonneesFrise
const philosophie = {
  id: 'philosophie',
  nom: 'Philosophie',
  sources: { redaction: 'Rédigé avec l’aide de Claude (IA), à relire.' },
  couloirs: [{ id: 'latine', nom: 'Latins', couleur: '#000' }],
  items: [
    {
      id: 'augustin',
      nom: 'Augustin d’Hippone',
      sorte: 'personne',
      couloir: 'latine',
      role: 'Évêque',
      debut: 354,
      fin: 430,
      niveau: 1,
      essentiel: ['Il se convertit en 386.'],
      oeuvres: [
        { titre: 'Les Confessions', annee: 397, approx: true, id: 'confessions' },
        { titre: 'La Cité de Dieu', annee: 413, fin: 426 },
      ],
      naissance: { annee: 354, lieu: 'Thagaste' },
      article: 'https://fr.wikipedia.org/wiki/Augustin_d%27Hippone',
    },
  ],
} as unknown as DonneesTheme

describe('ce que l’app montre de ses notions, pour Claude', () => {
  const details = construireDetails(
    { territoires, monde: { pays: [] } as unknown as DonneesMonde, frise, themes: [philosophie] },
    { philosophie: { augustin: 'Augustin d’Hippone, né en 354 à Thagaste…' } },
  )
  const augustin = details.find((d) => d.id === 'augustin')!

  it('reprend le rôle, l’essentiel, les œuvres, les lieux et le résumé Wikipédia sourcé', () => {
    expect(augustin).toMatchObject({
      titre: 'Augustin d’Hippone',
      role: 'Évêque',
      essentiel: ['Il se convertit en 386.'],
      wikipedia: {
        texte: 'Augustin d’Hippone, né en 354 à Thagaste…',
        article: 'https://fr.wikipedia.org/wiki/Augustin_d%27Hippone',
        licence: 'CC BY-SA 4.0',
      },
      oeuvres: [
        { titre: 'Les Confessions', quand: 'vers 397', id: 'confessions' },
        { titre: 'La Cité de Dieu', quand: '413–426' },
      ],
      naissance: 'Thagaste, 354',
      redaction: 'Rédigé avec l’aide de Claude (IA), à relire.',
    })
    expect(augustin.article).toBeUndefined()
  })

  it('range chaque notion dans son petit fichier', () => {
    expect(cheminDetail('augustin')).toBe('notions/augustin.json')
  })
})
