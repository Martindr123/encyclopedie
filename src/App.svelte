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
  import Menu from './interface/Menu.svelte'
  import PanneauFiche from './interface/PanneauFiche.svelte'
  import { suivreConnexion } from './lib/connexion.svelte'
  import { ecrireAdresse, lireAdresse } from './onglets/adresse'
  import type { IdOnglet } from './onglets/onglets'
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

  // The tab and the open fiche live in the address (#histoire/fiche/<id>), so
  // the browser's back button goes back to the previous fiche.
  const depart = lireAdresse(location.hash)
  let onglet: IdOnglet = $state(depart.onglet)
  const idDepuisAdresse = () => lireAdresse(location.hash).fiche ?? ''
  let idOuvert = $state(depart.fiche ?? '')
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
      onglet = lireAdresse(location.hash).onglet
      idOuvert = idDepuisAdresse()
      if (idOuvert) montrer(idOuvert, false)
    }
    window.addEventListener('hashchange', suivre)
    return () => window.removeEventListener('hashchange', suivre)
  })

  // A fiche in the address at startup (shared link, reload).
  if (depart.fiche) montrer(depart.fiche, false)

  /** Opens a fiche, from a marker on the map or from a link in a fiche. */
  function ouvrirFiche(id: string, depuisLaCarte = false) {
    if (!depot.parId.has(id)) return
    territoire = null
    if (!depuisLaCarte) montrer(id, true)
    location.hash = ecrireAdresse({ onglet, fiche: id })
  }

  function fermerFiche() {
    history.pushState(null, '', location.pathname + location.search + ecrireAdresse({ onglet }))
    idOuvert = ''
  }

  function choisirOnglet(id: IdOnglet) {
    if (id === onglet) return
    location.hash = ecrireAdresse({ onglet: id })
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

  <h1 class="visuellement-cache">Encyclopédie</h1>
  <Menu {onglet} enLigne={connexion.enLigne} onchoisir={choisirOnglet} />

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
