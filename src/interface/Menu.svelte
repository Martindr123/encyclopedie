<script lang="ts">
  // The ☰ menu at the top left: the app's name, the current tab, and the list
  // of tabs. Tabs still to be built are shown greyed out.
  import type { EtatHorsLigne } from '../lib/horsLigne.svelte'
  import { ONGLETS, type IdOnglet } from '../onglets/onglets'

  interface Props {
    onglet: IdOnglet
    enLigne: boolean
    horsLigne: { etat: EtatHorsLigne; prets: number; total: number }
    onchoisir: (onglet: IdOnglet) => void
  }

  let { onglet, enLigne, horsLigne, onchoisir }: Props = $props()

  let ouvert = $state(false)
  let racine: HTMLElement

  const actuel = $derived(ONGLETS.find((o) => o.id === onglet)!)

  function choisir(id: IdOnglet) {
    ouvert = false
    onchoisir(id)
  }

  // Close on Escape, on a tap anywhere else, or when the address changes.
  $effect(() => {
    if (!ouvert) return
    const fermer = () => (ouvert = false)
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && fermer()
    const clic = (e: PointerEvent) => !racine.contains(e.target as Node) && fermer()
    window.addEventListener('keydown', touche)
    window.addEventListener('pointerdown', clic)
    window.addEventListener('hashchange', fermer)
    return () => {
      window.removeEventListener('keydown', touche)
      window.removeEventListener('pointerdown', clic)
      window.removeEventListener('hashchange', fermer)
    }
  })
</script>

<nav class="menu" bind:this={racine}>
  <button
    class="bouton"
    type="button"
    aria-expanded={ouvert}
    aria-controls="liste-onglets"
    aria-label="Menu des onglets, onglet actuel : {actuel.nom}"
    onclick={() => (ouvert = !ouvert)}
  >
    <svg class="icone" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
    <span class="nom">Encyclopédie</span>
    <span class="onglet">{actuel.nom}</span>
    {#if !enLigne}
      <span class="hors-ligne" title="L’app fonctionne avec les données enregistrées">
        Hors ligne
      </span>
    {/if}
  </button>

  {#if ouvert}
    <ul id="liste-onglets" class="liste">
      {#each ONGLETS as o (o.id)}
        <li>
          <button
            type="button"
            class:actif={o.id === onglet}
            disabled={!o.disponible}
            aria-current={o.id === onglet ? 'page' : undefined}
            onclick={() => choisir(o.id)}
          >
            <span class="titre-onglet">
              {o.nom}
              {#if !o.disponible}<span class="bientot">bientôt</span>{/if}
            </span>
            <span class="description">{o.description}</span>
          </button>
        </li>
      {/each}
      {#if horsLigne.etat !== 'indisponible'}
        <li class="etat-hors-ligne" class:pret={horsLigne.etat === 'pret'} role="status">
          {#if horsLigne.etat === 'pret'}
            <span>✓ Disponible hors ligne</span>
          {:else if horsLigne.etat === 'coquille'}
            <span>Préparation du mode hors ligne…</span>
          {:else}
            <span>
              {horsLigne.etat === 'pause' ? 'Hors ligne en pause' : 'Préparation hors ligne'} :
              {horsLigne.prets} / {horsLigne.total} époques
            </span>
            <progress max={horsLigne.total} value={horsLigne.prets}></progress>
          {/if}
        </li>
      {/if}
    </ul>
  {/if}
</nav>

<style>
  .menu {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    left: 1rem;
    z-index: 3;
  }

  .bouton {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.45rem 0.95rem 0.45rem 0.7rem;
    color: inherit;
    background: var(--surface);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 999px;
    box-shadow: var(--ombre);
    cursor: pointer;
  }
  .bouton:hover {
    border-color: var(--bordure-forte);
  }

  .icone {
    width: 1.15rem;
    height: 1.15rem;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
  }

  .nom {
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 1.15rem;
    letter-spacing: 0.02em;
  }

  .onglet {
    padding-left: 0.55rem;
    border-left: 1px solid var(--bordure-forte);
    font-size: 0.85rem;
    color: var(--accent);
  }

  .hors-ligne {
    font-size: 0.72rem;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
    background: var(--accent-doux);
    color: var(--accent);
  }

  .liste {
    margin: 0.5rem 0 0;
    padding: 0.35rem;
    width: min(19rem, calc(100vw - 2rem));
    box-sizing: border-box;
    list-style: none;
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 14px;
    box-shadow: var(--ombre);
    animation: apparition 0.16s ease-out;
  }

  @keyframes apparition {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  .liste button {
    display: grid;
    gap: 0.1rem;
    width: 100%;
    padding: 0.6rem 0.75rem;
    text-align: left;
    color: inherit;
    background: none;
    border: none;
    border-radius: 10px;
    cursor: pointer;
  }
  .liste button:hover:not(:disabled) {
    background: var(--accent-doux);
  }
  .liste button.actif {
    background: var(--accent-doux);
  }
  .liste button:disabled {
    cursor: default;
    opacity: 0.5;
  }

  .titre-onglet {
    font-family: var(--police-titre);
    font-size: 1.05rem;
  }
  .actif .titre-onglet {
    color: var(--accent);
  }

  .bientot {
    margin-left: 0.35rem;
    font-family: var(--police-texte);
    font-size: 0.68rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }

  .description {
    font-size: 0.8rem;
    color: var(--texte-doux);
  }

  .etat-hors-ligne {
    display: grid;
    gap: 0.35rem;
    margin: 0.35rem 0.1rem 0;
    padding: 0.6rem 0.65rem 0.3rem;
    border-top: 1px solid var(--bordure);
    font-size: 0.78rem;
    color: var(--texte-doux);
  }
  .etat-hors-ligne.pret {
    color: var(--accent);
  }
  .etat-hors-ligne progress {
    width: 100%;
    height: 4px;
    appearance: none;
    border: none;
    border-radius: 999px;
    background: var(--accent-doux);
    overflow: hidden;
  }
  .etat-hors-ligne progress::-webkit-progress-bar {
    background: var(--accent-doux);
  }
  .etat-hors-ligne progress::-webkit-progress-value {
    background: var(--accent);
  }
  .etat-hors-ligne progress::-moz-progress-bar {
    background: var(--accent);
  }

  /* Narrow phones: the tab name alone is enough next to the icon. */
  @media (max-width: 380px) {
    .nom {
      display: none;
    }
    .onglet {
      padding-left: 0;
      border-left: none;
    }
  }
</style>
