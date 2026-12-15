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

/**
 * The frame around a shape: [west, south, east, north]. Undefined for a shape
 * that crosses the 180th meridian (Russia, Fiji…): its frame would span the world.
 */
export function cadreDe(geometrie: Geometry): [number, number, number, number] | undefined {
  let [o, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity]
  const parcourir = (c: unknown): void => {
    if (typeof (c as number[])[0] === 'number') {
      const [x, y] = c as number[]
      o = Math.min(o, x)
      e = Math.max(e, x)
      s = Math.min(s, y)
      n = Math.max(n, y)
    } else for (const sous of c as unknown[]) parcourir(sous)
  }
  if (geometrie.type === 'Polygon' || geometrie.type === 'MultiPolygon') {
    parcourir(geometrie.coordinates)
  }
  if (o === Infinity || e - o > 180) return undefined
  return [o, s, e, n]
}
