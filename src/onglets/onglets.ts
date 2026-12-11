// The app's tabs. Each one is a way of looking at the map; the ☰ menu lists them.

export type IdOnglet = 'histoire' | 'geographie' | 'art' | 'theologie'

export interface Onglet {
  id: IdOnglet
  nom: string
  description: string
  /** False while the tab is still to be built (shown greyed out, "bientôt"). */
  disponible: boolean
}

export const ONGLETS: Onglet[] = [
  {
    id: 'histoire',
    nom: 'Histoire',
    description: 'Les territoires et leurs capitales à travers le temps',
    disponible: true,
  },
  {
    id: 'geographie',
    nom: 'Géographie',
    description: 'Le monde actuel et le quiz des capitales',
    disponible: false,
  },
  { id: 'art', nom: 'Art', description: 'Œuvres et artistes sur la carte', disponible: false },
  {
    id: 'theologie',
    nom: 'Théologie chrétienne',
    description: 'Conciles, textes et doctrines',
    disponible: false,
  },
]

export const ONGLET_PAR_DEFAUT: IdOnglet = 'histoire'

export function ongletDisponible(id: string): IdOnglet | undefined {
  return ONGLETS.find((o) => o.id === id && o.disponible)?.id
}
