import { describe, expect, it } from 'vitest'
import type { FicheIndex } from '../fiches/modele'
import { cibleDesNotes, notesParCible } from './notesSur'

const fiche = (id: string, plus: Partial<FicheIndex> = {}) =>
  ({ id, relations: [], masque: false, ...plus }) as unknown as FicheIndex
const sur = (cible: string) => ({ relations: [{ type: 'notes-sur' as const, vers: cible }] })

describe('mes notes sur une notion', () => {
  it('trouve la notion visée', () => {
    expect(cibleDesNotes(fiche('a-notes', sur('a')))).toBe('a')
    expect(cibleDesNotes(fiche('a'))).toBeUndefined()
    expect(cibleDesNotes(fiche('a', sur('a')))).toBeUndefined()
  })

  it('ne replie que les notes visant une notion qui existe, et pas les masquées', () => {
    const notes = notesParCible(
      [
        fiche('a-notes', sur('a')),
        fiche('a-autres', sur('a')),
        fiche('perdue', sur('inconnue')),
        fiche('cachee', { ...sur('a'), masque: true }),
      ],
      (id) => id === 'a',
    )
    expect([...notes.keys()]).toEqual(['a'])
    expect(notes.get('a')!.map((f) => f.id)).toEqual(['a-notes', 'a-autres'])
  })
})
