// The notes kept on this device: a small IndexedDB database holding files, by
// path, exactly as in the private notes repository (fiches/<id>.md,
// medias/<name>). A deleted file stays as a "tombstone" (supprime: true) so
// that the coming sync can tell other devices to delete it too.
//
// IndexedDB is the browser's database: it works offline and keeps large data
// (images). Each browser and each home-screen app has its own.

export interface FichierLocal {
  /** "fiches/pont-du-gard.md", "medias/pont-du-gard-1.jpg" */
  chemin: string
  /** A fiche's Markdown text. */
  texte?: string
  /** An image. */
  donnees?: Blob
  /** When it last changed on this device (ms). */
  modifie: number
  /** Deleted: kept until every device knows. */
  supprime?: boolean
  /** Git fingerprint of the content (empreinte.ts): tells whether it changed. */
  sha?: string
  /** Fingerprint of the repository's version this one is based on (last sync). */
  base?: string
  /** Changed here and in the repository since the last sync: the repository's version, to choose. */
  conflit?: { texte?: string; donnees?: Blob; sha: string }
}

const BASE = 'encyclopedie-notes'
const MAGASIN = 'fichiers'

let ouverture: Promise<IDBDatabase> | undefined

function ouvrir(): Promise<IDBDatabase> {
  ouverture ??= new Promise((resoudre, rejeter) => {
    const demande = indexedDB.open(BASE, 1)
    demande.onupgradeneeded = () => {
      demande.result.createObjectStore(MAGASIN, { keyPath: 'chemin' })
    }
    demande.onsuccess = () => {
      const base = demande.result
      // Another page (a newer version of the app) needs the database: let it go.
      base.onversionchange = () => {
        base.close()
        ouverture = undefined
      }
      resoudre(base)
    }
    demande.onerror = () => rejeter(demande.error)
  })
  return ouverture
}

function attendre<T>(demande: IDBRequest<T>): Promise<T> {
  return new Promise((resoudre, rejeter) => {
    demande.onsuccess = () => resoudre(demande.result)
    demande.onerror = () => rejeter(demande.error)
  })
}

/** Every file of this device, tombstones included. */
export async function toutLire(): Promise<FichierLocal[]> {
  const base = await ouvrir()
  return attendre(base.transaction(MAGASIN).objectStore(MAGASIN).getAll())
}

/** Writes files and forgets others (all or none). */
export async function ecrire(fichiers: FichierLocal[], oublier: string[] = []): Promise<void> {
  const base = await ouvrir()
  const transaction = base.transaction(MAGASIN, 'readwrite')
  const magasin = transaction.objectStore(MAGASIN)
  for (const f of fichiers) magasin.put(f)
  for (const chemin of oublier) magasin.delete(chemin)
  await new Promise<void>((resoudre, rejeter) => {
    transaction.oncomplete = () => resoudre()
    transaction.onerror = () => rejeter(transaction.error)
    transaction.onabort = () => rejeter(transaction.error)
  })
}

/**
 * Asks the browser not to clear this data when space runs low. Safari grants
 * it to apps on the home screen; elsewhere it may refuse silently.
 */
export async function demanderPersistance(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
