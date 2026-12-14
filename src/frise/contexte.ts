// What a period or an event is surrounded by: its landmarks, what existed
// elsewhere at the same time, where to see it on the map.

import { formaterAnnee } from '../temps/dates'
import { FIN } from '../temps/echelle'
import { periodesA, periodesVisibles } from './disposition'
import type { Cadre, DonneesFrise, EvenementMonde, PeriodeMonde, Region } from './modele'

/** "27 av. J.-C. – 476", "vers 1235 – 1670", "depuis 1958" */
export function bornes(p: { debut: number; fin?: number | null; approx?: boolean }): string {
  const vers = p.approx ? 'vers ' : ''
  if (p.fin === null) return `${vers}depuis ${formaterAnnee(p.debut)}`
  if (p.fin === undefined || p.fin === p.debut) return vers + formaterAnnee(p.debut)
  if (p.debut < 0 && p.fin < 0) return `${vers}${-p.debut} – ${formaterAnnee(p.fin)}`
  return `${vers}${formaterAnnee(p.debut)} – ${formaterAnnee(p.fin)}`
}

/** Years elapsed, without the year 0 that never existed. */
export function duree(debut: number, fin: number | null): number {
  const f = fin ?? FIN
  return f - debut - (debut < 0 && f > 0 ? 1 : 0)
}

export interface Repere {
  nom: string
  annee: number
  fin?: number
  /** An event of the timeline, which opens; otherwise a fact from Wikidata. */
  id?: string
}

/** Beyond this distance from its capital (km), an event is not a state's own. */
const DISTANCE_MAX = 1300

/** The capital of a period at a year (or its first known one). */
function capitaleA(p: PeriodeMonde, annee: number): [number, number] | undefined {
  const connues = (p.capitales ?? []).filter((c) => c.coords)
  const alors = connues.find((c) => (c.debut ?? -Infinity) <= annee && annee <= (c.fin ?? Infinity))
  return (alors ?? connues[0])?.coords
}

/** Distance in kilometres between two [longitude, latitude] points. */
function distance([lon1, lat1]: [number, number], [lon2, lat2]: [number, number]): number {
  const rad = Math.PI / 180
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

/** The period and its ancestors and descendants: one same state. */
function famille(periode: PeriodeMonde, donnees: DonneesFrise): Set<string> {
  const ids = new Set([periode.id])
  for (let p = periode; p.parent;) {
    ids.add(p.parent)
    const parent = donnees.periodes.find((q) => q.id === p.parent)
    if (!parent) break
    p = parent
  }
  let ajout = true
  while (ajout) {
    ajout = false
    for (const q of donnees.periodes) {
      if (q.parent && ids.has(q.parent) && !ids.has(q.id)) {
        ids.add(q.id)
        ajout = true
      }
    }
  }
  return ids
}

/**
 * Whether an event of the region belongs to the period: it does when, of the
 * states of the region at that date, this one has the nearest capital
 * (Charlemagne's coronation in Rome goes to the Carolingians, not Byzantium),
 * and it is not too far from it.
 */
function appartient(
  e: EvenementMonde,
  periode: PeriodeMonde,
  donnees: DonneesFrise,
  siens: Set<string>,
): boolean {
  const ici = capitaleA(periode, e.debut)
  if (!e.coords || !ici) return true
  const proche = Math.min(
    ...[...siens].flatMap((id) => {
      const p = donnees.periodes.find((q) => q.id === id)
      const c = p && p.debut <= e.debut && e.debut <= (p.fin ?? FIN) && capitaleA(p, e.debut)
      return c ? [distance(e.coords!, c)] : []
    }),
    distance(e.coords, ici),
  )
  const autres = periodesA(
    donnees.periodes.filter((p) => p.region === periode.region && !siens.has(p.id)),
    e.debut,
  )
  // Far from its capital, an event belongs to a neighbour the timeline may not know.
  if (proche > DISTANCE_MAX) return false
  return autres.every((p) => {
    const c = capitaleA(p, e.debut)
    return !c || distance(e.coords!, c) >= proche
  })
}

/** The period's landmarks: the timeline's own events, then Wikidata's. */
export function reperesDe(periode: PeriodeMonde, donnees: DonneesFrise): Repere[] {
  const fin = periode.fin ?? FIN
  const siens = famille(periode, donnees)
  const propres = donnees.evenements.filter(
    (e) =>
      e.region === periode.region &&
      e.debut >= periode.debut &&
      e.debut <= fin &&
      appartient(e, periode, donnees, siens),
  )
  const dejaLa = new Set(propres.flatMap((e) => [e.wikidata, e.nom.toLowerCase()]))
  return [
    ...propres.map((e) => ({ nom: e.nom, annee: e.debut, fin: e.fin, id: e.id })),
    ...(periode.evenements ?? [])
      .filter((f) => !dejaLa.has(f.wikidata) && !dejaLa.has(f.nom.toLowerCase()))
      .map((f) => ({ nom: f.nom.charAt(0).toUpperCase() + f.nom.slice(1), annee: f.annee })),
  ].sort((a, b) => a.annee - b.annee)
}

/** For each other region, what existed there at a year (the most detailed period). */
export function ailleurs(
  donnees: DonneesFrise,
  annee: number,
  sauf?: string,
): { region: Region; periode: PeriodeMonde }[] {
  return donnees.regions.flatMap((region) => {
    if (region.id === sauf) return []
    const visibles = periodesVisibles(
      donnees.periodes.filter((p) => p.region === region.id),
      2,
    )
    return periodesA(visibles, annee)
      .slice(0, 2)
      .map((periode) => ({ region, periode }))
  })
}

/** The year at which to look around a period: the chosen one if inside, else its height. */
export function anneeDans(periode: PeriodeMonde, annee: number): number {
  if (periode.debut <= annee && annee <= (periode.fin ?? FIN)) return annee
  if (periode.carte) return periode.carte.annee
  return Math.round((periode.debut + (periode.fin ?? FIN)) / 2) || 1
}

/** Where and when to show something on the map. */
export interface VueCarte {
  annee: number
  zone?: Cadre
  coords?: [number, number]
}

export function surLaCarte(
  item: PeriodeMonde | EvenementMonde,
  donnees: DonneesFrise | undefined,
): VueCarte {
  if ('essentiel' in item) {
    if (item.carte) return { annee: item.carte.annee, zone: item.carte.zone }
    const capitale = item.capitales?.find((c) => c.coords)
    const annee = Math.round((item.debut + (item.fin ?? FIN)) / 2) || 1
    if (capitale?.coords) return { annee, coords: capitale.coords }
    const region = donnees?.regions.find((r) => r.id === item.region)
    return { annee, zone: region?.zones[0] }
  }
  return { annee: item.debut, coords: item.coords }
}
