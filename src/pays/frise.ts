// A country's timeline: the states that held its present capital, from the
// oldest border map to today. The lineage comes from scripts/preparer-monde.mjs
// (which territory of each map contains the capital); here each period is
// matched with its Wikidata state (dates, capitals, Wikipedia summary).
//
// The maps often draw a colony in the colours of its ruling state (Tunisia in
// 1945 is "France"). The periods written by hand in donnees/monde/periodes.yaml
// (the protectorate, the colony, the mandate…) replace the maps during their
// years, under their own name and with their own summary.

import { DEBUT_MONDE_ACTUEL } from '../frontieres/histoire'
import type { Pays } from '../monde/monde'
import {
  capitaleA,
  entitePour,
  nomFrancais,
  type Capitale,
  type DonneesTerritoires,
  type Entite,
} from '../territoires/territoires'

/** As written by preparer-monde.mjs: one period per change of territory. */
export interface PeriodeBrute {
  debut: number
  /** null: until today. */
  fin: number | null
  /** Name of the territory on the maps (its ruling power), null when none is drawn. */
  cle: string | null
}

export type Lignees = Record<string, PeriodeBrute[]>

export interface PeriodeFrise {
  debut: number
  fin: number | null
  cle: string | null
  entite?: Entite & { id: string }
  titre: string
  /** What the territory was then (written by hand): "Protectorat français". */
  statut?: string
  /** The state it depended on (written by hand): "France". */
  puissance?: string
  /**
   * The state's capital lay outside the country: the territory was ruled from
   * elsewhere (set by marquerDependances, for periods not written by hand).
   */
  gouverneDepuis?: string
}

/** A period written by hand, as prepared by scripts/preparer-periodes.mjs. */
export interface PeriodeEcrite {
  nom: string
  debut: number
  fin: number
  statut: string
  puissance?: string
  wikidata?: string
  article?: string
  resume?: string
  capitales: Capitale[]
}

export interface DonneesPeriodes {
  pays: Record<string, PeriodeEcrite[]>
}

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** Splits a period where the same name on the maps stands for successive states. */
function decouper(p: PeriodeBrute, territoires: DonneesTerritoires): PeriodeBrute[] {
  const bornes = (p.cle ? (territoires.territoires[p.cle] ?? []) : [])
    .map((x) => x.depuis)
    .filter((d): d is number => d !== undefined && d > p.debut && (p.fin === null || d <= p.fin))
    .sort((a, b) => a - b)
  const morceaux: PeriodeBrute[] = []
  let debut = p.debut
  for (const b of bornes) {
    morceaux.push({ debut, fin: b - 1, cle: p.cle })
    debut = b
  }
  morceaux.push({ debut, fin: p.fin, cle: p.cle })
  return morceaux
}

/**
 * The timeline of a country, oldest period first. Successive periods of the
 * same state are merged; the last one is today's country.
 */
export function construireFrise(
  lignee: PeriodeBrute[],
  territoires: DonneesTerritoires | undefined,
  pays: Pays,
): PeriodeFrise[] {
  const periodes: PeriodeFrise[] = []
  for (const brute of lignee) {
    for (const p of territoires ? decouper(brute, territoires) : [brute]) {
      const entite = territoires ? entitePour(territoires, p.cle ?? undefined, p.debut) : undefined
      const precedente = periodes.at(-1)
      const meme =
        precedente &&
        (entite
          ? precedente.entite?.id === entite.id
          : !precedente.entite && precedente.cle === p.cle)
      if (precedente && meme) {
        precedente.fin = p.fin
        continue
      }
      if (precedente) precedente.fin = p.debut - 1
      periodes.push({
        ...p,
        entite,
        titre: entite
          ? majuscule(entite.nom)
          : p.cle
            ? nomFrancais(territoires, p.cle)
            : 'Aucun État sur les cartes',
      })
    }
  }

  // Today's country closes the timeline (the historical maps stop in 2012).
  const actuel = pays.wikidata ? territoires?.entites[pays.wikidata] : undefined
  const derniere = periodes.at(-1)
  if (derniere && actuel && derniere.entite?.id === pays.wikidata) {
    derniere.fin = null
  } else {
    // Today's country starts at its founding (Wikidata). Later periods drawn
    // under names not linked to any state ("Turkey", "Republic of Turkey")
    // are this country too.
    let debut = actuel?.debut ?? DEBUT_MONDE_ACTUEL
    while (periodes.length) {
      const p = periodes.at(-1)!
      if (p.debut < debut || (p.entite && p.entite.id !== pays.wikidata)) break
      periodes.pop()
    }
    const avant = periodes.at(-1)
    if (avant && avant.debut >= debut) debut = Math.max(DEBUT_MONDE_ACTUEL, avant.debut + 1)
    if (avant) avant.fin = debut - 1
    periodes.push({
      debut,
      fin: null,
      cle: null,
      entite: actuel && pays.wikidata ? { ...actuel, id: pays.wikidata } : undefined,
      titre: actuel ? majuscule(actuel.nom) : pays.nom,
    })
  }
  return periodes
}

/** Same state on the maps: same Wikidata entity, or same name when none. */
const identite = (p: PeriodeFrise) => p.entite?.id ?? p.cle

/**
 * Puts the periods written by hand into a country's timeline. During each of
 * them, what the maps drew is replaced. The maps' snapshots lag behind
 * history, so just after it, what they go on drawing of the ruling state is
 * dropped, and so is anything drawn before today's country when that country
 * was born as the written period ended (its independence). Today's country
 * always stays.
 */
export function avecPeriodesEcrites(
  frise: PeriodeFrise[],
  ecrites: PeriodeEcrite[] | undefined,
): PeriodeFrise[] {
  let liste = frise
  for (const e of ecrites ?? []) {
    const avant: PeriodeFrise[] = []
    const apres: PeriodeFrise[] = []
    // What the maps drew during the written period.
    const remplaces = new Set<string | null>()
    for (const p of liste) {
      const fin = p.fin ?? Infinity
      // Two written periods share the year one ends and the next begins.
      if (fin < e.debut || (p.statut && fin === e.debut)) avant.push(p)
      else if (p.debut > e.fin) apres.push(p)
      else {
        if (!p.statut) remplaces.add(identite(p))
        if (p.debut < e.debut) avant.push({ ...p, fin: e.debut - 1 })
        if (p.fin === null) apres.push({ ...p, debut: Math.max(p.debut, e.fin) })
        else if (fin > e.fin) apres.push({ ...p, debut: e.fin + 1 })
      }
    }

    // A scrap of a year or two left before it is a map lagging too: the
    // period before stretches to meet the written one.
    const juste = avant.at(-1)
    if (juste && juste.fin === e.debut - 1 && juste.fin - juste.debut < 2 && avant.length > 1) {
      avant.pop()
      avant[avant.length - 1] = { ...avant.at(-1)!, fin: e.debut - 1 }
    }

    const actuel = apres.at(-1)?.fin === null ? apres.at(-1) : undefined
    const neALaFin = actuel?.entite?.debut !== undefined && actuel.entite.debut <= e.fin + 2
    while (
      apres[0] &&
      apres[0] !== actuel &&
      !apres[0].statut &&
      (neALaFin || remplaces.has(identite(apres[0])))
    ) {
      apres.shift()
    }
    // No gap: what follows starts the year the written period ends (the year of
    // an independence is shared by the colony and the new state).
    const suivante = apres[0]
    if (suivante && suivante.debut > e.fin + 1) apres[0] = { ...suivante, debut: e.fin }
    if (suivante && suivante.debut < e.fin) apres[0] = { ...suivante, debut: e.fin }

    const ecrite: PeriodeFrise = {
      debut: e.debut,
      fin: e.fin,
      cle: null,
      titre: e.nom,
      statut: e.statut,
      puissance: e.puissance,
      entite: e.wikidata
        ? {
            id: e.wikidata,
            nom: e.nom,
            article: e.article,
            resume: e.resume,
            capitales: e.capitales,
          }
        : undefined,
    }
    liste = [...avant, ecrite, ...apres]
  }
  return liste
}

/**
 * Marks the periods ruled from a capital outside the country (the Ottoman
 * Empire in Bulgaria, Austria in Bohemia…), unless written by hand.
 */
export function marquerDependances(
  frise: PeriodeFrise[],
  dansLePays: (coords: [number, number]) => boolean,
): PeriodeFrise[] {
  return frise.map((p) => {
    if (p.statut || !p.entite || p.fin === null) return p
    const capitale = capitaleA(p.entite, p.fin)
    return capitale && !dansLePays(capitale.coords) ? { ...p, gouverneDepuis: capitale.nom } : p
  })
}

/** The period of the timeline that includes a year. */
export function periodeA(frise: PeriodeFrise[], annee: number): PeriodeFrise | undefined {
  return frise.find((p) => p.debut <= annee && (p.fin === null || annee <= p.fin))
}
