<script lang="ts">
  // Card shown when a territory is tapped on the map.
  import type { Territoire } from '../frontieres/source'

  interface Props {
    territoire: Territoire
    onfermer: () => void
  }

  let { territoire, onfermer }: Props = $props()

  const PRECISIONS = {
    1: 'Frontières approximatives',
    2: 'Frontières assez précises',
    3: 'Frontières fixées par le droit international',
  }
</script>

<aside class="fiche" aria-live="polite">
  <button class="fermer" type="button" onclick={onfermer} aria-label="Fermer">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
  </button>
  <p class="surtitre">Territoire</p>
  <h2>{territoire.nom}</h2>
  {#if territoire.souverain}
    <p>Sous l’autorité de <strong>{territoire.souverain}</strong></p>
  {/if}
  {#if territoire.ensemble}
    <p>Partie de <strong>{territoire.ensemble}</strong></p>
  {/if}
  <p class="precision">{PRECISIONS[territoire.precision] ?? PRECISIONS[1]}</p>
</aside>

<style>
  .fiche {
    position: absolute;
    top: calc(max(0.75rem, env(safe-area-inset-top)) + 4.25rem);
    left: 1rem;
    width: min(20rem, calc(100% - 2rem));
    box-sizing: border-box;
    padding: 1rem 1.2rem 0.9rem;
    background: var(--surface);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 14px;
    box-shadow: var(--ombre);
    animation: apparition 0.18s ease-out;
  }

  @keyframes apparition {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  .surtitre {
    margin: 0;
    font-size: 0.7rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }

  h2 {
    margin: 0.15rem 1.5rem 0.4rem 0;
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 1.45rem;
    line-height: 1.15;
  }

  p {
    margin: 0.2rem 0;
    font-size: 0.9rem;
  }

  strong {
    font-weight: 600;
  }

  .precision {
    margin-top: 0.6rem;
    font-size: 0.78rem;
    font-style: italic;
    color: var(--texte-doux);
  }

  .fermer {
    position: absolute;
    top: 0.6rem;
    right: 0.6rem;
    width: 1.75rem;
    height: 1.75rem;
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
    width: 1rem;
    height: 1rem;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
</style>
