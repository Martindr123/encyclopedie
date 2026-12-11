// What the app shows is written in the address after #, so the back button,
// a reload or a shared link bring back the same view:
//   #histoire                  a tab
//   #histoire/fiche/<id>       a fiche open in that tab
//   #fiche/<id>                a fiche, in the default tab (links inside fiches)

import { ONGLET_PAR_DEFAUT, ongletDisponible, type IdOnglet } from './onglets'

export interface Adresse {
  onglet: IdOnglet
  fiche?: string
}

export function lireAdresse(hash: string): Adresse {
  const parties = hash.replace(/^#\/?/, '').split('/')
  const onglet = ongletDisponible(parties[0]) ?? ONGLET_PAR_DEFAUT
  if (ongletDisponible(parties[0])) parties.shift()
  const fiche = parties[0] === 'fiche' && parties[1] ? decodeURIComponent(parties[1]) : undefined
  return fiche ? { onglet, fiche } : { onglet }
}

export function ecrireAdresse({ onglet, fiche }: Adresse): string {
  return fiche ? `#${onglet}/fiche/${encodeURIComponent(fiche)}` : `#${onglet}`
}
