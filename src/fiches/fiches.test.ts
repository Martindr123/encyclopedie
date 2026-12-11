import { describe, expect, it } from 'vitest'
import { calculerRetroliens, liensDuCorps } from './liens'
import { lireFiche } from './lecture'
import type { Fiche } from './modele'
import { presence } from './temporalite'
import { verifierEnsemble } from './verification'

const exemple = `---
id: concile-de-nicee
titre: Concile de Nicée
type: evenement
debut: 325
fin: 325
lieux:
  - nom: Nicée
    coords: [29.72, 40.43]
themes: [theologie]
importance: 4
liens: [constantin-ier]
images:
  - fichier: medias/nicee.jpg
    source: Wikimedia Commons
    licence: Domaine public
---

Réuni par [[constantin-ier|Constantin]], il condamne l'[[arianisme]].
`

function fiche(id: string, autres: Partial<Fiche> = {}): Fiche {
  return {
    id,
    titre: id,
    type: 'concept',
    approx: false,
    lieux: [],
    themes: [],
    regions: [],
    importance: 3,
    liens: [],
    images: [],
    sources: [],
    corps: '',
    ...autres,
  }
}

describe('lireFiche', () => {
  it('reads a valid fiche', () => {
    const { fiche: f, erreurs } = lireFiche('concile-de-nicee.md', exemple)
    expect(erreurs).toEqual([])
    expect(f?.titre).toBe('Concile de Nicée')
    expect(f?.lieux[0].coords).toEqual([29.72, 40.43])
    expect(f?.corps).toContain('Réuni par')
  })

  it('reports problems without throwing', () => {
    const casse = exemple
      .replace('id: concile-de-nicee', 'id: autre')
      .replace('type: evenement', 'type: inconnu')
      .replace('[29.72, 40.43]', '[400, 40]')
      .replace('    licence: Domaine public\n', '')
    const { erreurs } = lireFiche('concile-de-nicee.md', casse)
    expect(erreurs.join('\n')).toMatch(/diffère du nom/)
    expect(erreurs.join('\n')).toMatch(/type « inconnu »/)
    expect(erreurs.join('\n')).toMatch(/coordonnées invalides/)
    expect(erreurs.join('\n')).toMatch(/source et une licence/)
  })

  it('rejects a file without header', () => {
    expect(lireFiche('x.md', 'juste du texte').fiche).toBeUndefined()
  })
})

describe('liens', () => {
  it('finds Obsidian links in the body', () => {
    expect(liensDuCorps('Voir [[a]], [[b|le B]] et [[c#section]].')).toEqual(['a', 'b', 'c'])
  })

  it('computes backlinks from header and body links', () => {
    const fiches = [
      fiche('a', { liens: ['b'] }),
      fiche('c', { corps: 'Cite [[b]] et [[a]].' }),
      fiche('b'),
    ]
    const r = calculerRetroliens(fiches)
    expect(r.get('b')).toEqual(['a', 'c'])
    expect(r.get('a')).toEqual(['c'])
  })

  it('flags broken links and duplicate ids', () => {
    const erreurs = verifierEnsemble([fiche('a', { liens: ['zzz'] }), fiche('a')])
    expect(erreurs).toContain('id en double : a')
    expect(erreurs.join()).toMatch(/zzz/)
  })
})

describe('presence', () => {
  const nicee = fiche('n', { debut: 325, fin: 325, importance: 4 })

  it('is full within the dates and fades with distance', () => {
    expect(presence(nicee, 325)).toBe(1)
    expect(presence(nicee, 360)).toBeCloseTo(0.65)
    expect(presence(nicee, 396)).toBeUndefined()
  })

  it('keeps important fiches visible longer', () => {
    expect(presence({ ...nicee, importance: 1 }, 340)).toBeUndefined()
    expect(presence({ ...nicee, importance: 5 }, 420)).toBeDefined()
  })

  it('hides undated fiches', () => {
    expect(presence(fiche('x'), 325)).toBeUndefined()
  })
})
