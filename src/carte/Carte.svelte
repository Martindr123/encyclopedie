<script lang="ts">
  // The world map. It only shows what it is given: the URL of the borders to
  // display, and reports the territory the user taps on.
  import * as maplibregl from 'maplibre-gl'
  import 'maplibre-gl/dist/maplibre-gl.css'
  // MapLibre draws in a background worker; Vite must be told where its file is.
  import urlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
  import { untrack } from 'svelte'
  import type { Territoire } from '../frontieres/source'
  import { couleurEspace, creerStyle, type Theme } from './style'

  interface Props {
    /** GeoJSON URL of the borders to show. */
    urlFrontieres: string | undefined
    /** Credits shown at the bottom right (HTML). */
    credits: string[]
    onselection: (territoire: Territoire | null) => void
  }

  let { urlFrontieres, credits, onselection }: Props = $props()

  maplibregl.setWorkerUrl(urlWorker)

  let conteneur: HTMLDivElement
  let carte: maplibregl.Map | undefined = $state()
  let pret = $state(false)

  const absolue = (chemin: string) => new URL(chemin, document.baseURI).href
  const urlsFond = {
    terres: absolue(`${import.meta.env.BASE_URL}donnees/fond/terres.geojson`),
    lacs: absolue(`${import.meta.env.BASE_URL}donnees/fond/lacs.geojson`),
  }

  const sombre = window.matchMedia('(prefers-color-scheme: dark)')
  let theme: Theme = $state(sombre.matches ? 'sombre' : 'clair')

  let survole: number | string | undefined
  let selectionne: number | string | undefined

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
      style: creerStyle(theme, urlsFond),
      center: [25, 30],
      zoom: window.innerWidth < 700 ? 1.5 : 2.5,
      minZoom: 0.8,
      maxZoom: 8,
      attributionControl: false,
      renderWorldCopies: false,
    })
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    m.addControl(
      new maplibregl.AttributionControl({ compact: true, customAttribution: credits }),
      'bottom-right',
    )

    m.on('load', () => {
      pret = true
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

    m.on('click', (e) => {
      const f = m.queryRenderedFeatures(e.point, { layers: ['territoires'] })[0]
      marquer(selectionne, 'selection', false)
      selectionne = f?.id
      marquer(selectionne, 'selection', true)
      onselection(f ? territoireDe(f) : null)
    })

    const changerTheme = (e: MediaQueryListEvent) => (theme = e.matches ? 'sombre' : 'clair')
    sombre.addEventListener('change', changerTheme)

    carte = m
    return () => {
      sombre.removeEventListener('change', changerTheme)
      m.remove()
    }
  }

  // Light/dark switch: only colours change, the borders shown stay.
  $effect(() => {
    const t = theme
    if (!carte || !pret) return
    carte.setStyle(creerStyle(t, urlsFond), {
      transformStyle: (_, suivant) => {
        const actuelles = carte?.getStyle().sources.frontieres
        if (actuelles) suivant.sources.frontieres = actuelles
        return suivant
      },
    })
  })

  // New snapshot: replace the borders and forget the selection (ids change).
  $effect(() => {
    const url = urlFrontieres
    if (!carte || !pret || !url) return
    const source = carte.getSource<maplibregl.GeoJSONSource>('frontieres')
    survole = undefined
    selectionne = undefined
    onselection(null)
    source?.setData(absolue(url))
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
