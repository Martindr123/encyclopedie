import { describe, expect, it } from 'vitest'
import type { FicheIndex } from '../fiches/modele'
import { fusionner, mediasOrphelins } from './fusion'

const publique = {
  id: 'nicee',
  titre: 'Concile de Nicée',
  type: 'evenement',
  importance: 4,
  images: [],
} as unknown as FicheIndex

const texte = (id: string, titre: string, plus = '') =>
  `---\nid: ${id}\ntitre: ${titre}\ntype: lieu\nimportance: 3\n${plus}---\n\nTexte.`

describe('fusion de contenu/ et de l’appareil', () => {
  it('ajoute les notions de l’appareil et remplace celles de contenu/', () => {
    const { fiches, origines } = fusionner(
      [publique],
      [
        { chemin: 'fiches/nicee.md', texte: texte('nicee', 'Nicée, mes notes'), modifie: 1 },
        {
          chemin: 'fiches/pont-du-gard.md',
          texte: texte('pont-du-gard', 'Pont du Gard'),
          modifie: 2,
        },
      ],
    )
    expect(fiches.map((f) => f.titre)).toEqual(['Nicée, mes notes', 'Pont du Gard'])
    expect(origines.get('nicee')).toBe('appareil')
  })

  it('cache une notion supprimée sur l’appareil, même publique', () => {
    const { fiches } = fusionner(
      [publique],
      [{ chemin: 'fiches/nicee.md', supprime: true, modifie: 3 }],
    )
    expect(fiches).toEqual([])
  })

  it('repère les images que plus aucune fiche ne montre', () => {
    const avecImage = texte(
      'a',
      'A',
      'images:\n  - fichier: medias/a.jpg\n    source: Photo personnelle\n    licence: Tous droits réservés\n',
    )
    const locaux = [
      { chemin: 'fiches/a.md', texte: avecImage, modifie: 1 },
      { chemin: 'medias/a.jpg', modifie: 1 },
      { chemin: 'medias/vieille.jpg', modifie: 1 },
    ]
    expect(mediasOrphelins(fusionner([], locaux).fiches, locaux)).toEqual(['medias/vieille.jpg'])
  })
})
