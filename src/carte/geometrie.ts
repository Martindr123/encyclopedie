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
 * The frame around a shape: [west, south, east, north]. For a shape across
 * the 180th meridian (Russia, Fiji, the Aleutians of the United States),
 * the east edge goes past 180 (Russia: 19 to 191) rather than spanning the
 * world; MapLibre reads such frames.
 */
export function cadreDe(geometrie: Geometry): [number, number, number, number] | undefined {
  const xs: number[] = []
  let [s, n] = [Infinity, -Infinity]
  const parcourir = (c: unknown): void => {
    if (typeof (c as number[])[0] === 'number') {
      const [x, y] = c as number[]
      xs.push(x)
      s = Math.min(s, y)
      n = Math.max(n, y)
    } else for (const sous of c as unknown[]) parcourir(sous)
  }
  if (geometrie.type === 'Polygon' || geometrie.type === 'MultiPolygon') {
    parcourir(geometrie.coordinates)
  }
  if (!xs.length) return undefined
  const etendue = (valeurs: number[]) =>
    valeurs.reduce(([min, max], v) => [Math.min(min, v), Math.max(max, v)], [Infinity, -Infinity])
  const [o, e] = etendue(xs)
  // The same longitudes counted from 0 to 360: narrower for a shape across 180.
  const [o2, e2] = etendue(xs.map((x) => (x < 0 ? x + 360 : x)))
  return e2 - o2 < e - o ? [o2, s, e2, n] : [o, s, e, n]
}

/** Distance in kilometres between two [longitude, latitude] points. */
export function distanceKm(a: Position, b: Position): number {
  const rad = Math.PI / 180
  const dLat = (b[1] - a[1]) * rad
  const dLon = (b[0] - a[0]) * rad
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

/**
 * The frame of a country around its capital: the pieces of land within
 * `rayon` km of it. France without Guiana and Réunion, the United States
 * without Alaska and Hawaii; otherwise the frame would show the ocean.
 */
export function cadreAutour(
  geometrie: Geometry,
  capitale: Position,
  rayon = 4500,
): [number, number, number, number] | undefined {
  if (geometrie.type !== 'MultiPolygon') return cadreDe(geometrie)
  const proches = geometrie.coordinates.filter((polygone) => {
    if (dansPolygone(capitale, polygone)) return true
    const c = cadreDe({ type: 'Polygon', coordinates: polygone })
    return c !== undefined && distanceKm(capitale, [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]) <= rayon
  })
  return cadreDe(proches.length ? { type: 'MultiPolygon', coordinates: proches } : geometrie)
}
