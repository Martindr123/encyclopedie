import { describe, expect, it } from 'vitest'
import { ecrireAdresse, lireAdresse, vueDe } from './adresse'

describe('address', () => {
  it('opens the default tab when empty or unknown', () => {
    expect(lireAdresse('')).toEqual({ onglet: 'histoire' })
    expect(lireAdresse('#nimporte-quoi')).toEqual({ onglet: 'histoire' })
  })

  it('reads a fiche, with or without a tab', () => {
    expect(lireAdresse('#fiche/la-joconde')).toEqual({ onglet: 'histoire', fiche: 'la-joconde' })
    expect(lireAdresse('#histoire/fiche/concile-de-nicee')).toEqual({
      onglet: 'histoire',
      fiche: 'concile-de-nicee',
    })
  })

  it('does not open a tab that does not exist', () => {
    expect(lireAdresse('#inconnu')).toEqual({ onglet: 'histoire' })
  })

  it('opens the old Art tab as Arts › Peinture', () => {
    expect(lireAdresse('#art')).toEqual({ onglet: 'peinture' })
    expect(lireAdresse('#arts')).toEqual({ onglet: 'peinture' })
  })

  it('reads and writes the timeline view', () => {
    expect(lireAdresse('#histoire/frise')).toEqual({ onglet: 'histoire', vue: 'frise' })
    const a = { onglet: 'histoire', vue: 'frise', fiche: 'empire-romain' } as const
    expect(ecrireAdresse(a)).toBe('#histoire/frise/fiche/empire-romain')
    expect(lireAdresse(ecrireAdresse(a))).toEqual(a)
  })

  it('opens theme tabs on their timeline, and writes only the other view', () => {
    expect(lireAdresse('#litterature')).toEqual({ onglet: 'litterature' })
    expect(vueDe(lireAdresse('#litterature'))).toBe('frise')
    expect(vueDe(lireAdresse('#histoire'))).toBe('carte')
    expect(ecrireAdresse({ onglet: 'litterature', vue: 'frise' })).toBe('#litterature')
    const a = { onglet: 'philosophie', vue: 'carte', fiche: 'thomas-d-aquin' } as const
    expect(ecrireAdresse(a)).toBe('#philosophie/carte/fiche/thomas-d-aquin')
    expect(lireAdresse(ecrireAdresse(a))).toEqual(a)
  })

  it('leads the old theology tab to philosophy, and ignores a view a tab lacks', () => {
    expect(lireAdresse('#theologie')).toEqual({ onglet: 'philosophie' })
    expect(lireAdresse('#geographie/frise')).toEqual({ onglet: 'geographie' })
  })

  it('writes what it reads', () => {
    const a = { onglet: 'histoire', fiche: 'sainte-sophie' } as const
    expect(lireAdresse(ecrireAdresse(a))).toEqual(a)
    expect(ecrireAdresse({ onglet: 'histoire' })).toBe('#histoire')
  })
})
