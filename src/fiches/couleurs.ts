import type { TypeFiche } from './modele'

// One ink colour per fiche type, readable on the map in both themes and distinct
// from the soft territory palette.
export const COULEURS_TYPES: Record<TypeFiche, string> = {
  evenement: '#c0462b',
  personne: '#2f6a99',
  oeuvre: '#8b4fa8',
  texte: '#4f8a3a',
  concept: '#b0831a',
  lieu: '#2e8582',
  periode: '#7a6650',
  voyage: '#c44f80',
  etat: '#9a5b2e',
  mouvement: '#5a6fb0',
}
