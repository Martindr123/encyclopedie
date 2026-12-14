import { describe, expect, it } from 'vitest'
import { disposer, niveauPour, periodesA, periodesVisibles } from './disposition'
import { anneeA, graduations, position } from './echelle'
import { regionDe, type DonneesFrise, type PeriodeMonde } from './modele'

const periode = (id: string, debut: number, fin: number | null, plus: Partial<PeriodeMonde> = {}) =>
  ({
    id,
    nom: id,
    type: 'etat',
    region: 'europe',
    debut,
    fin,
    niveau: 1,
    essentiel: [],
    ...plus,
  }) as PeriodeMonde

describe('timeline scale', () => {
  it('goes from 0 to 1 and back', () => {
    expect(position(-3500)).toBe(0)
    expect(position(3000)).toBe(1)
    for (const a of [-2000, -500, 476, 1453, 1914]) expect(anneeA(position(a))).toBeCloseTo(a, 6)
  })

  it('marks round years first, keeping labels apart', () => {
    const toutes = graduations(0, 1, 1000)
    expect(toutes).toContain(1000)
    expect(toutes).toContain(-2000)
    const proches = graduations(position(1900), position(1950), 1000)
    expect(proches).toContain(1910)
    expect(proches.every((a) => a >= 1900 && a <= 1950)).toBe(true)
  })
})

describe('timeline layout', () => {
  const egypte = periode('egypte', -3150, -30)
  const ancien = periode('ancien', -2686, -2181, { parent: 'egypte', niveau: 2 })
  const nouvel = periode('nouvel', -1550, -1069, { parent: 'egypte', niveau: 2 })
  const hittites = periode('hittites', -1650, -1180)

  it('shows more when zooming in, parts replacing the whole', () => {
    const toutes = [egypte, ancien, nouvel, hittites]
    expect(niveauPour(1000)).toBe(1)
    expect(periodesVisibles(toutes, 1).map((p) => p.id)).toEqual(['egypte', 'hittites'])
    expect(periodesVisibles(toutes, 2).map((p) => p.id)).toEqual(['ancien', 'nouvel', 'hittites'])
  })

  it('stacks overlapping periods and keeps successions on one line', () => {
    const rome = periode('rome', -509, -27)
    const empire = periode('empire', -27, 476, { suite: 'rome' })
    const celtes = periode('celtes', -800, -50)
    const barres = disposer([rome, empire, celtes])
    const ligne = (id: string) => barres.find((b) => b.periode.id === id)!.ligne
    expect(ligne('celtes')).toBe(0)
    expect(ligne('rome')).toBe(1)
    expect(ligne('empire')).toBe(1)
  })

  it('lists the periods at a year, the most detailed first', () => {
    expect(periodesA([egypte, nouvel, hittites], -1300).map((p) => p.id)).toEqual([
      'nouvel',
      'egypte',
      'hittites',
    ])
  })
})

describe('regions', () => {
  const donnees = {
    regions: [
      { id: 'europe', nom: 'Europe', couleur: '', zones: [[-25, 35, 29.5, 72]] },
      { id: 'orient', nom: 'Proche-Orient', couleur: '', zones: [[29.5, 12, 63, 43]] },
    ],
    ordreZones: ['europe', 'orient'],
  } as unknown as DonneesFrise

  it('places a point in its lane', () => {
    expect(regionDe(donnees, [28.98, 41.01])).toBe('europe')
    expect(regionDe(donnees, [44.4, 33.3])).toBe('orient')
    expect(regionDe(donnees, [-120, 40])).toBeUndefined()
  })
})

describe('around a period', async () => {
  const { bornes, duree, ailleurs } = await import('./contexte')

  it('writes dates and durations without a year 0', () => {
    expect(bornes({ debut: -27, fin: 476 })).toBe('27 av. J.-C. – 476')
    expect(bornes({ debut: -800, fin: -146 })).toBe('800 – 146 av. J.-C.')
    expect(bornes({ debut: 1958, fin: null })).toBe('depuis 1958')
    expect(duree(-27, 476)).toBe(502)
    expect(duree(1337, 1453)).toBe(116)
  })

  it('finds what existed elsewhere', () => {
    const donnees = {
      regions: [
        { id: 'europe', nom: 'Europe', couleur: '', zones: [] },
        { id: 'asie-est', nom: "Asie de l'Est", couleur: '', zones: [] },
      ],
      periodes: [periode('rome', -27, 476), periode('han', -206, 220, { region: 'asie-est' })],
      evenements: [],
    } as unknown as DonneesFrise
    expect(ailleurs(donnees, 100, 'europe').map((a) => a.periode.id)).toEqual(['han'])
  })
})

describe('landmarks of a period', async () => {
  const { reperesDe } = await import('./contexte')

  it('gives an event to the state with the nearest capital', () => {
    const donnees = {
      regions: [{ id: 'europe', nom: 'Europe', couleur: '', zones: [] }],
      periodes: [
        periode('byzance', 330, 1453, {
          capitales: [{ nom: 'Constantinople', coords: [28.98, 41.01] }],
        }),
        periode('carolingiens', 751, 987, {
          capitales: [{ nom: 'Aix-la-Chapelle', coords: [6.08, 50.78] }],
        }),
      ],
      evenements: [
        {
          id: 'sacre',
          nom: 'Couronnement de Charlemagne',
          debut: 800,
          region: 'europe',
          niveau: 1,
          coords: [12.45, 41.9],
        },
        {
          id: 'schisme',
          nom: 'Schisme',
          debut: 1054,
          region: 'europe',
          niveau: 1,
          coords: [28.98, 41.01],
        },
      ],
    } as unknown as DonneesFrise
    const [byzance, carolingiens] = donnees.periodes
    expect(reperesDe(byzance, donnees).map((r) => r.id)).toEqual(['schisme'])
    expect(reperesDe(carolingiens, donnees).map((r) => r.id)).toEqual(['sacre'])
  })
})
