// The private notes repository on GitHub, through its API (Git data: the list
// of files with their fingerprints, files, and one commit per sync). The app
// calls api.github.com directly with a "fine-grained" token limited to that
// repository, created by me and kept on each device. No server in between.

import { estSynchronise } from './empreinte'
import { DepotAvance, type ClientDepot, type EtatDistant } from './synchro'

/** A clear message for each problem, in French: shown in Mes notions. */
export class ErreurDepot extends Error {}

/** "Martindr123/encyclopedie-notes" or its GitHub address -> "owner/name". */
export function lireDepot(texte: string): string | undefined {
  const m = /^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(texte.trim())
  return m ? `${m[1]}/${m[2]}` : undefined
}

function versBase64(octets: Uint8Array): string {
  let binaire = ''
  for (let i = 0; i < octets.length; i += 0x8000) {
    binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000))
  }
  return btoa(binaire)
}

function depuisBase64(texte: string): Uint8Array {
  const binaire = atob(texte.replace(/\s/g, ''))
  const octets = new Uint8Array(binaire.length)
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i)
  return octets
}

export class ClientGitHub implements ClientDepot {
  #branche: string | undefined

  constructor(
    private depot: string,
    private jeton: string,
  ) {}

  async #appel<T>(chemin: string, options: { methode?: string; corps?: unknown } = {}): Promise<T> {
    let reponse: Response
    try {
      reponse = await fetch(`https://api.github.com/repos/${this.depot}${chemin}`, {
        method: options.methode ?? 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.jeton}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(options.corps !== undefined && { 'Content-Type': 'application/json' }),
        },
        body: options.corps === undefined ? undefined : JSON.stringify(options.corps),
        cache: 'no-store',
      })
    } catch {
      throw new ErreurDepot('Pas de connexion à GitHub')
    }
    if (reponse.ok) return reponse.json() as Promise<T>
    if (reponse.status === 401) throw new ErreurDepot('Jeton refusé : il est peut-être expiré')
    if (reponse.status === 404) {
      throw new ErreurDepot('Dépôt introuvable, ou le jeton n’y a pas accès')
    }
    if (reponse.status === 403) {
      throw new ErreurDepot(
        reponse.headers.get('X-RateLimit-Remaining') === '0'
          ? 'Trop de demandes à GitHub : réessayez dans une heure'
          : 'Le jeton n’a pas le droit d’écrire (Contents : Read and write)',
      )
    }
    if (reponse.status === 409)
      throw new ErreurDepot('Le dépôt est vide : ajoutez-y un fichier README')
    if (reponse.status === 422 && chemin.startsWith('/git/refs')) throw new DepotAvance()
    throw new ErreurDepot(`GitHub a répondu ${reponse.status}`)
  }

  async lire(): Promise<EtatDistant> {
    this.#branche ??= (await this.#appel<{ default_branch: string }>('')).default_branch
    const ref = await this.#appel<{ object: { sha: string } }>(`/git/ref/heads/${this.#branche}`)
    const commit = await this.#appel<{ tree: { sha: string } }>(`/git/commits/${ref.object.sha}`)
    const arbre = await this.#appel<{ tree: { path: string; type: string; sha: string }[] }>(
      `/git/trees/${commit.tree.sha}?recursive=1`,
    )
    const fichiers = new Map(
      arbre.tree
        .filter((e) => e.type === 'blob' && estSynchronise(e.path))
        .map((e) => [e.path, e.sha]),
    )
    return { commit: ref.object.sha, arbre: commit.tree.sha, fichiers }
  }

  async telecharger(sha: string): Promise<Uint8Array> {
    const blob = await this.#appel<{ content: string }>(`/git/blobs/${sha}`)
    return depuisBase64(blob.content)
  }

  async publier(
    sur: EtatDistant,
    changements: { chemin: string; octets?: Uint8Array }[],
    message: string,
  ): Promise<void> {
    const entrees = []
    for (const c of changements) {
      if (!c.octets) {
        entrees.push({ path: c.chemin, mode: '100644', type: 'blob', sha: null })
        continue
      }
      const blob = await this.#appel<{ sha: string }>('/git/blobs', {
        methode: 'POST',
        corps: { content: versBase64(c.octets), encoding: 'base64' },
      })
      entrees.push({ path: c.chemin, mode: '100644', type: 'blob', sha: blob.sha })
    }
    const arbre = await this.#appel<{ sha: string }>('/git/trees', {
      methode: 'POST',
      corps: { base_tree: sur.arbre, tree: entrees },
    })
    const commit = await this.#appel<{ sha: string }>('/git/commits', {
      methode: 'POST',
      corps: { message, tree: arbre.sha, parents: [sur.commit] },
    })
    // Moves the branch only if nobody pushed meanwhile (no force).
    await this.#appel(`/git/refs/heads/${this.#branche}`, {
      methode: 'PATCH',
      corps: { sha: commit.sha, force: false },
    })
  }
}
