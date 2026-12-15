// The fingerprint Git gives a file: SHA-1 of "blob <size>\0<content>". The app
// computes it for each file of the device; GitHub gives it for each file of the
// repository. Same fingerprint, same content: nothing to send.

import type { FichierLocal } from './stockage'

export async function empreinte(octets: Uint8Array): Promise<string> {
  const entete = new TextEncoder().encode(`blob ${octets.length}\0`)
  const tout = new Uint8Array(entete.length + octets.length)
  tout.set(entete)
  tout.set(octets, entete.length)
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', tout))
  return [...hash].map((o) => o.toString(16).padStart(2, '0')).join('')
}

/** The bytes of a file of the device (its text in UTF-8, or its image). */
export async function octetsDe(f: Pick<FichierLocal, 'texte' | 'donnees'>): Promise<Uint8Array> {
  if (f.texte !== undefined) return new TextEncoder().encode(f.texte)
  return f.donnees ? new Uint8Array(await f.donnees.arrayBuffer()) : new Uint8Array()
}

/** Files the sync carries: notions and their images, nothing else of the repository. */
export const estSynchronise = (chemin: string) =>
  /^fiches\/[^/]+\.md$/.test(chemin) || /^medias\/[^/.][^/]*$/.test(chemin)
