// The sync between this device and the private notes repository.
//
// For each file (fiches/<id>.md, medias/<name>) three versions are compared by
// their fingerprint (empreinte.ts):
//   - the device's (its content, or nothing if deleted here),
//   - the repository's (or nothing if absent there),
//   - the base: the repository's version at the last sync of this device.
// What changed on one side only is copied to the other. What changed on both
// sides in different ways is a conflict: nothing is overwritten, the
// repository's version is kept beside mine and I choose (Mes notions).
//
// One sync = read the repository's list of files, send my changes in one
// commit, then fetch theirs. The repository is reached through a small
// interface (ClientDepot), so another service could replace GitHub.

import { empreinte, estSynchronise, octetsDe } from './empreinte'
import type { FichierLocal } from './stockage'

/** What to do with one file. */
export type Action =
  /** Send this device's version to the repository. */
  | { sorte: 'envoyer'; chemin: string }
  /** Delete the file in the repository (deleted on this device). */
  | { sorte: 'effacer-distant'; chemin: string }
  /** Take the repository's version. */
  | { sorte: 'recevoir'; chemin: string; sha: string }
  /** Deleted in the repository: forget it here. */
  | { sorte: 'effacer-local'; chemin: string }
  /** Deleted on both sides: forget the trace. */
  | { sorte: 'oublier'; chemin: string }
  /** Same content on both sides: remember it as the base. */
  | { sorte: 'accorder'; chemin: string; sha: string }
  /** Changed on both sides: keep both, I choose. */
  | { sorte: 'conflit'; chemin: string; sha: string }

/** A file of the device, as the sync sees it. */
export interface EtatLocal {
  chemin: string
  /** Fingerprint of its content; undefined: deleted here. */
  sha?: string
  base?: string
  /** A conflict waits for my choice: the file is left alone. */
  conflit?: boolean
}

/** Decides what to do with each file. */
export function planifier(locaux: EtatLocal[], distants: Map<string, string>): Action[] {
  const actions: Action[] = []
  const parChemin = new Map(locaux.map((l) => [l.chemin, l]))
  const chemins = new Set([...parChemin.keys(), ...distants.keys()])
  for (const chemin of [...chemins].sort()) {
    if (!estSynchronise(chemin)) continue
    const l = parChemin.get(chemin)
    const r = distants.get(chemin)
    if (l?.conflit) continue
    if (!l) {
      if (r) actions.push({ sorte: 'recevoir', chemin, sha: r })
      continue
    }
    if (l.sha === r) {
      if (r === undefined) actions.push({ sorte: 'oublier', chemin })
      else if (l.base !== r) actions.push({ sorte: 'accorder', chemin, sha: r })
      continue
    }
    const ici = l.sha !== l.base
    const labas = r !== l.base
    if (ici && !labas) {
      actions.push(l.sha ? { sorte: 'envoyer', chemin } : { sorte: 'effacer-distant', chemin })
    } else if (labas && !ici) {
      actions.push(r ? { sorte: 'recevoir', chemin, sha: r } : { sorte: 'effacer-local', chemin })
    } else if (!l.sha) {
      // Deleted here, changed there: the repository's version comes back (nothing is lost).
      actions.push({ sorte: 'recevoir', chemin, sha: r! })
    } else if (!r) {
      // Changed here, deleted there: mine is sent again.
      actions.push({ sorte: 'envoyer', chemin })
    } else if (chemin.startsWith('medias/')) {
      // Images are never edited, only added: keep the repository's.
      actions.push({ sorte: 'recevoir', chemin, sha: r })
    } else {
      actions.push({ sorte: 'conflit', chemin, sha: r })
    }
  }
  return actions
}

/** The repository's state at the start of a sync. */
export interface EtatDistant {
  /** Its last commit (the new one is built on it). */
  commit: string
  arbre: string
  /** Path -> fingerprint, for the files the sync carries. */
  fichiers: Map<string, string>
}

/** The repository (GitHub: github.ts; tests: an in-memory one). */
export interface ClientDepot {
  lire(): Promise<EtatDistant>
  telecharger(sha: string): Promise<Uint8Array>
  /**
   * One commit with these changes (octets undefined: delete). Throws
   * DepotAvance when the repository moved meanwhile (the other device synced).
   */
  publier(
    sur: EtatDistant,
    changements: { chemin: string; octets?: Uint8Array }[],
    message: string,
  ): Promise<void>
}

/** The sync would delete most notions of the device: it stops and asks. */
export class ArretPrudent extends Error {
  constructor(n: number) {
    super(
      `Le dépôt ne contient plus ${n} notions de cet appareil : synchronisation arrêtée pour ne rien perdre. Vérifiez le dépôt choisi.`,
    )
  }
}

export class DepotAvance extends Error {
  constructor() {
    super('Le dépôt a changé pendant la synchronisation')
  }
}

/** How to update a file of the device after a sync. */
export type MiseAJour =
  /** The repository now has this version: it becomes the base. */
  | { sorte: 'base'; chemin: string; base: string }
  /** The repository's version replaces mine (if mine did not change meanwhile). */
  | { sorte: 'remplacer'; fichier: FichierLocal; siModifie?: number }
  /** Forget the file (if it did not change meanwhile). */
  | { sorte: 'retirer'; chemin: string; siModifie?: number }
  /** Keep the repository's version beside mine. */
  | {
      sorte: 'conflit'
      chemin: string
      conflit: NonNullable<FichierLocal['conflit']>
      siModifie: number
    }

export interface Bilan {
  envoyes: number
  recus: number
  supprimes: number
  conflits: number
}

const estTexte = (chemin: string) => chemin.endsWith('.md')

/** Makes sure every file has its fingerprint (files written before the sync existed). */
export async function avecEmpreintes(locaux: FichierLocal[]): Promise<FichierLocal[]> {
  return Promise.all(
    locaux.map(async (f) =>
      f.supprime || f.sha ? f : { ...f, sha: await empreinte(await octetsDe(f)) },
    ),
  )
}

/**
 * One sync. `locaux` is a snapshot of the device's files, with their
 * fingerprints. Returns how to update them; the caller applies it.
 */
export async function synchroniser(
  locaux: FichierLocal[],
  client: ClientDepot,
  message: (bilan: Bilan) => string,
): Promise<{ misesAJour: MiseAJour[]; bilan: Bilan }> {
  const distant = await client.lire()
  const actions = planifier(
    locaux.map((f) => ({
      chemin: f.chemin,
      sha: f.supprime ? undefined : f.sha,
      base: f.base,
      conflit: !!f.conflit,
    })),
    distant.fichiers,
  )
  // Safety: a repository emptied by mistake must not empty the device.
  const effaces = actions.filter((a) => a.sorte === 'effacer-local').length
  const suivis = locaux.filter((f) => !f.supprime && f.base).length
  if (effaces > 3 && effaces > suivis / 2) throw new ArretPrudent(effaces)

  const parChemin = new Map(locaux.map((f) => [f.chemin, f]))
  const misesAJour: MiseAJour[] = []
  const bilan: Bilan = { envoyes: 0, recus: 0, supprimes: 0, conflits: 0 }

  // 1. My changes, in one commit.
  const changements: { chemin: string; octets?: Uint8Array }[] = []
  for (const a of actions) {
    if (a.sorte === 'envoyer') {
      changements.push({ chemin: a.chemin, octets: await octetsDe(parChemin.get(a.chemin)!) })
      bilan.envoyes++
    } else if (a.sorte === 'effacer-distant') {
      changements.push({ chemin: a.chemin })
      bilan.supprimes++
    }
  }
  if (changements.length) await client.publier(distant, changements, message(bilan))
  for (const a of actions) {
    const f = parChemin.get(a.chemin)
    if (a.sorte === 'envoyer') misesAJour.push({ sorte: 'base', chemin: a.chemin, base: f!.sha! })
    if (a.sorte === 'effacer-distant' || a.sorte === 'oublier') {
      misesAJour.push({ sorte: 'retirer', chemin: a.chemin, siModifie: f?.modifie })
    }
    if (a.sorte === 'accorder') misesAJour.push({ sorte: 'base', chemin: a.chemin, base: a.sha })
  }

  // 2. Theirs.
  for (const a of actions) {
    const f = parChemin.get(a.chemin)
    if (a.sorte === 'effacer-local') {
      misesAJour.push({ sorte: 'retirer', chemin: a.chemin, siModifie: f?.modifie })
      bilan.supprimes++
    } else if (a.sorte === 'recevoir' || a.sorte === 'conflit') {
      const octets = await client.telecharger(a.sha)
      const contenu = estTexte(a.chemin)
        ? { texte: new TextDecoder().decode(octets) }
        : { donnees: new Blob([octets as BlobPart]) }
      if (a.sorte === 'recevoir') {
        misesAJour.push({
          sorte: 'remplacer',
          fichier: { chemin: a.chemin, ...contenu, sha: a.sha, base: a.sha, modifie: Date.now() },
          siModifie: f?.modifie,
        })
        bilan.recus++
      } else {
        misesAJour.push({
          sorte: 'conflit',
          chemin: a.chemin,
          conflit: { ...contenu, sha: a.sha },
          siModifie: f!.modifie,
        })
        bilan.conflits++
      }
    }
  }
  return { misesAJour, bilan }
}

/**
 * Applies a sync's updates to the device's files as they are now (they may
 * have changed during the sync: a change made meanwhile is never overwritten).
 */
export function appliquer(
  actuels: FichierLocal[],
  misesAJour: MiseAJour[],
): { ecrire: FichierLocal[]; oublier: string[] } {
  const parChemin = new Map(actuels.map((f) => [f.chemin, f]))
  const ecrire = new Map<string, FichierLocal>()
  const oublier: string[] = []
  const inchange = (chemin: string, siModifie?: number) =>
    parChemin.get(chemin)?.modifie === siModifie
  for (const m of misesAJour) {
    if (m.sorte === 'base') {
      const f = ecrire.get(m.chemin) ?? parChemin.get(m.chemin)
      if (f) ecrire.set(m.chemin, { ...f, base: m.base })
    } else if (m.sorte === 'remplacer') {
      if (inchange(m.fichier.chemin, m.siModifie)) ecrire.set(m.fichier.chemin, m.fichier)
    } else if (m.sorte === 'retirer') {
      if (inchange(m.chemin, m.siModifie) && parChemin.has(m.chemin)) oublier.push(m.chemin)
    } else if (inchange(m.chemin, m.siModifie)) {
      ecrire.set(m.chemin, { ...parChemin.get(m.chemin)!, conflit: m.conflit })
    }
  }
  return { ecrire: [...ecrire.values()], oublier }
}
