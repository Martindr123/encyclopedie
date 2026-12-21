// Typed links between notions. Each one is a key of a fiche's YAML header,
// holding a list of notion ids, for example:
//
//   etats: [france]          # the person, work or event belongs to France's timeline
//   mouvements: [romantisme] # …and to the timeline of a movement
//
// Obsidian shows these keys as properties; [[id]] is accepted as well as id.
// To add a kind of link: add a line here (the key, how it reads from the
// notion, and how it reads from the other side).

export const RELATIONS = {
  etats: {
    libelle: 'État',
    libelles: 'États',
    inverse: 'Dans sa frise',
  },
  mouvements: {
    libelle: 'Mouvement',
    libelles: 'Mouvements',
    inverse: 'Membres et œuvres',
  },
  auteurs: {
    libelle: 'Auteur',
    libelles: 'Auteurs',
    inverse: 'Œuvres',
  },
  'partie-de': {
    libelle: 'Fait partie de',
    libelles: 'Fait partie de',
    inverse: 'Comprend',
  },
  'successeur-de': {
    libelle: 'Succède à',
    libelles: 'Succède à',
    inverse: 'Lui succède',
  },
  // What I saw, visited or learnt during a trip of mine (a fiche of type voyage).
  voyages: {
    libelle: 'Voyage',
    libelles: 'Voyages',
    inverse: 'Vu pendant ce voyage',
  },
  // My personal notes on a notion I cannot or do not want to change (a public
  // fiche, a notion of the app): what I read or saw, when, what I kept from
  // it. The app shows them inside that notion, under "Mes notes", rather than
  // as a notion of their own (see notesSur.ts).
  'notes-sur': {
    libelle: 'Notes sur',
    libelles: 'Notes sur',
    inverse: 'Mes notes',
  },
} as const

export type TypeRelation = keyof typeof RELATIONS

export const TYPES_RELATIONS = Object.keys(RELATIONS) as TypeRelation[]

/** A typed link from one notion to another, by id. */
export interface Relation {
  type: TypeRelation
  vers: string
}

/** "[[france|la France]]" or "france" -> "france". */
export function idDeReference(valeur: string): string {
  const m = /^\s*\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]\s*$/.exec(valeur)
  return (m ? m[1] : valeur).trim()
}
