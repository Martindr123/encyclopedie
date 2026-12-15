// Territory fiches, prepared by scripts/preparer-territoires.mjs from Wikidata
// (capitals, CC0) and French Wikipedia (summaries, CC BY-SA), stored in the app
// so they can be read offline.

/** A capital, with the years it was one (missing when Wikidata does not say). */
export interface Capitale {
  nom: string
  coords: [number, number]
  debut?: number
  fin?: number
  /** Marked as the main capital in Wikidata. */
  principale?: boolean
}

/** A state as described by Wikidata and Wikipedia. */
export interface Entite {
  nom: string
  article?: string
  resume?: string
  debut?: number
  fin?: number
  capitales: Capitale[]
  /** Wikidata ids of the states it replaced (P1365). */
  remplace?: string[]
  /** Wikidata ids of the states that replaced it (P1366). */
  remplacePar?: string[]
}

/** Which entity a name of the border maps stands for, possibly per period. */
export interface Periode {
  wikidata: string
  depuis?: number
  jusqua?: number
}

export interface DonneesTerritoires {
  sources: Record<'wikidata' | 'wikipedia', { lien: string; licence: string }>
  territoires: Record<string, Periode[]>
  entites: Record<string, Entite>
  /** French names of the map names (donnees/territoires/noms.yaml). */
  noms?: Record<string, string>
}

/** A name of the maps in French: from noms.yaml, otherwise as written on the maps. */
export function nomFrancais(donnees: DonneesTerritoires | undefined, nom: string): string {
  return donnees?.noms?.[nom] ?? nom
}

/** Name used to link a territory of the maps: the power ruling it, or its own name. */
export function cleTerritoire(p: { nom: string | null; souverain: string | null }) {
  return p.souverain ?? p.nom ?? undefined
}

/** The entity a territory of the maps stands for at a year, if known. */
export function entitePour(
  donnees: DonneesTerritoires,
  cle: string | undefined,
  annee: number,
): (Entite & { id: string }) | undefined {
  if (!cle) return undefined
  const periode = donnees.territoires[cle]?.find(
    (p) => (p.depuis ?? -Infinity) <= annee && annee <= (p.jusqua ?? Infinity),
  )
  const entite = periode && donnees.entites[periode.wikidata]
  return entite && { ...entite, id: periode.wikidata }
}

/**
 * The capital at a year. When Wikidata dates some capitals, only a dated one
 * whose years include this year counts (an undated one might be from another
 * era). When none is dated, the main one is used. Ties: the main one, then the
 * most recent.
 */
export function capitaleA(entite: Entite, annee: number): Capitale | undefined {
  const datees = entite.capitales.filter((c) => c.debut !== undefined || c.fin !== undefined)
  const candidates = datees.length
    ? datees.filter((c) => (c.debut ?? -Infinity) <= annee && annee <= (c.fin ?? Infinity))
    : entite.capitales
  return candidates.toSorted(
    (a, b) =>
      Number(!!b.principale) - Number(!!a.principale) ||
      (b.debut ?? -Infinity) - (a.debut ?? -Infinity),
  )[0]
}

/** Where and when to show a state on the map: the middle of its years, at its capital then. */
export function lieuDeLEntite(
  entite: Entite,
  aujourdhui: number,
): { annee: number; coords: [number, number] } | undefined {
  const annee = Math.round(((entite.debut ?? aujourdhui) + (entite.fin ?? aujourdhui)) / 2) || 1
  const capitale = capitaleA(entite, annee) ?? entite.capitales[0]
  return capitale && { annee, coords: capitale.coords }
}
