// My notions, as the app sees them: the public fiches of contenu/ (built into
// the app) merged with the notions written on this device (IndexedDB). It
// replaces the read-only depot: same interface for the views, plus saving,
// deleting, and a .zip export and import as a safety net.
//
// Everything is reactive: saving a notion updates the map, the search, the
// timelines and the links at once.

/* eslint-disable svelte/prefer-svelte-reactivity -- these maps and sets are rebuilt on each change, never changed in place; #urls is a plain cache */
import { erreurs as erreursContenu, index } from 'virtual:fiches'
import type { DepotFiches } from '../fiches/depot'
import { calculerRetroliens } from '../fiches/liens'
import type { FicheIndex } from '../fiches/modele'
import { cheminFiche, fusionner, idDuChemin, mediasOrphelins, type Origine } from './fusion'
import { demanderPersistance, ecrire, toutLire, type FichierLocal } from './stockage'

const ENTETE = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/
const chargeurs = import.meta.glob<string>('/contenu/*.md', { query: '?raw', import: 'default' })
const baseContenu = `${import.meta.env.BASE_URL}contenu/`

/** A new image, written with its fiche. */
export interface NouveauMedia {
  chemin: string
  donnees: Blob
}

export class Bibliotheque implements DepotFiches {
  /** This device's files (tombstones included). */
  locaux: FichierLocal[] = $state([])
  /** False until this device's notions are read. */
  pret = $state(false)
  /** Set when this device's storage cannot be read (private browsing…). */
  indisponible = $state(false)

  #fusion = $derived(fusionner(index, this.locaux))
  fiches = $derived(this.#fusion.fiches)
  parId = $derived(new Map(this.#fusion.fiches.map((f) => [f.id, f])))
  retroliens = $derived(calculerRetroliens(this.#fusion.fiches))
  erreurs = $derived([...erreursContenu, ...this.#fusion.erreurs])
  /** Ids of the app's notions I have hidden. */
  masques = $derived(new Set(this.#fusion.fiches.filter((f) => f.masque).map((f) => f.id)))

  #urls = new Map<string, { modifie: number; url: string }>()

  constructor() {
    toutLire()
      .then((f) => (this.locaux = f))
      .catch(() => (this.indisponible = true))
      .finally(() => (this.pret = true))
  }

  origine(id: string): Origine | undefined {
    return this.#fusion.origines.get(id)
  }

  /** Notions written on this device, most recent first. */
  get notionsDeLAppareil(): { fiche: FicheIndex; modifie: number }[] {
    return this.locaux
      .filter((f) => !f.supprime && idDuChemin(f.chemin))
      .map((f) => ({ fiche: this.parId.get(idDuChemin(f.chemin)!), modifie: f.modifie }))
      .filter((n): n is { fiche: FicheIndex; modifie: number } => !!n.fiche)
      .sort((a, b) => b.modifie - a.modifie)
  }

  urlMedia(fichier: string): string {
    const local = this.locaux.find((f) => f.chemin === fichier && !f.supprime && f.donnees)
    if (!local) return `${baseContenu}${fichier}`
    const deja = this.#urls.get(fichier)
    if (deja?.modifie === local.modifie) return deja.url
    if (deja) URL.revokeObjectURL(deja.url)
    const url = URL.createObjectURL(local.donnees!)
    this.#urls.set(fichier, { modifie: local.modifie, url })
    return url
  }

  /** The whole Markdown file of a fiche (header and text). */
  async chargerTexte(id: string): Promise<string> {
    const local = this.locaux.find((f) => f.chemin === cheminFiche(id) && !f.supprime)
    if (local) return local.texte ?? ''
    const charger = chargeurs[`/contenu/${id}.md`]
    return charger ? await charger() : ''
  }

  async chargerCorps(id: string): Promise<string> {
    return (await this.chargerTexte(id)).replace(ENTETE, '').trim()
  }

  /** Writes files on this device, then forgets the images no fiche shows any more. */
  async #ecrire(fichiers: FichierLocal[]) {
    const chemins = new Set(fichiers.map((f) => f.chemin))
    let locaux = [...this.locaux.filter((f) => !chemins.has(f.chemin)), ...fichiers]
    const orphelins = mediasOrphelins(fusionner(index, locaux).fiches, locaux)
    const supprimes = orphelins.map((chemin) => ({ chemin, supprime: true, modifie: Date.now() }))
    await ecrire([...fichiers, ...supprimes])
    const enlever = new Set(orphelins)
    locaux = locaux.filter((f) => !enlever.has(f.chemin)).concat(supprimes)
    this.locaux = locaux
    void demanderPersistance()
  }

  /** Saves a notion (and its new images) on this device. */
  async enregistrer(id: string, texte: string, medias: NouveauMedia[] = []) {
    const modifie = Date.now()
    await this.#ecrire([
      ...medias.map((m) => ({ chemin: m.chemin, donnees: m.donnees, modifie })),
      { chemin: cheminFiche(id), texte, modifie },
    ])
  }

  /** Deletes a notion: mine, or a public one (hidden on this device). */
  async supprimer(id: string) {
    await this.#ecrire([{ chemin: cheminFiche(id), supprime: true, modifie: Date.now() }])
  }

  /** A .zip of this device's notions, laid out like the private repository. */
  async exporter(): Promise<Blob> {
    const { zipSync, strToU8 } = await import('fflate')
    const fichiers: Record<string, Uint8Array> = {}
    for (const f of this.locaux) {
      if (f.supprime) continue
      if (f.texte !== undefined) fichiers[f.chemin] = strToU8(f.texte)
      else if (f.donnees) fichiers[f.chemin] = new Uint8Array(await f.donnees.arrayBuffer())
    }
    return new Blob([zipSync(fichiers, { level: 6 })], { type: 'application/zip' })
  }

  /**
   * Reads a .zip (an export, or the private repository downloaded from GitHub)
   * or Markdown files (from Obsidian). Returns how many notions were read.
   */
  async importer(fichiers: File[]): Promise<number> {
    const { unzipSync, strFromU8 } = await import('fflate')
    const ecrits: FichierLocal[] = []
    const modifie = Date.now()
    for (const fichier of fichiers) {
      if (/\.md$/i.test(fichier.name)) {
        ecrits.push({ chemin: `fiches/${fichier.name}`, texte: await fichier.text(), modifie })
        continue
      }
      const contenu = unzipSync(new Uint8Array(await fichier.arrayBuffer()))
      for (const [chemin, octets] of Object.entries(contenu)) {
        // A GitHub download puts everything in one folder: encyclopedie-notes-main/fiches/…
        const m = /(?:^|\/)((fiches)\/[^/]+\.md|(medias)\/[^/]+)$/.exec(chemin)
        if (!m || octets.length === 0) continue
        if (m[2]) ecrits.push({ chemin: m[1], texte: strFromU8(octets), modifie })
        else ecrits.push({ chemin: m[1], donnees: new Blob([octets]), modifie })
      }
    }
    if (ecrits.length) await this.#ecrire(ecrits)
    return ecrits.filter((f) => f.texte !== undefined).length
  }
}
