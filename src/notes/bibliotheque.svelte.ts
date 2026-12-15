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
import { empreinte, octetsDe } from './empreinte'
import { cheminFiche, fusionner, idDuChemin, mediasOrphelins, type Origine } from './fusion'
import { demanderPersistance, ecrire, toutLire, type FichierLocal } from './stockage'
import { appliquer, type MiseAJour } from './synchro'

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

  /** Notions waiting for my choice: changed here and on another device. */
  conflits = $derived(this.locaux.filter((f) => f.conflit))
  /** Called after each change written here (the sync uses it). */
  apresEcriture: (() => void) | undefined
  /** Resolved once this device's notions are read. */
  charge: Promise<void>

  #urls = new Map<string, { modifie: number; url: string }>()

  constructor() {
    this.charge = toutLire()
      .then((f) => void (this.locaux = f))
      .catch(() => void (this.indisponible = true))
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

  /**
   * Writes files on this device, then forgets the images no fiche shows any
   * more. Each file keeps its sync base, and gets its new fingerprint.
   */
  async #ecrire(nouveaux: FichierLocal[]) {
    const avant = new Map(this.locaux.map((f) => [f.chemin, f]))
    const suivi = async (f: FichierLocal): Promise<FichierLocal> => {
      const ancien = avant.get(f.chemin)
      return {
        ...f,
        ...(!f.supprime && { sha: await empreinte(await octetsDe(f)) }),
        ...(ancien?.base && { base: ancien.base }),
        ...(ancien?.conflit && { conflit: ancien.conflit }),
      }
    }
    const fichiers = await Promise.all(nouveaux.map(suivi))
    const chemins = new Set(fichiers.map((f) => f.chemin))
    let locaux = [...this.locaux.filter((f) => !chemins.has(f.chemin)), ...fichiers]
    const orphelins = mediasOrphelins(fusionner(index, locaux).fiches, locaux)
    const supprimes = await Promise.all(
      orphelins.map((chemin) => suivi({ chemin, supprime: true, modifie: Date.now() })),
    )
    await ecrire([...fichiers, ...supprimes])
    const enlever = new Set(orphelins)
    locaux = locaux.filter((f) => !enlever.has(f.chemin)).concat(supprimes)
    this.locaux = locaux
    void demanderPersistance()
    this.apresEcriture?.()
  }

  /** Applies a sync's result (synchro.ts), without touching what changed meanwhile. */
  async appliquerSynchro(misesAJour: MiseAJour[]) {
    const { ecrire: fichiers, oublier } = appliquer(this.locaux, misesAJour)
    if (!fichiers.length && !oublier.length) return
    await ecrire(fichiers, oublier)
    const chemins = new Set([...fichiers.map((f) => f.chemin), ...oublier])
    this.locaux = [...this.locaux.filter((f) => !chemins.has(f.chemin)), ...fichiers]
  }

  /** A conflict: keep this device's version, or the other one. */
  async resoudre(chemin: string, garder: 'appareil' | 'depot') {
    const f = this.locaux.find((x) => x.chemin === chemin)
    if (!f?.conflit) return
    const { conflit, ...reste } = f
    const resolu: FichierLocal =
      garder === 'appareil'
        ? { ...reste, base: conflit.sha }
        : {
            chemin,
            texte: conflit.texte,
            donnees: conflit.donnees,
            sha: conflit.sha,
            base: conflit.sha,
            modifie: Date.now(),
          }
    await ecrire([resolu])
    this.locaux = [...this.locaux.filter((x) => x.chemin !== chemin), resolu]
    this.apresEcriture?.()
  }

  /**
   * Forgets what was synced with a repository (another repository is chosen):
   * every notion of the device will be sent as new, nothing deleted.
   */
  async oublierSynchro() {
    const gardes = this.locaux
      .filter((f) => !f.supprime)
      .map((f) => ({ ...f, base: undefined, conflit: undefined }))
    const traces = this.locaux.filter((f) => f.supprime).map((f) => f.chemin)
    await ecrire(gardes, traces)
    this.locaux = gardes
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
