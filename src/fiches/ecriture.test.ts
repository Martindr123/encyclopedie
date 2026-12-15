import { describe, expect, it } from 'vitest'
import { ecrireFiche, ouvrirTexte } from './ecriture'
import { lireFiche } from './lecture'

describe('écriture des fiches', () => {
  it('relit exactement chaque fiche de contenu/ après l’avoir réécrite', () => {
    const fichiers = import.meta.glob<string>('/contenu/*.md', {
      query: '?raw',
      import: 'default',
      eager: true,
    })
    for (const [chemin, texte] of Object.entries(fichiers)) {
      const nom = chemin.split('/').pop()!
      const avant = lireFiche(nom, texte).fiche!
      const { fiche, autres } = ouvrirTexte(avant.id, texte)!
      const apres = lireFiche(nom, ecrireFiche(fiche, autres)).fiche
      expect(apres, nom).toEqual(avant)
    }
  })

  it('écrit un en-tête lisible, dans l’ordre du brief, listes courtes sur une ligne', () => {
    const texte = ecrireFiche({
      id: 'pont-du-gard',
      titre: 'Pont du Gard',
      type: 'lieu',
      debut: 40,
      fin: 60,
      approx: true,
      lieux: [{ nom: 'Vers-Pont-du-Gard', coords: [4.535, 43.947] }],
      themes: ['art'],
      regions: [],
      importance: 3,
      liens: [],
      relations: [{ type: 'etats', vers: 'empire-romain' }],
      images: [],
      sources: [],
      masque: false,
      corps: 'Vu en **2024**.',
    })
    expect(texte).toBe(
      [
        '---',
        'id: pont-du-gard',
        'titre: Pont du Gard',
        'type: lieu',
        'debut: 40',
        'fin: 60',
        'approx: true',
        'lieux:',
        '  - nom: Vers-Pont-du-Gard',
        '    coords: [4.535, 43.947]',
        'themes: [art]',
        'importance: 3',
        'etats: [empire-romain]',
        '---',
        '',
        'Vu en **2024**.',
        '',
      ].join('\n'),
    )
  })

  it('garde les clés qu’il ne connaît pas, et la clé masque', () => {
    const texte =
      '---\nid: x\ntitre: X\ntype: concept\nimportance: 2\ntags: [a, b]\nzone: [1, 2, 3, 4]\n---\n'
    const { fiche, autres } = ouvrirTexte('x', texte)!
    const reecrit = ecrireFiche({ ...fiche, masque: true }, autres)
    expect(reecrit).toContain('tags: [a, b]')
    expect(reecrit).toContain('zone: [1, 2, 3, 4]')
    expect(reecrit).toContain('masque: true')
    expect(lireFiche('x.md', reecrit).fiche?.masque).toBe(true)
  })
})
