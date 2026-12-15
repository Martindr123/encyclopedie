// Runs the sync with the private repository (synchro.ts, github.ts): its
// settings (repository and token, kept on this device), its state for the
// interface, and when it runs: at startup, a moment after each change, when
// the connection comes back, and when the app comes back to the front.

import type { Bibliotheque } from './bibliotheque.svelte'
import { ClientGitHub, ErreurDepot } from './github'
import { avecEmpreintes, DepotAvance, synchroniser, type Bilan } from './synchro'

const CLE_REGLAGES = 'encyclopedie-synchro'
const CLE_DERNIERE = 'encyclopedie-synchro-derniere'

export interface Reglages {
  /** "owner/name" */
  depot: string
  /** Fine-grained token, limited to this repository (Contents: read and write). */
  jeton: string
}

function lireReglages(): Reglages | null {
  try {
    const r = JSON.parse(localStorage.getItem(CLE_REGLAGES) ?? 'null')
    return r?.depot && r?.jeton ? r : null
  } catch {
    return null
  }
}

/** "iPhone", "Mac"…: named in the repository's history. */
function nomAppareil(): string {
  const ua = navigator.userAgent
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad'
  if (/Macintosh/.test(ua)) return 'Mac'
  return 'un ordinateur'
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

function decrire(b: Bilan): string {
  const parties = [
    b.envoyes && `${pluriel(b.envoyes, 'envoyée')}`,
    b.recus && `${pluriel(b.recus, 'reçue')}`,
    b.supprimes && `${pluriel(b.supprimes, 'supprimée')}`,
  ].filter(Boolean)
  return parties.length ? parties.join(', ') : 'rien de nouveau'
}

export class Synchronisation {
  reglages: Reglages | null = $state(lireReglages())
  etat: 'arret' | 'en-cours' | 'ok' | 'erreur' = $state('arret')
  /** The last problem, or what the last sync did. */
  message = $state('')
  derniere: number | undefined = $state(Number(localStorage.getItem(CLE_DERNIERE)) || undefined)

  #relancer = false
  #minuterie: ReturnType<typeof setTimeout> | undefined

  constructor(private bibliotheque: Bibliotheque) {
    bibliotheque.apresEcriture = () => this.bientot()
    void bibliotheque.charge.then(() => this.lancer())
    window.addEventListener('online', () => void this.lancer())
    document.addEventListener('visibilitychange', () => {
      const vieille = Date.now() - (this.derniere ?? 0) > 60_000
      if (document.visibilityState === 'visible' && vieille) void this.lancer()
    })
  }

  /** One line for the menu. */
  get resume(): string {
    const conflits = this.bibliotheque.conflits.length
    if (!this.reglages) return 'Gardées sur cet appareil ; synchronisation à régler'
    if (this.etat === 'en-cours') return 'Synchronisation…'
    if (conflits) return `${pluriel(conflits, 'conflit')} à régler`
    if (this.etat === 'erreur') return `Synchronisation en échec : ${this.message}`
    if (this.derniere) {
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- formatted once, never changed
      const heure = new Date(this.derniere).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      })
      return `Synchronisées à ${heure}`
    }
    return 'Synchronisation prête'
  }

  /** A moment after a change: several quick changes make one sync. */
  bientot() {
    clearTimeout(this.#minuterie)
    this.#minuterie = setTimeout(() => void this.lancer(), 2500)
  }

  async lancer(): Promise<void> {
    const reglages = this.reglages
    if (!reglages || this.bibliotheque.indisponible) return
    if (this.etat === 'en-cours') {
      this.#relancer = true
      return
    }
    if (!navigator.onLine) {
      this.etat = 'erreur'
      this.message = 'hors ligne, reprise au retour du réseau'
      return
    }
    this.etat = 'en-cours'
    const client = new ClientGitHub(reglages.depot, reglages.jeton)
    try {
      for (let essai = 0; ; essai++) {
        try {
          // A plain copy of the device's files (their contents do not change).
          const locaux = await avecEmpreintes(this.bibliotheque.locaux.map((f) => ({ ...f })))
          const { misesAJour, bilan } = await synchroniser(
            locaux,
            client,
            (b) => `Notions depuis ${nomAppareil()} : ${decrire(b)}`,
          )
          await this.bibliotheque.appliquerSynchro(misesAJour)
          this.message = decrire(bilan)
          break
        } catch (e) {
          // The other device synced at the same moment: start again from its version.
          if (e instanceof DepotAvance && essai < 2) continue
          throw e
        }
      }
      this.etat = 'ok'
      this.derniere = Date.now()
      localStorage.setItem(CLE_DERNIERE, String(this.derniere))
    } catch (e) {
      this.etat = 'erreur'
      this.message =
        e instanceof ErreurDepot ? e.message : `${(e as Error).message || 'erreur inconnue'}`
    }
    if (this.#relancer) {
      this.#relancer = false
      void this.lancer()
    }
  }

  /** Connects this device to a repository, then syncs. */
  async configurer(reglages: Reglages) {
    const ancien = localStorage.getItem(CLE_DERNIERE + '-depot')
    if (ancien && ancien !== reglages.depot) await this.bibliotheque.oublierSynchro()
    localStorage.setItem(CLE_DERNIERE + '-depot', reglages.depot)
    localStorage.setItem(CLE_REGLAGES, JSON.stringify(reglages))
    this.reglages = reglages
    this.message = ''
    await this.lancer()
  }

  /** Forgets the token on this device. The notions stay. */
  deconnecter() {
    localStorage.removeItem(CLE_REGLAGES)
    this.reglages = null
    this.etat = 'arret'
    this.message = ''
  }
}
