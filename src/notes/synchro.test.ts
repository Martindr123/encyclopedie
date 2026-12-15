import { describe, expect, it } from 'vitest'
import { empreinte } from './empreinte'
import type { FichierLocal } from './stockage'
import {
  appliquer,
  ArretPrudent,
  avecEmpreintes,
  DepotAvance,
  planifier,
  synchroniser,
  type ClientDepot,
  type EtatDistant,
} from './synchro'

describe('empreinte Git', () => {
  it('donne la même empreinte que Git', async () => {
    const texte = (t: string) => new TextEncoder().encode(t)
    expect(await empreinte(texte(''))).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
    expect(await empreinte(texte('hello world\n'))).toBe('3b18e512dba79e4c8300dd08aeb37f8e728b8dad')
  })
})

describe('plan de synchronisation', () => {
  const plan = (l: Parameters<typeof planifier>[0], r: Record<string, string>) =>
    planifier(l, new Map(Object.entries(r))).map((a) => `${a.sorte} ${a.chemin}`)

  it('envoie ce qui a changé ici, reçoit ce qui a changé là-bas', () => {
    expect(
      plan(
        [
          { chemin: 'fiches/a.md', sha: 'a2', base: 'a1' },
          { chemin: 'fiches/b.md', sha: 'b1', base: 'b1' },
          { chemin: 'fiches/nouvelle.md', sha: 'n1' },
          { chemin: 'fiches/pareille.md', sha: 'p1', base: 'p1' },
        ],
        {
          'fiches/a.md': 'a1',
          'fiches/b.md': 'b2',
          'fiches/c.md': 'c1',
          'fiches/pareille.md': 'p1',
        },
      ),
    ).toEqual([
      'envoyer fiches/a.md',
      'recevoir fiches/b.md',
      'recevoir fiches/c.md',
      'envoyer fiches/nouvelle.md',
    ])
  })

  it('propage les suppressions dans les deux sens', () => {
    expect(
      plan(
        [
          { chemin: 'fiches/supprimee-ici.md', base: 'x1' },
          { chemin: 'fiches/supprimee-la-bas.md', sha: 'y1', base: 'y1' },
          { chemin: 'fiches/jamais-envoyee.md' },
        ],
        { 'fiches/supprimee-ici.md': 'x1' },
      ),
    ).toEqual([
      'oublier fiches/jamais-envoyee.md',
      'effacer-distant fiches/supprimee-ici.md',
      'effacer-local fiches/supprimee-la-bas.md',
    ])
  })

  it('ne perd rien : conflit si les deux ont changé, la version modifiée gagne sur la suppression', () => {
    expect(
      plan(
        [
          { chemin: 'fiches/deux.md', sha: 'd2', base: 'd1' },
          { chemin: 'fiches/sup-ici.md', base: 's1' },
          { chemin: 'fiches/sup-la-bas.md', sha: 't2', base: 't1' },
          { chemin: 'fiches/en-attente.md', sha: 'e2', base: 'e1', conflit: true },
        ],
        { 'fiches/deux.md': 'd3', 'fiches/sup-ici.md': 's2', 'fiches/en-attente.md': 'e3' },
      ),
    ).toEqual([
      'conflit fiches/deux.md',
      'recevoir fiches/sup-ici.md',
      'envoyer fiches/sup-la-bas.md',
    ])
  })

  it('ignore le reste du dépôt (README, .gitkeep)', () => {
    expect(plan([], { 'README.md': 'r', 'fiches/.gitkeep': 'g', 'medias/.gitkeep': 'g' })).toEqual(
      [],
    )
  })
})

/** A repository in memory, like GitHub's. */
class DepotMemoire implements ClientDepot {
  fichiers = new Map<string, Uint8Array>()
  commits = 0
  async lire(): Promise<EtatDistant> {
    const fichiers = new Map<string, string>()
    for (const [chemin, octets] of this.fichiers) fichiers.set(chemin, await empreinte(octets))
    return { commit: String(this.commits), arbre: '', fichiers }
  }
  async telecharger(sha: string) {
    for (const octets of this.fichiers.values())
      if ((await empreinte(octets)) === sha) return octets
    throw new Error('introuvable')
  }
  async publier(sur: EtatDistant, changements: { chemin: string; octets?: Uint8Array }[]) {
    if (sur.commit !== String(this.commits)) throw new DepotAvance()
    for (const c of changements) {
      if (c.octets) this.fichiers.set(c.chemin, c.octets)
      else this.fichiers.delete(c.chemin)
    }
    this.commits++
  }
  texte(chemin: string) {
    const o = this.fichiers.get(chemin)
    return o && new TextDecoder().decode(o)
  }
}

/** A device: its files, and a sync that applies the result. */
class Appareil {
  fichiers = new Map<string, FichierLocal>()
  ecrire(chemin: string, texte: string) {
    const ancien = this.fichiers.get(chemin)
    this.fichiers.set(chemin, {
      chemin,
      texte,
      modifie: Date.now() + Math.random(),
      base: ancien?.base,
    })
  }
  supprimer(chemin: string) {
    const ancien = this.fichiers.get(chemin)
    this.fichiers.set(chemin, {
      chemin,
      supprime: true,
      modifie: Date.now() + Math.random(),
      base: ancien?.base,
    })
  }
  texte(chemin: string) {
    const f = this.fichiers.get(chemin)
    return f?.supprime ? undefined : f?.texte
  }
  async synchroniser(depot: ClientDepot) {
    const locaux = await avecEmpreintes([...this.fichiers.values()])
    const { misesAJour, bilan } = await synchroniser(locaux, depot, () => 'test')
    const { ecrire, oublier } = appliquer(locaux, misesAJour)
    for (const f of ecrire) this.fichiers.set(f.chemin, f)
    for (const c of oublier) this.fichiers.delete(c)
    return bilan
  }
}

describe('synchronisation entre deux appareils', () => {
  it('le Mac écrit, l’iPhone reçoit, modifie, le Mac reçoit la modification', async () => {
    const depot = new DepotMemoire()
    const mac = new Appareil()
    const iphone = new Appareil()
    mac.ecrire('fiches/a.md', 'v1')
    expect(await mac.synchroniser(depot)).toMatchObject({ envoyes: 1 })
    expect(await iphone.synchroniser(depot)).toMatchObject({ recus: 1 })
    expect(iphone.texte('fiches/a.md')).toBe('v1')

    iphone.ecrire('fiches/a.md', 'v2')
    await iphone.synchroniser(depot)
    expect(await mac.synchroniser(depot)).toMatchObject({ recus: 1, envoyes: 0 })
    expect(mac.texte('fiches/a.md')).toBe('v2')
    // Nothing more to do on either side.
    expect(await mac.synchroniser(depot)).toEqual({
      envoyes: 0,
      recus: 0,
      supprimes: 0,
      conflits: 0,
    })
    expect(depot.commits).toBe(2)
  })

  it('une suppression sur un appareil supprime partout', async () => {
    const depot = new DepotMemoire()
    const mac = new Appareil()
    const iphone = new Appareil()
    mac.ecrire('fiches/a.md', 'v1')
    await mac.synchroniser(depot)
    await iphone.synchroniser(depot)
    iphone.supprimer('fiches/a.md')
    await iphone.synchroniser(depot)
    expect(depot.fichiers.has('fiches/a.md')).toBe(false)
    expect(iphone.fichiers.has('fiches/a.md')).toBe(false)
    await mac.synchroniser(depot)
    expect(mac.fichiers.has('fiches/a.md')).toBe(false)
  })

  it('deux modifications de la même notion : les deux sont gardées, rien n’est écrasé', async () => {
    const depot = new DepotMemoire()
    const mac = new Appareil()
    const iphone = new Appareil()
    mac.ecrire('fiches/a.md', 'v1')
    await mac.synchroniser(depot)
    await iphone.synchroniser(depot)
    mac.ecrire('fiches/a.md', 'version du Mac')
    iphone.ecrire('fiches/a.md', 'version de l’iPhone')
    await mac.synchroniser(depot)
    expect(await iphone.synchroniser(depot)).toMatchObject({ conflits: 1 })
    const f = iphone.fichiers.get('fiches/a.md')!
    expect(f.texte).toBe('version de l’iPhone')
    expect(f.conflit?.texte).toBe('version du Mac')
    expect(depot.texte('fiches/a.md')).toBe('version du Mac')
  })

  it('un changement fait pendant la synchronisation n’est pas écrasé', async () => {
    const depot = new DepotMemoire()
    const mac = new Appareil()
    const iphone = new Appareil()
    mac.ecrire('fiches/a.md', 'v1')
    await mac.synchroniser(depot)
    const locaux = await avecEmpreintes([...iphone.fichiers.values()])
    const { misesAJour } = await synchroniser(locaux, depot, () => 'test')
    iphone.ecrire('fiches/a.md', 'écrit pendant la synchro')
    const { ecrire } = appliquer([...iphone.fichiers.values()], misesAJour)
    expect(ecrire).toEqual([])
  })

  it('s’arrête au lieu de vider l’appareil si le dépôt a été vidé', async () => {
    const depot = new DepotMemoire()
    const mac = new Appareil()
    for (const n of [1, 2, 3, 4, 5]) mac.ecrire(`fiches/n${n}.md`, `v${n}`)
    await mac.synchroniser(depot)
    depot.fichiers.clear()
    depot.commits++
    await expect(mac.synchroniser(depot)).rejects.toBeInstanceOf(ArretPrudent)
    expect(mac.fichiers.size).toBe(5)
  })

  it('refuse de publier sur un dépôt qui a avancé entre-temps', async () => {
    const depot = new DepotMemoire()
    const etat = await depot.lire()
    await depot.publier(etat, [{ chemin: 'fiches/x.md', octets: new Uint8Array([1]) }])
    await expect(depot.publier(etat, [])).rejects.toBeInstanceOf(DepotAvance)
  })
})
