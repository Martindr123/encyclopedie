// Is a point inside a shape? Used to find the country under a tap and the
// fiches located in a country. Plain ray casting: enough at map precision.

import type { Feature, Geometry, Position } from 'geojson'

function dansAnneau([x, y]: Position, anneau: Position[]): boolean {
  let dedans = false
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [xi, yi] = anneau[i]
    const [xj, yj] = anneau[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
  }
  return dedans
}

function dansPolygone(point: Position, anneaux: Position[][]): boolean {
  return dansAnneau(point, anneaux[0]) && !anneaux.slice(1).some((a) => dansAnneau(point, a))
}

export function contient(geometrie: Geometry, point: Position): boolean {
  if (geometrie.type === 'Polygon') return dansPolygone(point, geometrie.coordinates)
  if (geometrie.type === 'MultiPolygon') {
    return geometrie.coordinates.some((p) => dansPolygone(point, p))
  }
  return false
}

/** The first feature whose shape contains the point. */
export function sous<T extends Feature>(point: Position, features: T[]): T | undefined {
  return features.find((f) => f.geometry && contient(f.geometry, point))
}

// Coasts are simplified: a coastal city may fall just outside its country.
// These offsets (in degrees, about 10 to 30 km) look around the point too.
const AUTOUR: Position[] = [
  [0.1, 0],
  [-0.1, 0],
  [0, 0.1],
  [0, -0.1],
  [0.25, 0.25],
  [-0.25, 0.25],
  [0.25, -0.25],
  [-0.25, -0.25],
]

/** Like `sous`, but also a few kilometres around the point when nothing is right under it. */
export function pres<T extends Feature>(point: Position, features: T[]): T | undefined {
  const exact = sous(point, features)
  if (exact) return exact
  for (const [dx, dy] of AUTOUR) {
    const trouve = sous([point[0] + dx, point[1] + dy], features)
    if (trouve) return trouve
  }
  return undefined
}
