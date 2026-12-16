// The app's tabs. Each one is a way of looking at the map and the timeline;
// the ☰ menu lists them.

export type IdOnglet =
  | 'histoire'
  | 'geographie'
  | 'litterature'
  | 'philosophie'
  | 'peinture'
  | 'sculpture'
  | 'architecture'
  | 'musique'
  | 'cinema'

/** How a tab is seen: on the map or on the timeline. */
export type Vue = 'carte' | 'frise'

export interface Onglet {
  id: IdOnglet
  nom: string
  description: string
  /** False while the tab is still to be built (shown greyed out, "bientôt"). */
  disponible: boolean
  /** Its views, the default one first. */
  vues: Vue[]
  /** A tab of knowledge (donnees/themes/<id>/): its people, works and movements. */
  theme?: boolean
  /** Tabs of one family share an entry of the menu ("Arts": Peinture, Cinéma…). */
  groupe?: string
}

/** The families of tabs, as the menu shows them. */
export const GROUPES: Record<string, { nom: string; description: string }> = {
  arts: {
    nom: 'Arts',
    description: 'Peinture, sculpture, architecture, musique et cinéma',
  },
}

export const ONGLETS: Onglet[] = [
  {
    id: 'histoire',
    nom: 'Histoire',
    description: 'Les territoires et leurs capitales à travers le temps',
    disponible: true,
    vues: ['carte', 'frise'],
  },
  {
    id: 'geographie',
    nom: 'Géographie',
    description: 'Pays, capitales et fleuves du monde actuel, avec leurs jeux',
    disponible: true,
    vues: ['carte'],
  },
  {
    id: 'litterature',
    nom: 'Littérature',
    description: 'Écrivains, œuvres et courants, surtout français',
    disponible: true,
    vues: ['frise', 'carte'],
    theme: true,
  },
  {
    id: 'philosophie',
    nom: 'Philosophie et théologie',
    description: 'Philosophes, théologiens chrétiens, écoles et conciles',
    disponible: true,
    vues: ['frise', 'carte'],
    theme: true,
  },
  ...(
    [
      ['peinture', 'Peinture', 'Peintres, tableaux et mouvements'],
      ['sculpture', 'Sculpture', 'Sculpteurs et œuvres, de l’Antiquité à nos jours'],
      ['architecture', 'Architecture', 'Édifices, architectes et styles'],
      ['musique', 'Musique', 'Compositeurs, œuvres et courants'],
      ['cinema', 'Cinéma', 'Cinéastes, films et mouvements'],
    ] as const
  ).map(([id, nom, description]): Onglet => ({
    id,
    nom,
    description,
    disponible: true,
    vues: ['frise', 'carte'],
    theme: true,
    groupe: 'arts',
  })),
]

export const ONGLET_PAR_DEFAUT: IdOnglet = 'histoire'

/** Old addresses that still lead somewhere. */
const ANCIENS: Record<string, IdOnglet> = {
  theologie: 'philosophie',
  art: 'peinture',
  arts: 'peinture',
}

export function ongletDisponible(id: string): IdOnglet | undefined {
  const vrai = ANCIENS[id] ?? id
  return ONGLETS.find((o) => o.id === vrai && o.disponible)?.id
}

export const ongletDe = (id: IdOnglet) => ONGLETS.find((o) => o.id === id)!

/** The tab's own view (the first of its list). */
export const vueParDefaut = (id: IdOnglet): Vue => ongletDe(id).vues[0]

/** The theme tabs, whose data is in donnees/themes/. */
export const ONGLETS_THEMES = ONGLETS.filter((o) => o.theme && o.disponible).map((o) => o.id)
