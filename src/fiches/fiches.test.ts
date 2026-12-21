import { describe, expect, it } from 'vitest'
import { indexer } from './dossier'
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
    masque: false,
    liens: [],
    relations: [],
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

  it('reads typed links, written as ids or as Obsidian links', () => {
    const texte = exemple.replace(
      'liens: [constantin-ier]',
      'liens: [constantin-ier]\netats: ["[[empire-romain]]"]\nmouvements: [paleochretien]',
    )
    expect(lireFiche('concile-de-nicee.md', texte).fiche?.relations).toEqual([
      { type: 'etats', vers: 'empire-romain' },
      { type: 'mouvements', vers: 'paleochretien' },
    ])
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
    const r = calculerRetroliens(fiches.map(indexer))
    expect(r.get('b')).toEqual(['a', 'c'])
    expect(r.get('a')).toEqual(['c'])
  })

  it('flags broken links and duplicate ids', () => {
    const erreurs = verifierEnsemble([fiche('a', { liens: ['zzz'] }), fiche('a')].map(indexer))
    expect(erreurs).toContain('id en double : a')
    expect(erreurs.join()).toMatch(/zzz/)
  })

  it('accepts links to a notion of the app or to a Wikidata id', () => {
    const f = fiche('a', { liens: ['ciceron', 'Q142', 'zzz'] })
    expect(verifierEnsemble([f].map(indexer), new Set(['ciceron']))).toEqual([
      'a : lien vers « zzz », fiche introuvable',
    ])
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

describe('rendreMarkdown', () => {
  it('turns Obsidian links into app links and flags missing fiches', async () => {
    const { rendreMarkdown } = await import('./markdown')
    const html = rendreMarkdown('Voir [[a]] et [[b|le B]] et [[zzz]].', (id) =>
      id === 'a' ? 'Fiche A' : id === 'b' ? 'Fiche B' : undefined,
    )
    expect(html).toContain('<a href="#fiche/a" class="lien-fiche" data-fiche="a">Fiche A</a>')
    expect(html).toContain('>le B</a>')
    expect(html).toContain('<span class="lien-casse"')
  })
})

describe('formaterPeriode', () => {
  it('formats single years, ranges and BC ranges', async () => {
    const { formaterPeriode } = await import('./periode')
    expect(formaterPeriode({ debut: 325, fin: 325, approx: false })).toBe('325')
    expect(formaterPeriode({ debut: 1503, fin: 1519, approx: true })).toBe('vers 1503 – 1519')
    expect(formaterPeriode({ debut: -500, fin: -300, approx: false })).toBe('500 – 300 av. J.-C.')
    expect(formaterPeriode({ debut: -27, fin: 14, approx: false })).toBe('27 av. J.-C. – 14')
    expect(formaterPeriode({ approx: false })).toBeUndefined()
  })
})

describe('date vécue', () => {
  it('lit et formate le jour d’un voyage', async () => {
    const { lireFiche } = await import('./lecture')
    const { formaterJour } = await import('./periode')
    const texte =
      '---\nid: v\ntitre: V\ntype: voyage\ndebut: 2026\ndate: 2026-12-15/2026-12-22\n---\n'
    expect(lireFiche('v.md', texte).fiche?.date).toBe('2026-12-15/2026-12-22')
    expect(formaterJour('2026-12-15')).toBe('15 décembre 2026')
    expect(formaterJour('2026-12-15/2026-12-22')).toBe('du 15 au 22 décembre 2026')
    expect(formaterJour('2026-12-28/2027-01-03')).toBe('du 28 décembre 2026 au 3 janvier 2027')
  })

  it('lit, écrit et formate ce que j’ai lu, vu ou visité', async () => {
    const { lireFiche } = await import('./lecture')
    const { ecrireFiche } = await import('./ecriture')
    const { formaterVecu } = await import('./periode')
    const texte = '---\nid: l\ntitre: Le Comte de Monte-Cristo\ntype: oeuvre\nvecu: lu\n---\n'
    const { fiche } = lireFiche('l.md', texte)
    expect(fiche?.vecu).toBe('lu')
    expect(ecrireFiche(fiche!)).toContain('vecu: lu')
    expect(formaterVecu({ type: 'oeuvre', vecu: 'lu' })).toBe('Lu')
    expect(formaterVecu({ type: 'oeuvre', vecu: 'lu', date: '2026-12-15' })).toBe(
      'Lu le 15 décembre 2026',
    )
    expect(formaterVecu({ type: 'lieu', vecu: 'visite', date: '2026-12-15/2026-12-16' })).toBe(
      'Visité du 15 au 16 décembre 2026',
    )
    expect(formaterVecu({ type: 'oeuvre', date: '2026-12-15' })).toBe('Vu le 15 décembre 2026')
    expect(formaterVecu({ type: 'oeuvre' })).toBeUndefined()
    const { erreurs } = lireFiche('x.md', '---\nid: x\ntitre: X\ntype: oeuvre\nvecu: adore\n---\n')
    expect(erreurs.some((e) => e.includes('vecu « adore » inconnu'))).toBe(true)
  })

  it('garde la mention « à relire » d’une fiche écrite par Claude', async () => {
    const { ecrireFiche } = await import('./ecriture')
    const { mentionRelecture } = await import('./modele')
    const texte = '---\nid: c\ntitre: La Cité de Dieu\ntype: oeuvre\na-relire: claude\n---\n'
    const { fiche } = lireFiche('c.md', texte)
    expect(fiche?.aRelire).toBe('claude')
    expect(ecrireFiche(fiche!)).toContain('a-relire: claude')
    expect(mentionRelecture(fiche!)).toBe('Rédigée avec l’aide de Claude (IA), à relire')
    expect(mentionRelecture({ aRelire: undefined })).toBeUndefined()
    expect(ecrireFiche({ ...fiche!, aRelire: undefined })).not.toContain('a-relire')
  })
})
