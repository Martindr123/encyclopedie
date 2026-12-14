<script lang="ts">
  import type { FeatureCollection } from 'geojson'
  import Carte from './carte/Carte.svelte'
  import { chargerGeoJSON } from './carte/geojson'
  import type { Cible, PointCapitale, RepereFiche } from './carte/reperes'
  import { depotContenu } from './fiches/depot'
  import { presence } from './fiches/temporalite'
  import { frontieresHistoire } from './frontieres/histoire'
  import { instantanePour, type Instantane } from './frontieres/instantanes'
  import type { Territoire } from './frontieres/source'
  import CurseurDate from './interface/CurseurDate.svelte'
  import Menu from './interface/Menu.svelte'
  import PanneauFiche from './interface/PanneauFiche.svelte'
  import PanneauNotion from './interface/PanneauNotion.svelte'
  import { creerGraphe, notionDeFiche, notionsDeReference } from './notions/notions'
  import PanneauTerritoire from './interface/PanneauTerritoire.svelte'
  import Quiz from './interface/Quiz.svelte'
  import { creerJeu } from './quiz/jeu.svelte'
  import type { DonneesMonde } from './monde/monde'
  import { suivreConnexion } from './lib/connexion.svelte'
  import { preparerHorsLigne } from './lib/horsLigne.svelte'
  import { ecrireAdresse, lireAdresse } from './onglets/adresse'
  import type { IdOnglet } from './onglets/onglets'
  import { DEBUT, FIN } from './temps/echelle'
  import {
    capitaleA,
    cleTerritoire,
    entitePour,
    type DonneesTerritoires,
  } from './territoires/territoires'

  const source = frontieresHistoire
  const connexion = suivreConnexion()

  // The tab and the open fiche live in the address (#histoire/fiche/<id>), so
  // the browser's back button goes back to the previous fiche.
  const depart = lireAdresse(location.hash)
  let onglet: IdOnglet = $state(depart.onglet)

  // The app opens on today's world.
  let annee = $state(FIN)
  let instantanes: Instantane[] = $state([])
  let territoire: Territoire | null = $state(null)
  let erreur = $state(false)

  const actuel = $derived(instantanePour(annee, instantanes))

  // Borders shown, loaded from the offline cache: the chosen snapshot in the
  // History tab, today's world in the Geography tab.
  const URL_MONDE = new URL(
    `${import.meta.env.BASE_URL}donnees/monde/pays.geojson`,
    document.baseURI,
  ).href
  const urlFrontieres = $derived(
    onglet === 'geographie'
      ? URL_MONDE
      : actuel && new URL(source.url(actuel), document.baseURI).href,
  )
  let frontieres: FeatureCollection | undefined = $state()
  $effect(() => {
    const url = urlFrontieres
    if (!url) return
    void chargerGeoJSON(url).then((donnees) => {
      // Ignore a file that arrives after the user has already moved on.
      if (urlFrontieres === url) frontieres = donnees
    })
  })

  /** Year the map shows: the chosen one, or today in the Geography tab. */
  const anneeAffichee = $derived(onglet === 'geographie' ? FIN : annee)

  // --- Territories: Wikipedia summaries and capitals --------------------------

  let territoires: DonneesTerritoires | undefined = $state()
  fetch(`${import.meta.env.BASE_URL}donnees/territoires/territoires.json`)
    .then((r) => r.json())
    .then((d: DonneesTerritoires) => (territoires = d))
    .catch(() => console.warn('Fiches des territoires indisponibles'))

  // Today's countries and capitals (Natural Earth).
  let monde: DonneesMonde | undefined = $state()
  fetch(`${import.meta.env.BASE_URL}donnees/monde/pays.json`)
    .then((r) => r.json())
    .then((d: DonneesMonde) => (monde = d))
    .catch(() => console.warn('Pays actuels indisponibles'))
  const paysParIso = $derived(new Map(monde?.pays.map((p) => [p.iso, p])))

  // Capitals quiz (Geography tab).
  const jeu = creerJeu(() => monde?.pays ?? [])
  const quizEnCours = $derived(onglet === 'geographie' && jeu.ecran !== 'choix')
  $effect(() => {
    if (quizEnCours) territoire = null
  })

  // One dot per state of the snapshot whose capital is known at this year.
  const capitales: PointCapitale[] = $derived.by(() => {
    if (!frontieres) return []
    const proprietes = frontieres.features.map((f) => f.properties as Territoire)
    // Today's world: the capitals of today's states.
    if (proprietes.some((p) => p.iso !== undefined)) {
      return proprietes.flatMap((p) => {
        const pays = p.iso ? paysParIso.get(p.iso) : undefined
        return pays && p.nom
          ? [{ nom: pays.capitale.nom, coords: pays.capitale.coords, territoire: p.nom }]
          : []
      })
    }
    if (!territoires) return []
    const cles = new Set(proprietes.map((p) => cleTerritoire(p)))
    return [...cles].flatMap((cle) => {
      const entite = territoires && entitePour(territoires, cle, anneeAffichee)
      const capitale = entite && capitaleA(entite, anneeAffichee)
      return cle && capitale
        ? [{ nom: capitale.nom, coords: capitale.coords, territoire: cle }]
        : []
    })
  })

  // A country of today is found by its Wikidata identifier, a territory of the
  // past by its name on the maps.
  const entiteChoisie = $derived.by(() => {
    if (!territoire || !territoires) return undefined
    if (territoire.wikidata) {
      const entite = territoires.entites[territoire.wikidata]
      return entite && { ...entite, id: territoire.wikidata }
    }
    return entitePour(territoires, cleTerritoire(territoire), anneeAffichee)
  })
  const paysChoisi = $derived.by(() =>
    territoire?.iso ? paysParIso.get(territoire.iso) : undefined,
  )
  const capitaleChoisie = $derived(
    paysChoisi ? paysChoisi.capitale : entiteChoisie && capitaleA(entiteChoisie, anneeAffichee),
  )

  // --- Fiches ---------------------------------------------------------------

  const depot = depotContenu()
  if (depot.erreurs.length) console.warn('Fiches à corriger :\n' + depot.erreurs.join('\n'))

  // Every fiche active at the chosen year, at each of its places.
  const reperes: RepereFiche[] = $derived(
    onglet === 'geographie'
      ? []
      : depot.fiches.flatMap((f) => {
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

  // The open fiche, from the address.
  const idDepuisAdresse = () => lireAdresse(location.hash).fiche ?? ''
  let idOuvert = $state(depart.fiche ?? '')
  const ficheOuverte = $derived(depot.parId.get(idOuvert))

  // Every notion the app knows: the reference layer (states, countries) and my
  // fiches, in one network of typed links.
  const fichesNotions = depot.fiches.map(notionDeFiche)
  const graphe = $derived(creerGraphe(notionsDeReference(territoires, monde), fichesNotions))
  /** An open notion that is not one of my fiches (a state from Wikidata…). */
  const notionOuverte = $derived(ficheOuverte ? undefined : graphe.parId.get(idOuvert))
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
      const nouvel = lireAdresse(location.hash).onglet
      if (nouvel !== onglet) {
        territoire = null
        if (onglet === 'geographie') jeu.quitter()
      }
      onglet = nouvel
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
    if (!depot.parId.has(id) && !graphe.parId.has(id)) return
    territoire = null
    if (!depuisLaCarte) montrer(id, true)
    location.hash = ecrireAdresse({ onglet, fiche: id })
  }

  function fermerFiche() {
    history.pushState(null, '', location.pathname + location.search + ecrireAdresse({ onglet }))
    idOuvert = ''
  }

  /** A territory tapped on the map (null: tapped elsewhere). It replaces an open fiche. */
  function choisirTerritoire(t: Territoire | null) {
    territoire = t
    if (t && idOuvert) fermerFiche()
  }

  function choisirOnglet(id: IdOnglet) {
    if (id === onglet) return
    location.hash = ecrireAdresse({ onglet: id })
  }

  source
    .chargerInstantanes()
    .then((liste) => (instantanes = liste))
    .catch(() => (erreur = true))

  // Stores every snapshot's borders for offline use, in the background.
  const horsLigne = preparerHorsLigne(() =>
    instantanes.map((i) => new URL(source.url(i), document.baseURI).href),
  )

  const credits = [
    `Frontières : <a href="${source.credit.lien}" target="_blank" rel="noreferrer">${source.credit.nom}</a> (${source.credit.licence})`,
    'Fond et pays actuels : <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> (domaine public)',
    'Territoires : <a href="https://www.wikidata.org/" target="_blank" rel="noreferrer">Wikidata</a> (CC0) et <a href="https://fr.wikipedia.org/" target="_blank" rel="noreferrer">Wikipédia</a> (CC BY-SA 4.0)',
    '<a href="https://maplibre.org/" target="_blank" rel="noreferrer">MapLibre</a>',
  ]
</script>

<div class="app" class:avec-panneau={!!ficheOuverte || !!notionOuverte || !!territoire}>
  <Carte
    {frontieres}
    {capitales}
    capitaleSelection={capitaleChoisie && {
      nom: capitaleChoisie.nom,
      coords: capitaleChoisie.coords,
      territoire: '',
    }}
    {credits}
    {reperes}
    ficheOuverte={ficheOuverte?.id}
    {cible}
    quiz={onglet === 'geographie' ? jeu.carte : undefined}
    onselection={choisirTerritoire}
    onfiche={(id) => ouvrirFiche(id, true)}
  />

  <h1 class="visuellement-cache">Encyclopédie</h1>
  <Menu {onglet} enLigne={connexion.enLigne} {horsLigne} onchoisir={choisirOnglet} />

  {#if erreur}
    <p class="erreur">Impossible de charger la liste des frontières.</p>
  {/if}

  {#if onglet === 'geographie'}
    {#if !territoire}<Quiz {jeu} pays={monde?.pays ?? []} />{/if}
  {:else}
    <CurseurDate bind:annee {instantanes} {actuel} {nombreDeFiches} />
  {/if}

  {#if ficheOuverte}
    <PanneauFiche
      fiche={ficheOuverte}
      {depot}
      {graphe}
      onouvrir={(id) => ouvrirFiche(id)}
      onfermer={fermerFiche}
    />
  {:else if notionOuverte}
    <PanneauNotion
      notion={notionOuverte}
      {graphe}
      onouvrir={(id) => ouvrirFiche(id)}
      onfermer={fermerFiche}
    />
  {:else if territoire}
    <PanneauTerritoire
      {territoire}
      entite={entiteChoisie}
      capitale={capitaleChoisie}
      annee={anneeAffichee}
      sources={territoires?.sources}
      onfermer={() => (territoire = null)}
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
