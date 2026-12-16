<script lang="ts">
  // Map or timeline: two ways of seeing the same knowledge.
  import type { Vue } from '../onglets/adresse'

  interface Props {
    vue: Vue
    onchoisir: (vue: Vue) => void
  }

  let { vue, onchoisir }: Props = $props()
</script>

<div class="bascule" role="radiogroup" aria-label="Vue">
  <button
    type="button"
    role="radio"
    aria-checked={vue === 'carte'}
    aria-label="Carte"
    class:active={vue === 'carte'}
    onclick={() => onchoisir('carte')}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c-2.6 2.4-2.6 14.6 0 17M12 3.5c2.6 2.4 2.6 14.6 0 17" />
    </svg>
    <span class="libelle">Carte</span>
  </button>
  <button
    type="button"
    role="radio"
    aria-checked={vue === 'frise'}
    aria-label="Frise"
    class:active={vue === 'frise'}
    onclick={() => onchoisir('frise')}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 6.5h9M8 12h12M4 17.5h11" />
    </svg>
    <span class="libelle">Frise</span>
  </button>
</div>

<style>
  .bascule {
    display: flex;
    padding: 0.2rem;
    gap: 0.15rem;
    background: var(--surface);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 999px;
    box-shadow: var(--ombre);
  }
  button {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.32rem 0.75rem 0.32rem 0.6rem;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--texte-doux);
    font-size: 0.85rem;
    cursor: pointer;
  }
  button:hover {
    color: var(--texte);
  }
  button.active {
    background: var(--accent-doux);
    color: var(--accent);
    font-weight: 600;
  }
  svg {
    width: 1rem;
    height: 1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
  }
  /* Small phones: the icons alone, so that the search button keeps its room. */
  @media (max-width: 380px) {
    .libelle {
      display: none;
    }
    button {
      padding: 0.32rem 0.55rem;
    }
  }
</style>
