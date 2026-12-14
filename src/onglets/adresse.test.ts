import { describe, expect, it } from 'vitest'
import { ecrireAdresse, lireAdresse } from './adresse'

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

  it('does not open a tab that is not available yet', () => {
    expect(lireAdresse('#art')).toEqual({ onglet: 'histoire' })
  })

  it('reads and writes the timeline view', () => {
    expect(lireAdresse('#histoire/frise')).toEqual({ onglet: 'histoire', vue: 'frise' })
    const a = { onglet: 'histoire', vue: 'frise', fiche: 'empire-romain' } as const
    expect(ecrireAdresse(a)).toBe('#histoire/frise/fiche/empire-romain')
    expect(lireAdresse(ecrireAdresse(a))).toEqual(a)
  })

  it('writes what it reads', () => {
    const a = { onglet: 'histoire', fiche: 'sainte-sophie' } as const
    expect(lireAdresse(ecrireAdresse(a))).toEqual(a)
    expect(ecrireAdresse({ onglet: 'histoire' })).toBe('#histoire')
  })
})
