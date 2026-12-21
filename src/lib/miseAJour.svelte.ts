// Keeps the installed app up to date.
//
// A new version is downloaded in the background by the service worker, then
// waits: it only takes over once every window of the app is closed, which on
// iPhone almost never happens. So this module:
// - looks for a new version at launch, when the app comes back to the screen,
//   and every hour;
// - applies it at once if it is found right after launch (nothing to lose yet);
// - otherwise offers it in the ☰ menu ("Installer la nouvelle version"), with a
//   "Rafraîchir" button: it installs a new version if there is one (a fiche
//   just written by Claude, for example), otherwise it reloads the page.
//
// Usage: `const miseAJour = suivreMisesAJour()`, then `miseAJour.etat`,
// `miseAJour.rafraichir()` and `miseAJour.installer()`.

import { registerSW } from 'virtual:pwa-register'

export type EtatMiseAJour =
  | 'indisponible' // no service worker (development, old browser)
  | 'attente' // nothing checked by hand yet
  | 'recherche' // looking for a new version
  | 'a-jour' // this is the latest version
  | 'disponible' // a new version is ready, waiting for the user
  | 'installation' // the new version is taking over; the page reloads
  | 'hors-ligne' // no connection: cannot check

// A new version found this soon after launch is applied without asking.
const DELAI_AUTOMATIQUE_MS = 10_000
const INTERVALLE_MS = 60 * 60 * 1000

export function suivreMisesAJour() {
  const possible = 'serviceWorker' in navigator && import.meta.env.PROD
  let etat: EtatMiseAJour = $state(possible ? 'attente' : 'indisponible')
  if (!possible) return lecture(async () => location.reload())

  const lancement = Date.now()
  // A tap or a key means the user has started: no reload without asking.
  let utilise = false
  const marquer = () => (utilise = true)
  window.addEventListener('pointerdown', marquer, { once: true })
  window.addEventListener('keydown', marquer, { once: true })

  let enregistrement: ServiceWorkerRegistration | undefined

  const appliquer = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (!utilise && Date.now() - lancement < DELAI_AUTOMATIQUE_MS) installer()
      else if (etat !== 'installation') etat = 'disponible'
    },
    onRegisteredSW(_url, r) {
      enregistrement = r
      // The browser checks by itself only now and then: check on each return.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void verifier(true)
      })
      setInterval(() => void verifier(true), INTERVALLE_MS)
    },
  })

  /** Looks for a new version. `discret`: automatic check, nothing shown unless found. */
  async function verifier(discret = false) {
    if (!enregistrement || etat === 'installation' || etat === 'disponible') return
    if (!navigator.onLine) {
      if (!discret) etat = 'hors-ligne'
      return
    }
    if (!discret) etat = 'recherche'
    try {
      await enregistrement.update()
      // A version found is first downloaded ("installing"), then waits.
      const nouvelle = enregistrement.installing
      if (nouvelle) {
        await new Promise<void>((fini) => {
          const suivre = () => {
            if (nouvelle.state === 'installed' || nouvelle.state === 'redundant') fini()
            else nouvelle.addEventListener('statechange', suivre, { once: true })
          }
          suivre()
        })
      }
      if (enregistrement.waiting) {
        // `etat` may have changed during the wait (onNeedRefresh).
        if ((etat as EtatMiseAJour) !== 'installation') etat = 'disponible'
      } else if (!discret) {
        etat = 'a-jour'
      }
    } catch {
      if (!discret) etat = navigator.onLine ? 'attente' : 'hors-ligne'
    }
  }

  /** Installs a new version if there is one, otherwise reloads the page. */
  async function rafraichir() {
    if (etat === 'installation') return
    if (etat !== 'disponible') await verifier()
    if ((etat as EtatMiseAJour) === 'disponible') installer()
    // Offline, a reload would bring nothing new: the message says why.
    else if ((etat as EtatMiseAJour) !== 'hors-ligne') location.reload()
  }

  /** Switches to the new version: the page reloads with it. */
  function installer() {
    etat = 'installation'
    void appliquer(true)
  }

  return lecture(rafraichir, installer)

  function lecture(r: () => Promise<void>, i = () => {}) {
    return {
      get etat() {
        return etat
      },
      rafraichir: () => r(),
      installer: i,
    }
  }
}
