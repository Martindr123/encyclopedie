// What the editor is asked to open.

import type { Fiche } from '../fiches/modele'

export interface Edition {
  /** One of my fiches to change (from contenu/ or this device). */
  id?: string
  /** A new notion: what is already known (a title typed in the search, an app notion to complete). */
  depart?: Partial<Fiche>
}

/** A place the editor can suggest (capitals, birthplaces, places of the timelines). */
export interface LieuConnu {
  nom: string
  coords: [number, number]
}

/** "43.947, 4.535" (latitude, longitude, as Google Maps copies it) -> [4.535, 43.947]. */
export function lireCoordonnees(texte: string): [number, number] | undefined {
  const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)\s*$/.exec(texte)
  if (!m) return undefined
  const [lat, lon] = [Number(m[1].replace(',', '.')), Number(m[2].replace(',', '.'))]
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return undefined
  return [lon, lat]
}

/** [4.535, 43.947] -> "43.947, 4.535" */
export const ecrireCoordonnees = ([lon, lat]: [number, number]) =>
  `${+lat.toFixed(4)}, ${+lon.toFixed(4)}`

/** The known place nearest to a point, if it is close (about 25 km). */
export function lieuProche(coords: [number, number], lieux: LieuConnu[]): LieuConnu | undefined {
  let meilleur: LieuConnu | undefined
  let distance = Infinity
  const cos = Math.cos((coords[1] * Math.PI) / 180)
  for (const l of lieux) {
    const d = Math.hypot((l.coords[0] - coords[0]) * cos, l.coords[1] - coords[1])
    if (d < distance) [meilleur, distance] = [l, d]
  }
  return distance < 0.23 ? meilleur : undefined
}
