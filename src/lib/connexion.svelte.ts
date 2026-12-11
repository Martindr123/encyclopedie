// Tracks whether the browser currently has a network connection.
// Usage in a component: `const connexion = suivreConnexion()` then `connexion.enLigne`.
export function suivreConnexion() {
  let enLigne = $state(navigator.onLine)

  $effect(() => {
    const mettreAJour = () => (enLigne = navigator.onLine)
    window.addEventListener('online', mettreAJour)
    window.addEventListener('offline', mettreAJour)
    return () => {
      window.removeEventListener('online', mettreAJour)
      window.removeEventListener('offline', mettreAJour)
    }
  })

  return {
    get enLigne() {
      return enLigne
    },
  }
}
