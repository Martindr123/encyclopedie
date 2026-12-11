<script lang="ts">
  // The reading panel's frame, shared by fiches and territories: a side panel on
  // wide screens, a sheet rising from the bottom on phones. It draws the label,
  // the close button, the title and the period; the content comes as children.
  import type { Snippet } from 'svelte'

  interface Props {
    /** Small label above the title (e.g. "Œuvre", "Territoire"). */
    etiquette: string
    /** Colour of the dot before the label. */
    couleur: string
    titre: string
    periode?: string
    /** Changes when other content opens: scrolls back to the top. */
    cle: string
    onfermer: () => void
    children: Snippet
  }

  let { etiquette, couleur, titre, periode, cle, onfermer, children }: Props = $props()

  let defilement: HTMLElement | undefined = $state()
  $effect(() => {
    void cle
    defilement?.scrollTo({ top: 0 })
  })
</script>

<aside class="panneau" aria-label="{etiquette} : {titre}">
  <div class="poignee" aria-hidden="true"></div>
  <div class="defilement" bind:this={defilement}>
    <header>
      <div class="ligne-haut">
        <span class="etiquette">
          <span class="pastille" style:background={couleur}></span>
          {etiquette}
        </span>
        <button class="fermer" type="button" onclick={onfermer} aria-label="Fermer">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <h2>{titre}</h2>
      {#if periode}<p class="periode">{periode}</p>{/if}
    </header>
    {@render children()}
  </div>
</aside>

<style>
  .panneau {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    right: 1rem;
    /* As tall as its content, up to the bottom of the screen. */
    max-height: calc(
      100% - max(0.75rem, env(safe-area-inset-top)) - max(1rem, env(safe-area-inset-bottom))
    );
    width: var(--largeur-panneau);
    display: flex;
    flex-direction: column;
    background: var(--surface);
    backdrop-filter: blur(18px) saturate(1.2);
    -webkit-backdrop-filter: blur(18px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 18px;
    box-shadow: var(--ombre);
    animation: glisser-cote 0.22s ease-out;
    z-index: 5;
  }

  @keyframes glisser-cote {
    from {
      opacity: 0;
      transform: translateX(12px);
    }
  }

  .poignee {
    display: none;
  }

  .defilement {
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 1.25rem 1.5rem 1.5rem;
  }

  .ligne-haut {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .etiquette {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.72rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }

  .pastille {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }

  .fermer {
    width: 2rem;
    height: 2rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--texte-doux);
    cursor: pointer;
  }
  .fermer:hover {
    background: var(--accent-doux);
    color: var(--texte);
  }
  .fermer svg {
    width: 1.1rem;
    height: 1.1rem;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  h2 {
    margin: 0.35rem 0 0.15rem;
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 2rem;
    line-height: 1.1;
    letter-spacing: -0.005em;
  }

  .periode {
    margin: 0 0 0.6rem;
    font-family: var(--police-titre);
    font-style: italic;
    font-size: 1.1rem;
    color: var(--accent);
  }

  /* Phone: a sheet rising from the bottom. */
  @media (max-width: 899px) {
    .panneau {
      top: auto;
      left: 0;
      right: 0;
      bottom: 0;
      width: auto;
      max-height: 72vh;
      /* Opaque: the time panel sits right behind the sheet. */
      background: var(--surface-forte);
      border-radius: 20px 20px 0 0;
      border-bottom: none;
      animation-name: glisser-bas;
    }
    .poignee {
      display: block;
      width: 2.5rem;
      height: 4px;
      margin: 0.5rem auto 0;
      border-radius: 2px;
      background: var(--bordure-forte);
    }
    .defilement {
      padding: 0.5rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
    }
    h2 {
      font-size: 1.7rem;
    }
  }

  @keyframes glisser-bas {
    from {
      transform: translateY(30%);
      opacity: 0;
    }
  }
</style>
