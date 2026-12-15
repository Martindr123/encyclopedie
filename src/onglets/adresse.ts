// What the app shows is written in the address after #, so the back button,
// a reload or a shared link bring back the same view:
//   #histoire                  a tab, in its own view
//   #histoire/fiche/<id>       a fiche open in that tab
//   #histoire/frise            the tab in its other view (timeline rather than map)
//   #litterature/carte         …or map rather than timeline
//   #histoire/frise/fiche/<id> a fiche open on the timeline
//   #fiche/<id>                a fiche, in the default tab (links inside fiches)

import {
  ONGLET_PAR_DEFAUT,
  ongletDe,
  ongletDisponible,
  vueParDefaut,
  type IdOnglet,
  type Vue,
} from './onglets'

export type { Vue }

export interface Adresse {
  onglet: IdOnglet
  /** Given only when the address names it; otherwise the tab's own view. */
  vue?: Vue
  fiche?: string
}

export function lireAdresse(hash: string): Adresse {
  const parties = hash.replace(/^#\/?/, '').split('/')
  const onglet = ongletDisponible(parties[0]) ?? ONGLET_PAR_DEFAUT
  if (ongletDisponible(parties[0])) parties.shift()
  const vue = ongletDe(onglet).vues.find((v) => v === parties[0])
  if (vue) parties.shift()
  const fiche = parties[0] === 'fiche' && parties[1] ? decodeURIComponent(parties[1]) : undefined
  return { onglet, ...(vue && { vue }), ...(fiche && { fiche }) }
}

export function ecrireAdresse({ onglet, vue, fiche }: Adresse): string {
  const base = vue && vue !== vueParDefaut(onglet) ? `#${onglet}/${vue}` : `#${onglet}`
  return fiche ? `${base}/fiche/${encodeURIComponent(fiche)}` : base
}

/** The view a tab shows for an address (its own view when none is named). */
export const vueDe = (a: Adresse): Vue => a.vue ?? vueParDefaut(a.onglet)
