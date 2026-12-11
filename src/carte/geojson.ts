// Map data is fetched here, in the page, rather than by MapLibre's background
// worker. Requests from the page always go through the offline cache (service
// worker); on Safari, requests from a worker may go to the network instead,
// which made the installed app slower online than offline.

import type { FeatureCollection } from 'geojson'

export const VIDE: FeatureCollection = { type: 'FeatureCollection', features: [] }

// The last few files stay in memory, so going back and forth in time is instant.
const GARDES = 8
const memoire = new Map<string, Promise<FeatureCollection>>()

export function chargerGeoJSON(url: string): Promise<FeatureCollection> {
  let promesse = memoire.get(url)
  if (promesse) {
    // Move to the end: most recently used.
    memoire.delete(url)
  } else {
    promesse = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url} : ${r.status}`)
      return r.json() as Promise<FeatureCollection>
    })
    promesse.catch(() => memoire.delete(url))
  }
  memoire.set(url, promesse)
  if (memoire.size > GARDES) memoire.delete(memoire.keys().next().value!)
  return promesse
}
