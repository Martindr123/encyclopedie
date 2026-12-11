<script lang="ts">
  import Carte from './carte/Carte.svelte'
  import { historicalBasemaps } from './frontieres/historicalBasemaps'
  import { instantanePour, type Instantane } from './frontieres/instantanes'
  import type { Territoire } from './frontieres/source'
  import CurseurDate from './interface/CurseurDate.svelte'
  import FicheTerritoire from './interface/FicheTerritoire.svelte'
  import { suivreConnexion } from './lib/connexion.svelte'

  const source = historicalBasemaps
  const connexion = suivreConnexion()

  let annee = $state(1500)
  let instantanes: Instantane[] = $state([])
  let territoire: Territoire | null = $state(null)
  let erreur = $state(false)

  const actuel = $derived(instantanePour(annee, instantanes))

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

<Carte
  urlFrontieres={actuel && source.url(actuel)}
  {credits}
  onselection={(t) => (territoire = t)}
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

<CurseurDate bind:annee {instantanes} {actuel} />

<style>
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
