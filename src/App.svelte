<script lang="ts">
  import Carte from './carte/Carte.svelte'
  import type { Cible, RepereFiche } from './carte/reperes'
  import { depotContenu } from './fiches/depot'
  import { presence } from './fiches/temporalite'
  import { historicalBasemaps } from './frontieres/historicalBasemaps'
  import { instantanePour, type Instantane } from './frontieres/instantanes'
  import type { Territoire } from './frontieres/source'
  import CurseurDate from './interface/CurseurDate.svelte'
  import FicheTerritoire from './interface/FicheTerritoire.svelte'
  import PanneauFiche from './interface/PanneauFiche.svelte'
  import { suivreConnexion } from './lib/connexion.svelte'
  import { DEBUT, FIN } from './temps/echelle'

  const source = historicalBasemaps
  const connexion = suivreConnexion()

  let annee = $state(1500)
  let instantanes: Instantane[] = $state([])
  let territoire: Territoire | null = $state(null)
  let erreur = $state(false)

  const actuel = $derived(instantanePour(annee, instantanes))

  // --- Fiches ---------------------------------------------------------------

  const depot = depotContenu()
  if (depot.erreurs.length) console.warn('Fiches à corriger :\n' + depot.erreurs.join('\n'))

  // Every fiche active at the chosen year, at each of its places.
  const reperes: RepereFiche[] = $derived(
    depot.fiches.flatMap((f) => {
      const p = presence(f, annee)
      if (p === undefined) return []
      return f.lieux.flatMap((lieu, i) =>
        lieu.coords
          ? [
              {
                cle: `${f.id}#${i}`,
                id: f.id,
                titre: f.titre,
                type: f.type,
                importance: f.importance,
                coords: lieu.coords,
                presence: p,
              },
            ]
          : [],
      )
    }),
  )
  const nombreDeFiches = $derived(new Set(reperes.map((r) => r.id)).size)

  // The open fiche lives in the address (#fiche/<id>), so the browser's back
  // button goes back to the previous fiche.
  const idDepuisAdresse = () => decodeURIComponent(location.hash.match(/^#fiche\/(.+)$/)?.[1] ?? '')
  let idOuvert = $state(idDepuisAdresse())
  const ficheOuverte = $derived(depot.parId.get(idOuvert))
  let cible: Cible | undefined = $state()

  /**
   * Brings a fiche into view: if it is not visible at the current year, the date
   * jumps to it and the map moves to its place. `toujoursDeplacer` moves the map
   * even when it is already visible (opening from a link in the text).
   */
  function montrer(id: string, toujoursDeplacer: boolean) {
    const fiche = depot.parId.get(id)
    if (!fiche) return
    const invisible = fiche.debut !== undefined && presence(fiche, annee) === undefined
    if (invisible) annee = Math.min(FIN, Math.max(DEBUT, fiche.debut === 0 ? 1 : fiche.debut!))
    const lieu = fiche.lieux.find((l) => l.coords)
    if (lieu?.coords && (invisible || toujoursDeplacer)) {
      cible = { coords: lieu.coords, demande: Date.now() }
    }
  }

  // Address changes (back button, shared link) open the matching fiche.
  $effect(() => {
    const suivre = () => {
      idOuvert = idDepuisAdresse()
      if (idOuvert) montrer(idOuvert, false)
    }
    window.addEventListener('hashchange', suivre)
    return () => window.removeEventListener('hashchange', suivre)
  })

  // A fiche in the address at startup (shared link, reload).
  const idInitial = idDepuisAdresse()
  if (idInitial) montrer(idInitial, false)

  /** Opens a fiche, from a marker on the map or from a link in a fiche. */
  function ouvrirFiche(id: string, depuisLaCarte = false) {
    if (!depot.parId.has(id)) return
    territoire = null
    if (!depuisLaCarte) montrer(id, true)
    location.hash = `fiche/${encodeURIComponent(id)}`
  }

  function fermerFiche() {
    history.pushState(null, '', location.pathname + location.search)
    idOuvert = ''
  }

  source
    .chargerInstantanes()
    .then((liste) => (instantanes = liste))
    .catch(() => (erreur = true))

  const credits = [
    `Frontières : <a href="${source.credit.lien}" target="_blank" rel="noreferrer">${source.credit.nom}</a> (${source.credit.licence})`,
    'Fond : <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> (domaine public)',
    '<a href="https://maplibre.org/" target="_blank" rel="noreferrer">MapLibre</a>',
  ]
</script>

<div class="app" class:avec-panneau={!!ficheOuverte}>
  <Carte
    urlFrontieres={actuel && source.url(actuel)}
    {credits}
    {reperes}
    ficheOuverte={ficheOuverte?.id}
    {cible}
    onselection={(t) => (territoire = t)}
    onfiche={(id) => ouvrirFiche(id, true)}
  />

  <header class="titre">
    <h1>Encyclopédie</h1>
    {#if !connexion.enLigne}
      <span class="hors-ligne" title="L’app fonctionne avec les données enregistrées">
        Hors ligne
      </span>
    {/if}
  </header>

  {#if territoire}
    <FicheTerritoire {territoire} onfermer={() => (territoire = null)} />
  {/if}

  {#if erreur}
    <p class="erreur">Impossible de charger la liste des frontières.</p>
  {/if}

  <CurseurDate bind:annee {instantanes} {actuel} {nombreDeFiches} />

  {#if ficheOuverte}
    <PanneauFiche
      fiche={ficheOuverte}
      {depot}
      onouvrir={(id) => ouvrirFiche(id)}
      onfermer={fermerFiche}
    />
  {/if}
</div>

<style>
  .app {
    --largeur-panneau: 25rem;
    position: absolute;
    inset: 0;
  }

  /* Wide screens: the open fiche takes the right side; the rest moves aside. */
  @media (min-width: 900px) {
    .avec-panneau :global(.curseur) {
      left: calc((100% - var(--largeur-panneau) - 1rem) / 2);
      width: min(44rem, calc(100% - var(--largeur-panneau) - 3rem));
    }
    .avec-panneau :global(.maplibregl-ctrl-top-right),
    .avec-panneau :global(.maplibregl-ctrl-bottom-right) {
      right: calc(var(--largeur-panneau) + 1rem);
    }
  }

  .titre {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    left: 1rem;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.45rem 0.95rem;
    background: var(--surface);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 999px;
    box-shadow: var(--ombre);
    pointer-events: none;
  }

  h1 {
    margin: 0;
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 1.15rem;
    letter-spacing: 0.02em;
  }

  .hors-ligne {
    font-size: 0.72rem;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
    background: var(--accent-doux);
    color: var(--accent);
  }

  .erreur {
    position: absolute;
    top: 5rem;
    left: 1rem;
    padding: 0.6rem 0.9rem;
    border-radius: 10px;
    background: var(--surface);
    color: var(--accent);
  }
</style>
