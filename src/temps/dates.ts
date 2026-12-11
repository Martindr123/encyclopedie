// Years are plain integers: negative = BC. There is no year 0 in history:
// 1 BC (-1) is directly followed by AD 1 (1).

/** Replaces the non-existent year 0 with AD 1. */
export function anneeValide(annee: number): number {
  const entiere = Math.round(annee)
  return entiere === 0 ? 1 : entiere
}

/** "1492", "500 av. J.-C." */
export function formaterAnnee(annee: number): string {
  return annee < 0 ? `${-annee} av. J.-C.` : String(annee)
}

/** Splits a year into its number and era, to style them separately. */
export function decomposerAnnee(annee: number): { nombre: string; ere: string } {
  return annee < 0
    ? { nombre: String(-annee), ere: 'av. J.-C.' }
    : { nombre: String(annee), ere: 'apr. J.-C.' }
}
