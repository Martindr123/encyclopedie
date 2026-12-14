// What the app shows is written in the address after #, so the back button,
// a reload or a shared link bring back the same view:
//   #histoire                  a tab
//   #histoire/fiche/<id>       a fiche open in that tab
//   #histoire/frise            the tab seen as a timeline rather than a map
//   #histoire/frise/fiche/<id> a fiche open on the timeline
//   #fiche/<id>                a fiche, in the default tab (links inside fiches)

import { ONGLET_PAR_DEFAUT, ongletDisponible, type IdOnglet } from './onglets'

/** How a tab is seen: on the map (by default) or on the timeline. */
export type Vue = 'carte' | 'frise'

export interface Adresse {
  onglet: IdOnglet
  vue?: Vue
  fiche?: string
}

export function lireAdresse(hash: string): Adresse {
  const parties = hash.replace(/^#\/?/, '').split('/')
  const onglet = ongletDisponible(parties[0]) ?? ONGLET_PAR_DEFAUT
  if (ongletDisponible(parties[0])) parties.shift()
  const frise = parties[0] === 'frise'
  if (frise) parties.shift()
  const fiche = parties[0] === 'fiche' && parties[1] ? decodeURIComponent(parties[1]) : undefined
  return { onglet, ...(frise && { vue: 'frise' as const }), ...(fiche && { fiche }) }
}

export function ecrireAdresse({ onglet, vue, fiche }: Adresse): string {
  const base = vue === 'frise' ? `#${onglet}/frise` : `#${onglet}`
  return fiche ? `${base}/fiche/${encodeURIComponent(fiche)}` : base
}
