export interface Instantane {
  /** Year the borders describe (negative = BC). */
  annee: number
  /** Path of the GeoJSON file, relative to the source's base URL. */
  fichier: string
  /** Shown instead of the year, e.g. "actuelles" for today's borders. */
  libelle?: string
}

/**
 * Returns the snapshot to show for a year: the latest one at or before it, so
 * the map never shows borders that did not exist yet. Before the first
 * snapshot, the first one is used. `instantanes` must be sorted by year.
 */
export function instantanePour(annee: number, instantanes: Instantane[]): Instantane | undefined {
  let choisi = instantanes[0]
  for (const i of instantanes) {
    if (i.annee > annee) break
    choisi = i
  }
  return choisi
}

/** The snapshot just before or after the given one, if any. */
export function instantaneVoisin(
  actuel: Instantane,
  instantanes: Instantane[],
  sens: -1 | 1,
): Instantane | undefined {
  const index = instantanes.findIndex((i) => i.annee === actuel.annee)
  return index === -1 ? undefined : instantanes[index + sens]
}
