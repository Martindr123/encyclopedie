// Prepares the app for offline use, in two steps:
// 1. the service worker stores the app's shell (code, base map, territories);
// 2. this module then stores the borders of history, one file at a time.
// A file already stored is never downloaded again, so if iOS pauses the app
// in the middle, the next launch picks up where it stopped.
//
// Usage in a component: `const horsLigne = preparerHorsLigne(() => urls)`,
// then `horsLigne.etat`, `horsLigne.prets` and `horsLigne.total`.

export type EtatHorsLigne =
  | 'indisponible' // no service worker (development, old browser)
  | 'coquille' // the app's shell is still being stored
  | 'frontieres' // the borders are being stored
  | 'pause' // stopped for now (no connection), resumes by itself
  | 'pret' // everything is available offline

const NOM_CACHE = __CACHE_FRONTIERES__

export function preparerHorsLigne(lireUrls: () => string[]) {
  const possible = 'serviceWorker' in navigator && 'caches' in window && import.meta.env.PROD
  let etat: EtatHorsLigne = $state(possible ? 'coquille' : 'indisponible')
  let prets = $state(0)
  let total = $state(0)

  let coquillePrete = false
  let enCours = false

  async function telecharger(urls: string[]) {
    if (enCours || !coquillePrete || urls.length === 0) return
    enCours = true
    try {
      const cache = await caches.open(NOM_CACHE)
      total = urls.length
      prets = 0
      const manquantes: string[] = []
      for (const url of urls) {
        if (await cache.match(url)) prets++
        else manquantes.push(url)
      }
      for (const url of manquantes) {
        if (!navigator.onLine) break
        etat = 'frontieres'
        try {
          await cache.add(url)
          prets++
        } catch {
          // Cut connection or paused app: the next attempt resumes here.
          break
        }
      }
      etat = prets === total ? 'pret' : 'pause'
    } finally {
      enCours = false
    }
  }

  $effect(() => {
    if (!possible) return
    const urls = lireUrls()
    void telecharger(urls)
  })

  $effect(() => {
    if (!possible) return
    let actif = true
    const reprendre = () => {
      if (document.visibilityState === 'visible') void telecharger(lireUrls())
    }

    void navigator.serviceWorker.ready.then(async () => {
      if (!actif) return
      coquillePrete = true
      // Ask the browser to keep this data even when space runs low.
      void navigator.storage?.persist?.()
      // Borders from an older version of the app are no longer needed.
      for (const nom of await caches.keys()) {
        if (nom.startsWith('frontieres-') && nom !== NOM_CACHE) await caches.delete(nom)
      }
      reprendre()
    })

    window.addEventListener('online', reprendre)
    document.addEventListener('visibilitychange', reprendre)
    return () => {
      actif = false
      window.removeEventListener('online', reprendre)
      document.removeEventListener('visibilitychange', reprendre)
    }
  })

  return {
    get etat() {
      return etat
    },
    get prets() {
      return prets
    },
    get total() {
      return total
    },
  }
}
