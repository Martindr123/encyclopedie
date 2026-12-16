<script lang="ts">
  // The world map. It only shows what it is given (the borders to display and
  // the fiche markers) and reports what the user taps on.
  import * as maplibregl from 'maplibre-gl'
  import 'maplibre-gl/dist/maplibre-gl.css'
  // MapLibre draws in a background worker; Vite must be told where its file is.
  import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
  import type { Feature, FeatureCollection, Polygon } from 'geojson'
  import { untrack } from 'svelte'
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import { ZOOM_MINIMUM } from '../fiches/temporalite'
  import type { Territoire } from '../frontieres/source'
  import { cleTerritoire } from '../territoires/territoires'
  import type { Cible, PointCapitale, PointVille, QuizCarte, RepereFiche } from './reperes'
  import { cadrer } from './cadrage'
  import { pres } from './geometrie'
  import { VIDE, chargerGeoJSON } from './geojson'
  import './reperes.css'
  import { COULEURS_QUIZ, couleurEspace, couleurFleuve, creerStyle, type Theme } from './style'

  interface Props {
    /** Borders to show (one snapshot). */
    frontieres: FeatureCollection | undefined
    /** Capitals at the chosen year: dots without names. */
    capitales: PointCapitale[]
    /** Capital of the selected territory, shown with its name. */
    capitaleSelection: PointCapitale | undefined
    /** Main cities of the open country, shown with their names. */
    villes?: PointVille[]
    /** Rivers to draw (Geography tab): donnees/monde/fleuves.geojson, or part of it. */
    fleuves?: FeatureCollection
    /** Names written on the map (Geography tab): countries, capitals, rivers. */
    noms?: {
      pays?: { nom: string; coords: [number, number] }[]
      capitales?: boolean
      fleuves?: boolean
    }
    /** Hides the capitals' dots (e.g. while looking at rivers). */
    sansCapitales?: boolean
    /** Credits shown at the bottom right (HTML). */
    credits: string[]
    /** Fiches active at the chosen date; the map keeps those its zoom allows. */
    reperes: RepereFiche[]
    /** Id of the fiche open in the reading panel, highlighted on the map. */
    ficheOuverte: string | undefined
    /** Place to move to (e.g. a fiche opened from a link). */
    cible: Cible | undefined
    /** Capitals quiz in progress: its dots replace the capitals. */
    quiz?: QuizCarte
    /**
     * A territory tapped on the map (null: tapped elsewhere), with the place
     * tapped. Without a place: the selection was cleared by new borders.
     */
    onselection: (territoire: Territoire | null, position?: [number, number]) => void
    onfiche: (id: string) => void
    /** While a place is being chosen (editor): a tap gives its point, nothing else. */
    onpointage?: (position: [number, number]) => void
  }

  let {
    frontieres,
    capitales,
    capitaleSelection,
    villes = [],
    fleuves,
    noms = {},
    sansCapitales = false,
    credits,
    reperes,
    ficheOuverte,
    cible,
    quiz,
    onselection,
    onfiche,
    onpointage,
  }: Props = $props()

  maplibregl.setWorkerUrl(urlWorker)

  let conteneur: HTMLDivElement
  let carte: maplibregl.Map | undefined = $state()
  let pret = $state(false)
  let zoom = $state(0)

  const absolue = (chemin: string) => new URL(chemin, document.baseURI).href
  // Land and lakes, fetched once the map exists; kept for theme switches.
  const fond = { terres: VIDE, lacs: VIDE }
  const urlFond = (nom: string) => absolue(`${import.meta.env.BASE_URL}donnees/fond/${nom}.geojson`)

  const sombre = window.matchMedia('(prefers-color-scheme: dark)')
  let theme: Theme = $state(sombre.matches ? 'sombre' : 'clair')

  let survole: number | string | undefined
  // A territory is often made of several shapes (provinces, islands): all of them
  // are highlighted together. Ids are the shapes' positions in the file.
  let selectionnes: number[] = []

  function marquer(id: number | string | undefined, etat: 'survol' | 'selection', valeur: boolean) {
    if (id === undefined || !carte) return
    carte.setFeatureState({ source: 'frontieres', id }, { [etat]: valeur })
  }

  function territoireDe(f: maplibregl.MapGeoJSONFeature): Territoire {
    return f.properties as Territoire
  }

  // Created once: untrack() keeps later theme or credit changes from rebuilding it.
  $effect(() => untrack(creerCarte))

  function creerCarte() {
    const m = new maplibregl.Map({
      container: conteneur,
      style: creerStyle(theme, fond),
      center: [25, 30],
      zoom: window.innerWidth < 700 ? 1.5 : 2.5,
      minZoom: 0.8,
      maxZoom: 8,
      attributionControl: false,
      renderWorldCopies: false,
      // The map's own buttons, read aloud by screen readers, in French.
      locale: {
        'AttributionControl.ToggleAttribution': 'Afficher ou masquer les crédits',
        'AttributionControl.MapFeedback': 'Signaler une erreur de carte',
        'NavigationControl.ZoomIn': 'Zoomer',
        'NavigationControl.ZoomOut': 'Dézoomer',
        'NavigationControl.ResetBearing': 'Remettre le nord en haut',
        'Map.Title': 'Carte',
        'Popup.Close': 'Fermer',
      },
    })
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    m.addControl(
      new maplibregl.AttributionControl({ compact: true, customAttribution: credits }),
      'bottom-right',
    )

    m.on('load', () => {
      pret = true
      for (const nom of ['terres', 'lacs'] as const) {
        void chargerGeoJSON(urlFond(nom)).then((donnees) => {
          fond[nom] = donnees
          m.getSource<maplibregl.GeoJSONSource>(nom)?.setData(donnees)
        })
      }
      // On a phone, credits fold behind the (i) button so they don't cover the time slider.
      if (window.innerWidth < 700) {
        conteneur
          .querySelector('.maplibregl-ctrl-attrib')
          ?.classList.remove('maplibregl-compact-show')
      }
    })

    m.on('mousemove', 'territoires', (e) => {
      const id = e.features?.[0]?.id
      if (id === survole) return
      marquer(survole, 'survol', false)
      survole = id
      marquer(survole, 'survol', true)
      m.getCanvas().style.cursor = 'pointer'
    })
    m.on('mouseleave', 'territoires', () => {
      marquer(survole, 'survol', false)
      survole = undefined
      m.getCanvas().style.cursor = ''
    })

    m.on('zoom', () => (zoom = m.getZoom()))
    m.on('moveend', disposer)
    m.on('movestart', () => menu?.remove())

    m.on('click', (e) => {
      // A tap on a fiche marker is handled by the marker itself.
      if ((e.originalEvent.target as Element).closest('.repere-fiche, .maplibregl-popup')) return
      menu?.remove()
      if (onpointage) return onpointage([e.lngLat.lng, e.lngLat.lat])
      if (quiz) return toucherQuiz(e.point)
      const f = m.queryRenderedFeatures(e.point, { layers: ['territoires'] })[0]
      selectionner(f ? territoireDe(f) : null, [e.lngLat.lng, e.lngLat.lat])
    })

    const changerTheme = (e: MediaQueryListEvent) => (theme = e.matches ? 'sombre' : 'clair')
    sombre.addEventListener('change', changerTheme)

    zoom = m.getZoom()
    carte = m
    return () => {
      sombre.removeEventListener('change', changerTheme)
      m.remove()
    }
  }

  // A cross-shaped pointer while a place is being chosen.
  $effect(() => {
    if (carte) carte.getCanvas().style.cursor = onpointage ? 'crosshair' : ''
  })

  /** Highlights a territory (all its shapes), frames it and reports it. */
  function selectionner(territoire: Territoire | null, position?: [number, number]) {
    for (const id of selectionnes) marquer(id, 'selection', false)
    selectionnes = []
    onselection(territoire, position)
    const cle = territoire && cleTerritoire(territoire)
    if (!cle || !frontieres || !carte) return

    // Every piece of land of the territory (France: mainland, Corsica, Guiana…).
    const morceaux: Feature<Polygon>[] = []
    frontieres.features.forEach((f, i) => {
      if (cleTerritoire(f.properties as Territoire) !== cle) return
      selectionnes.push(i)
      const polygones =
        f.geometry.type === 'Polygon'
          ? [f.geometry.coordinates]
          : f.geometry.type === 'MultiPolygon'
            ? f.geometry.coordinates
            : []
      for (const coordinates of polygones) {
        morceaux.push({
          type: 'Feature',
          properties: {},
          geometry: { type: 'Polygon', coordinates },
        })
      }
    })
    for (const id of selectionnes) marquer(id, 'selection', true)

    // Frame the piece with the capital, otherwise the piece tapped: framing
    // every piece of France would show the whole globe, down to Antarctica.
    const capitale = capitales.find((c) => c.territoire === cle || c.territoire === territoire.nom)
    const principal =
      (capitale && pres(capitale.coords, morceaux)) || (position && pres(position, morceaux))
    const cadre = new maplibregl.LngLatBounds()
    for (const m of principal ? [principal] : morceaux) {
      for (const point of m.geometry.coordinates[0]) cadre.extend(point as [number, number])
    }
    if (cadre.isEmpty()) return

    // Leave room for the reading panel (right side, or bottom sheet on a phone)
    // and for the time slider.
    const telephone = window.innerWidth < 900
    cadrer(
      carte,
      cadre,
      telephone
        ? { top: 70, bottom: window.innerHeight * 0.68, left: 30, right: 30 }
        : { top: 80, bottom: 190, left: 60, right: 460 },
      { maxZoom: 6, duration: 1400 },
    )
  }

  // Light/dark switch: only colours change, the borders shown stay.
  $effect(() => {
    const t = theme
    if (!carte || !pret) return
    carte.setStyle(creerStyle(t, fond), {
      transformStyle: (_, suivant) => {
        // Keep the data already loaded (borders, capitals).
        for (const nom of ['frontieres', 'capitales', 'quiz', 'fleuves']) {
          const actuelle = carte?.getStyle().sources[nom]
          if (actuelle) suivant.sources[nom] = actuelle
        }
        return suivant
      },
    })
  })

  // New snapshot: replace the borders and forget the selection (ids change).
  $effect(() => {
    const donnees = frontieres
    if (!carte || !pret || !donnees) return
    survole = undefined
    untrack(() => selectionner(null))
    carte.getSource<maplibregl.GeoJSONSource>('frontieres')?.setData(donnees)
  })

  // Capitals of the chosen year.
  $effect(() => {
    const liste = capitales
    if (!carte || !pret) return
    carte.getSource<maplibregl.GeoJSONSource>('capitales')?.setData({
      type: 'FeatureCollection',
      features: liste.map((c) => ({
        type: 'Feature',
        properties: { nom: c.nom },
        geometry: { type: 'Point', coordinates: c.coords },
      })),
    })
  })

  // The selected territory's capital, larger and named.
  $effect(() => {
    const c = capitaleSelection
    if (!carte || !pret || !c) return
    const element = document.createElement('div')
    element.className = 'repere-capitale'
    element.innerHTML = '<span class="point"></span><span class="etiquette"></span>'
    element.lastElementChild!.textContent = c.nom
    const marqueur = new maplibregl.Marker({ element, anchor: 'center' })
      .setLngLat(c.coords)
      .addTo(carte)
    return () => marqueur.remove()
  })

  // --- Capitals quiz -------------------------------------------------------

  // Dots are small: a tap counts for the nearest dot within this distance.
  const TOLERANCE = 26 // pixels

  function toucherQuiz(point: maplibregl.Point) {
    if (!carte || !quiz) return
    // A dot first: a capital, or a country too small to tap.
    let plusProche: { iso: string; distance: number } | undefined
    for (const p of quiz.points) {
      const { x, y } = carte.project(p.coords)
      const distance = Math.hypot(x - point.x, y - point.y)
      if (distance < TOLERANCE && (!plusProche || distance < plusProche.distance)) {
        plusProche = { iso: p.iso, distance }
      }
    }
    if (plusProche) return quiz.onclic(plusProche.iso)
    if (quiz.sorte === 'pays') {
      const iso = carte.queryRenderedFeatures(point, { layers: ['territoires'] })[0]?.properties
        ?.iso as string | null | undefined
      if (iso) quiz.onclic(iso)
    } else if (quiz.sorte === 'fleuves') {
      // A line is thin: a tap counts for the nearest river a few pixels around.
      const r = 12
      const proches = carte.queryRenderedFeatures(
        [
          [point.x - r, point.y - r],
          [point.x + r, point.y + r],
        ],
        { layers: ['fleuves'] },
      )
      const id = proches[0]?.properties?.id as string | undefined
      if (id) quiz.onclic(id)
    }
  }

  // A game starting clears the selected territory.
  const enQuiz = $derived(!!quiz)
  $effect(() => {
    if (enQuiz) untrack(() => selectionner(null))
  })

  // Quiz dots, and the capitals hidden meanwhile (they would give the answers).
  $effect(() => {
    const points = quiz?.points ?? []
    if (!carte || !pret) return
    carte.setLayoutProperty('capitales', 'visibility', quiz || sansCapitales ? 'none' : 'visible')
    carte.getSource<maplibregl.GeoJSONSource>('quiz')?.setData({
      type: 'FeatureCollection',
      features: points.map((p) => ({
        type: 'Feature',
        properties: { iso: p.iso, etat: p.etat },
        geometry: { type: 'Point', coordinates: p.coords },
      })),
    })
  })

  // Frame the continent played, below the game card (with room for its message).
  const cadreQuiz = $derived(quiz?.cadre.join(','))
  $effect(() => {
    if (!cadreQuiz || !carte || !pret) return
    const [ouest, sud, est, nord] = cadreQuiz.split(',').map(Number)
    const telephone = window.innerWidth < 900
    untrack(() =>
      carte?.fitBounds(
        [
          [ouest, sud],
          [est, nord],
        ],
        {
          padding: telephone
            ? { top: 200, bottom: 40, left: 20, right: 20 }
            : { top: 230, bottom: 60, left: 60, right: 60 },
          duration: 1200,
        },
      ),
    )
  })

  // Capitals found keep their name until the end of the game.
  // Plain Map on purpose: markers are imperative MapLibre objects, not UI state.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const nomsTrouves = new Map<string, maplibregl.Marker>()
  $effect(() => {
    const trouves = quiz?.trouves ?? []
    if (!carte || !pret) return
    const gardes = new Set(trouves.map((p) => p.id))
    for (const [iso, marqueur] of nomsTrouves) {
      if (gardes.has(iso)) continue
      marqueur.remove()
      nomsTrouves.delete(iso)
    }
    for (const p of trouves) {
      if (nomsTrouves.has(p.id)) continue
      const element = document.createElement('div')
      element.className = 'quiz-trouve'
      element.textContent = p.nom
      // A capital's name beside its dot; a country's or river's on its label point.
      const aCote = quiz?.sorte === 'capitales'
      nomsTrouves.set(
        p.id,
        new maplibregl.Marker({
          element,
          anchor: aCote ? 'left' : 'center',
          offset: aCote ? [9, 0] : [0, 0],
          opacityWhenCovered: 0,
        })
          .setLngLat(p.coords)
          .addTo(carte),
      )
    }
  })

  // The name of the capital just answered (a missed one, or a wrong tap).
  $effect(() => {
    const e = quiz?.etiquette
    if (!carte || !pret || !e || e.ton === 'juste') return
    const element = document.createElement('div')
    element.className = `repere-capitale quiz-${e.ton}`
    element.innerHTML = '<span class="point"></span><span class="etiquette"></span>'
    element.lastElementChild!.textContent = e.nom
    const marqueur = new maplibregl.Marker({ element, anchor: 'center' })
      .setLngLat(e.coords)
      .addTo(carte)
    return () => marqueur.remove()
  })

  // --- Rivers and the colours of a game ----------------------------------------

  $effect(() => {
    const donnees = fleuves ?? VIDE
    if (!carte || !pret) return
    carte.getSource<maplibregl.GeoJSONSource>('fleuves')?.setData(donnees)
  })

  // Countries or rivers answered take the colour of the points won.
  $effect(() => {
    const q = quiz
    const t = theme
    if (!carte || !pret) return
    const paires = Object.entries(q?.etats ?? {}).flatMap(([id, etat]) =>
      etat === 'attente' ? [] : [id, COULEURS_QUIZ[etat]],
    )
    const colorier = (cle: string, sinon: string) =>
      paires.length ? ['match', ['get', cle], ...paires, sinon] : sinon
    carte.setPaintProperty(
      'quiz-pays',
      'fill-color',
      colorier('iso', 'rgba(0, 0, 0, 0)') as maplibregl.ExpressionSpecification,
    )
    carte.setPaintProperty(
      'fleuves',
      'line-color',
      colorier('id', couleurFleuve(t)) as maplibregl.ExpressionSpecification,
    )
  })

  // --- Place names: capitals when zoomed in, cities of the open country -----

  // From this zoom (a country fills the screen), capitals get their name.
  // Below it, the world stays quiet: dots only.
  const ZOOM_NOMS_CAPITALES = 4
  const capitalesNommees = $derived(zoom >= ZOOM_NOMS_CAPITALES && !quiz)

  // Plain Map on purpose: markers are imperative MapLibre objects, not UI state.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const nomsDeLieux = new Map<
    string,
    { marqueur: maplibregl.Marker; element: HTMLElement; rang: number }
  >()

  function creerNomDeLieu(
    nom: string,
    sorte: 'capitale' | 'ville' | 'pays' | 'fleuve',
  ): HTMLElement {
    const element = document.createElement('div')
    element.className = `nom-lieu nom-${sorte}`
    element.innerHTML = '<span class="point"></span><span class="etiquette"></span>'
    element.lastElementChild!.textContent = nom
    return element
  }

  $effect(() => {
    // Capitals' names (the dots are drawn by the map), except the selected
    // one, which has its own larger marker; and the cities, largest first.
    // `rang` is the order in which names get their room (nommerLieux).
    const choisie = capitaleSelection
    const nomsFleuves = noms.fleuves && !quiz ? (fleuves?.features ?? []) : []
    const voulus = [
      ...(capitalesNommees || (noms.capitales && !quiz) ? capitales : [])
        .filter((c) => !choisie || c.coords.join() !== choisie.coords.join())
        .map((c) => ({ nom: c.nom, coords: c.coords, sorte: 'capitale' as const, rang: 3e6 })),
      ...(quiz ? [] : (noms.pays ?? [])).map((p, i) => ({
        nom: p.nom,
        coords: p.coords,
        sorte: 'pays' as const,
        rang: 2e6 + i,
      })),
      // The greatest rivers name themselves first.
      ...nomsFleuves.map((f) => ({
        nom: f.properties!.nom as string,
        coords: f.properties!.etiquette as [number, number],
        sorte: 'fleuve' as const,
        rang: 1e6 + (f.properties!.rang as number) * 1e4 - (f.properties!.longueur as number),
      })),
      ...villes
        .toSorted((a, b) => b.population - a.population)
        .map((v, i) => ({ nom: v.nom, coords: v.coords, sorte: 'ville' as const, rang: i })),
    ]
    if (!carte || !pret) return
    const cles = new Map(voulus.map((v) => [`${v.sorte}|${v.nom}|${v.coords.join()}`, v]))
    for (const [cle, { marqueur }] of nomsDeLieux) {
      if (cles.has(cle)) continue
      marqueur.remove()
      nomsDeLieux.delete(cle)
    }
    for (const [cle, v] of cles) {
      const deja = nomsDeLieux.get(cle)
      if (deja) {
        deja.rang = v.rang
        continue
      }
      const element = creerNomDeLieu(v.nom, v.sorte)
      // On the far side of the globe, hidden (not faded as by default).
      const marqueur = new maplibregl.Marker({ element, anchor: 'center', opacityWhenCovered: 0 })
        .setLngLat(v.coords)
        .addTo(carte)
      nomsDeLieux.set(cle, { marqueur, element, rang: v.rang })
    }
    requestAnimationFrame(nommerLieux)
  })

  /**
   * Keeps place names readable. In order: the cities of the open country,
   * largest first, then the capitals' names. A name that would overlap a fiche,
   * the selected capital or a name already placed is hidden; a city whose very
   * dot would be in the way of a larger one is hidden whole.
   */
  function nommerLieux() {
    if (!conteneur) return
    const chevauche = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    const places: DOMRect[] = [
      ...conteneur.querySelectorAll(
        [
          '.repere-fiche:not([hidden]) .point',
          '.repere-fiche:not([hidden]):not(.sans-etiquette) .etiquette',
          '.repere-capitale',
        ].join(),
      ),
    ].map((e) => e.getBoundingClientRect())
    const entrees = [...nomsDeLieux.values()].sort((a, b) => a.rang - b.rang)
    for (const { element } of entrees) {
      element.classList.remove('sans-etiquette', 'cache')
      if (element.style.opacity === '0') continue // far side of the globe
      if (element.classList.contains('nom-ville')) {
        const point = element.querySelector('.point')!.getBoundingClientRect()
        if (places.some((p) => chevauche(point, p))) {
          element.classList.add('cache')
          continue
        }
        places.push(point)
      }
      const t = element.querySelector('.etiquette')!.getBoundingClientRect()
      const zone = new DOMRect(t.left - 3, t.top - 2, t.width + 6, t.height + 4)
      const gene = places.some((p) => chevauche(zone, p))
      element.classList.toggle('sans-etiquette', gene)
      if (!gene) places.push(zone)
    }
  }

  // --- Fiche markers -------------------------------------------------------

  // Plain Map on purpose: markers are imperative MapLibre objects, not UI state.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const marqueurs = new Map<
    string,
    {
      marqueur: maplibregl.Marker
      element: HTMLElement
      repere: RepereFiche
      groupe: RepereFiche[]
    }
  >()
  let menu: maplibregl.Popup | undefined

  function creerElement(cle: string): HTMLElement {
    const bouton = document.createElement('button')
    bouton.type = 'button'
    bouton.className = 'repere-fiche'
    const point = document.createElement('span')
    point.className = 'point'
    const etiquette = document.createElement('span')
    etiquette.className = 'etiquette'
    bouton.append(point, etiquette)
    bouton.addEventListener('click', () => cliquerRepere(cle))
    return bouton
  }

  function mettreAJourElement(element: HTMLElement, r: RepereFiche) {
    element.dataset.importance = String(r.importance)
    element.dataset.presence = String(r.presence)
    element.style.setProperty('--couleur', COULEURS_TYPES[r.type])
    element.style.setProperty('--presence', String(r.presence))
    element.setAttribute('aria-label', r.titre)
    element.querySelector('.etiquette')!.textContent = r.titre
    element.classList.toggle('ouverte', r.id === ficheOuverte)
  }

  // One fiche: open it. Several fiches grouped at this spot: list them.
  function cliquerRepere(cle: string) {
    const entree = marqueurs.get(cle)
    if (!entree || !carte) return
    if (entree.groupe.length === 0) return onfiche(entree.repere.id)

    const liste = document.createElement('ul')
    liste.className = 'menu-fiches'
    for (const r of [entree.repere, ...entree.groupe]) {
      const bouton = document.createElement('button')
      bouton.type = 'button'
      bouton.innerHTML = `<span class="pastille"></span><span></span>`
      ;(bouton.firstElementChild as HTMLElement).style.background = COULEURS_TYPES[r.type]
      bouton.lastElementChild!.textContent = r.titre
      bouton.addEventListener('click', () => {
        menu?.remove()
        onfiche(r.id)
      })
      const li = document.createElement('li')
      li.append(bouton)
      liste.append(li)
    }
    menu?.remove()
    menu = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      className: 'popup-fiches',
    })
      .setLngLat(entree.repere.coords)
      .setDOMContent(liste)
      .addTo(carte)
  }

  // Add, update and remove markers to match what should be visible now.
  $effect(() => {
    if (!carte || !pret) return
    const visibles = reperes.filter(
      (r) => r.id === ficheOuverte || zoom >= ZOOM_MINIMUM[r.importance],
    )
    const cles = new Set(visibles.map((r) => r.cle))
    for (const [cle, { marqueur }] of marqueurs) {
      if (!cles.has(cle)) {
        marqueur.remove()
        marqueurs.delete(cle)
      }
    }
    for (const r of visibles) {
      let entree = marqueurs.get(r.cle)
      if (!entree) {
        const element = creerElement(r.cle)
        const marqueur = new maplibregl.Marker({ element, anchor: 'center' })
          .setLngLat(r.coords)
          .addTo(carte)
        entree = { marqueur, element, repere: r, groupe: [] }
        marqueurs.set(r.cle, entree)
      }
      entree.repere = r
      mettreAJourElement(entree.element, r)
    }
    requestAnimationFrame(disposer)
  })

  const RAYON_DE_REGROUPEMENT = 18 // pixels

  /**
   * Keeps the map readable: markers too close on screen are merged into the
   * most important one (with a "+n" badge), then labels that would overlap a
   * point or a more important label are hidden (they show again on hover).
   */
  function disposer() {
    if (!carte) return
    const m = carte
    // The open fiche leads its group, then the most important and present ones.
    const ouverte = (e: { repere: RepereFiche }) => (e.repere.id === ficheOuverte ? 1 : 0)
    const entrees = [...marqueurs.values()].sort(
      (a, b) =>
        ouverte(b) - ouverte(a) ||
        b.repere.importance - a.repere.importance ||
        b.repere.presence - a.repere.presence ||
        a.repere.titre.localeCompare(b.repere.titre),
    )

    const chefs: { entree: (typeof entrees)[number]; x: number; y: number }[] = []
    for (const entree of entrees) {
      const { x, y } = m.project(entree.repere.coords)
      entree.groupe = []
      const chef = chefs.find((c) => Math.hypot(c.x - x, c.y - y) < RAYON_DE_REGROUPEMENT)
      if (chef) {
        // Same fiche at two close places: no need to list it twice.
        if (
          chef.entree.repere.id !== entree.repere.id &&
          !chef.entree.groupe.some((g) => g.id === entree.repere.id)
        ) {
          chef.entree.groupe.push(entree.repere)
        }
        entree.element.hidden = true
      } else {
        entree.element.hidden = false
        chefs.push({ entree, x, y })
      }
    }
    for (const { entree } of chefs) {
      const n = entree.groupe.length
      if (n) entree.element.dataset.groupe = `+${n}`
      else delete entree.element.dataset.groupe
      entree.element.setAttribute(
        'aria-label',
        n
          ? `${entree.repere.titre} et ${n} autre${n > 1 ? 's' : ''} fiche${n > 1 ? 's' : ''}`
          : entree.repere.titre,
      )
    }

    // Labels: points are obstacles first, then labels in order of importance.
    const obstacles = chefs.map(({ entree }) => ({
      element: entree.element,
      zone: entree.element.querySelector('.point')!.getBoundingClientRect(),
    }))
    const places: DOMRect[] = []
    // A fiche with several places is named once. (Local, not UI state.)
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const dejaNommees = new Set<string>()
    for (const { entree } of chefs) {
      const etiquette = entree.element.querySelector('.etiquette')!
      const t = etiquette.getBoundingClientRect()
      const zone = new DOMRect(t.left - 2, t.top - 2, t.width + 4, t.height + 4)
      const chevauche = (p: DOMRect) =>
        zone.left < p.right && zone.right > p.left && zone.top < p.bottom && zone.bottom > p.top
      const gene =
        dejaNommees.has(entree.repere.id) ||
        obstacles.some((o) => o.element !== entree.element && chevauche(o.zone)) ||
        places.some(chevauche)
      entree.element.classList.toggle('sans-etiquette', gene)
      if (!gene) {
        places.push(zone)
        dejaNommees.add(entree.repere.id)
      }
    }
    nommerLieux()
  }

  // Move to a place on request.
  $effect(() => {
    if (!carte || !pret || !cible) return
    const c = cible
    // The reading panel covers part of the map: aim at the part left visible
    // (above the bottom sheet on a phone, left of the side panel otherwise).
    const telephone = window.innerWidth < 900
    const decalage: [number, number] = telephone ? [0, -window.innerHeight * 0.3] : [-210, 0]
    untrack(() => {
      if (c.zone) {
        // A frame (a period at its height): fit it in the part left visible.
        const [o, s, e, n] = c.zone
        if (carte) {
          cadrer(
            carte,
            [
              [o, s],
              [e, n],
            ],
            telephone
              ? { top: 70, bottom: window.innerHeight * 0.55, left: 20, right: 20 }
              : { top: 80, bottom: 190, left: 40, right: 460 },
            { maxZoom: 6, duration: 1600 },
          )
        }
      } else if (c.coords) {
        carte?.flyTo({
          center: c.coords,
          zoom: Math.max(carte.getZoom(), 4),
          offset: decalage,
          duration: 1600,
        })
      }
    })
  })
</script>

<div class="carte" bind:this={conteneur} style:background={couleurEspace(theme)}></div>

<style>
  .carte {
    position: absolute;
    inset: 0;
  }

  /* MapLibre controls, restyled to match the app. */
  .carte :global(.maplibregl-ctrl-group) {
    background: var(--surface);
    border-radius: 10px;
    box-shadow: var(--ombre);
    border: 1px solid var(--bordure);
  }
  .carte :global(.maplibregl-ctrl-group button + button) {
    border-top-color: var(--bordure);
  }
  .carte :global(.maplibregl-ctrl-top-right) {
    top: max(0px, env(safe-area-inset-top));
  }
  /* Phones: the menu row (menu, map/timeline switch, search) takes the whole
     top of the screen, so the zoom buttons go just below it. */
  @media (max-width: 480px) {
    .carte :global(.maplibregl-ctrl-top-right) {
      top: calc(max(0.75rem, env(safe-area-inset-top)) + 2.9rem);
    }
  }
  .carte :global(.maplibregl-ctrl-attrib) {
    background: var(--surface);
    color: var(--texte-doux);
    font-size: 11px;
  }
  .carte :global(.maplibregl-ctrl-attrib a) {
    color: inherit;
  }
  @media (prefers-color-scheme: dark) {
    .carte :global(.maplibregl-ctrl-group button .maplibregl-ctrl-icon) {
      filter: invert(0.9);
    }
    .carte :global(.maplibregl-ctrl-attrib-button) {
      filter: invert(0.9);
    }
  }
</style>
