// A country's timeline: the states that held its present capital, from the
// oldest border map to today. The lineage comes from scripts/preparer-monde.mjs
// (which territory of each map contains the capital); here each period is
// matched with its Wikidata state (dates, capitals, Wikipedia summary).

import { DEBUT_MONDE_ACTUEL } from '../frontieres/histoire'
import type { Pays } from '../monde/monde'
import {
  entitePour,
  nomFrancais,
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

/** The period of the timeline that includes a year. */
export function periodeA(frise: PeriodeFrise[], annee: number): PeriodeFrise | undefined {
  return frise.find((p) => p.debut <= annee && (p.fin === null || annee <= p.fin))
}
