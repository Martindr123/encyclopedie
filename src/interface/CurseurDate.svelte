<script lang="ts">
  // The time control: the chosen year in large type, the date of the borders
  // actually shown, a slider over 4,000 years and jumps between snapshots.
  import { instantaneVoisin, type Instantane } from '../frontieres/instantanes'
  import { anneeValide, decomposerAnnee, formaterAnnee } from '../temps/dates'
  import { DEBUT, FIN, GRADUATIONS, anneeVersPosition, positionVersAnnee } from '../temps/echelle'

  interface Props {
    annee: number
    instantanes: Instantane[]
    actuel: Instantane | undefined
    /** Number of fiches shown on the map at this date. */
    nombreDeFiches: number
  }

  let { annee = $bindable(), instantanes, actuel, nombreDeFiches }: Props = $props()

  const PAS = 10000 // slider resolution
  const affichage = $derived(decomposerAnnee(annee))
  // Between two snapshots, "previous" first goes back to the one being shown.
  const precedent = $derived(
    actuel && (actuel.annee < annee ? actuel : instantaneVoisin(actuel, instantanes, -1)),
  )
  const suivant = $derived(actuel && instantaneVoisin(actuel, instantanes, 1))

  function choisir(nouvelle: number) {
    annee = anneeValide(Math.min(FIN, Math.max(DEBUT, nouvelle)))
  }

  function saisir(e: Event) {
    const champ = e.currentTarget as HTMLInputElement
    const valeur = Number(champ.value)
    if (!Number.isFinite(valeur) || champ.value === '') return
    choisir(annee < 0 ? -Math.abs(valeur) : Math.abs(valeur))
  }

  function changerEre() {
    choisir(-annee)
  }

  function libelleGraduation(a: number) {
    return a < 0 ? `${-a} av.` : a === 0 ? 'an 1' : String(a)
  }
</script>

<section class="curseur" aria-label="Choisir une date">
  <div class="entete">
    <div class="annee">
      <label class="visuellement-cache" for="annee">Année</label>
      <input
        id="annee"
        class="nombre"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        value={affichage.nombre}
        size={Math.max(affichage.nombre.length, 3)}
        onchange={saisir}
        onkeydown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      />
      <button class="ere" type="button" onclick={changerEre} title="Changer d’ère">
        {affichage.ere}
      </button>
    </div>

    <div class="sauts">
      <button
        type="button"
        onclick={() => precedent && choisir(precedent.annee)}
        disabled={!precedent}
        aria-label="Instantané précédent"
        title="Instantané précédent"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <button
        type="button"
        onclick={() => suivant && choisir(suivant.annee)}
        disabled={!suivant}
        aria-label="Instantané suivant"
        title="Instantané suivant"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
    </div>
  </div>

  <p class="source-date" aria-live="polite">
    {#if actuel}
      {#if actuel.libelle}
        Frontières <strong>{actuel.libelle}</strong>
      {:else}
        Frontières de <strong>{formaterAnnee(actuel.annee)}</strong>
      {/if}
      {#if actuel.annee !== annee && !actuel.libelle}
        <span class="ecart">· dernier état connu avant cette date</span>
      {/if}
      {#if nombreDeFiches}
        <span class="fiches">· {nombreDeFiches} {nombreDeFiches > 1 ? 'fiches' : 'fiche'}</span>
      {/if}
    {:else}
      Chargement des frontières…
    {/if}
  </p>

  <div class="piste">
    <div class="reperes" aria-hidden="true">
      {#each instantanes as i (i.annee)}
        <span
          class="repere"
          class:actif={i.annee === actuel?.annee}
          style:left="{anneeVersPosition(i.annee) * 100}%"
        ></span>
      {/each}
    </div>
    <input
      type="range"
      min="0"
      max={PAS}
      step="1"
      value={Math.round(anneeVersPosition(annee) * PAS)}
      oninput={(e) => choisir(positionVersAnnee(Number(e.currentTarget.value) / PAS))}
      aria-label="Date"
      aria-valuetext={formaterAnnee(annee)}
    />
    <div class="graduations" aria-hidden="true">
      {#each GRADUATIONS as g (g)}
        <span style:left="{anneeVersPosition(g) * 100}%">{libelleGraduation(g)}</span>
      {/each}
    </div>
  </div>
</section>

<style>
  .curseur {
    position: absolute;
    left: 50%;
    bottom: calc(max(0.5rem, env(safe-area-inset-bottom)) + 1.6rem);
    container-type: inline-size;
    transform: translateX(-50%);
    width: min(44rem, calc(100% - 1.5rem));
    box-sizing: border-box;
    padding: 0.9rem 1.4rem 0.6rem;
    background: var(--surface);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 18px;
    box-shadow: var(--ombre);
  }

  .entete {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }

  .annee {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
  }

  .nombre {
    font-family: var(--police-titre);
    font-size: 2.6rem;
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.01em;
    font-variant-numeric: lining-nums tabular-nums;
    color: var(--texte);
    background: transparent;
    border: none;
    border-bottom: 1px solid transparent;
    padding: 0;
    width: auto;
    field-sizing: content;
    min-width: 2ch;
  }
  .nombre:hover,
  .nombre:focus {
    border-bottom-color: var(--bordure-forte);
    outline: none;
  }

  .ere {
    font-family: var(--police-titre);
    font-style: italic;
    font-size: 1.05rem;
    color: var(--texte-doux);
    background: none;
    border: none;
    border-bottom: 1px dotted var(--bordure-forte);
    padding: 0;
    cursor: pointer;
  }
  .ere:hover {
    color: var(--texte);
  }

  .sauts {
    display: flex;
    gap: 0.35rem;
  }
  .sauts button {
    width: 2.25rem;
    height: 2.25rem;
    display: grid;
    place-items: center;
    border-radius: 50%;
    border: 1px solid var(--bordure);
    background: var(--surface-forte);
    color: var(--texte);
    cursor: pointer;
    transition: background 0.15s;
  }
  .sauts button:hover:not(:disabled) {
    background: var(--accent-doux);
  }
  .sauts button:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .sauts svg {
    width: 1.1rem;
    height: 1.1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .source-date {
    margin: 0.35rem 0 0.2rem;
    font-size: 0.85rem;
    color: var(--texte-doux);
  }
  .source-date strong {
    color: var(--texte);
    font-weight: 600;
  }
  .ecart {
    font-style: italic;
  }
  .fiches {
    color: var(--accent);
  }

  .piste {
    position: relative;
    padding: 0.6rem 0 1.4rem;
  }

  .reperes {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 0;
    transform: translateY(-0.4rem);
    pointer-events: none;
  }
  .repere {
    position: absolute;
    top: -5px;
    width: 1px;
    height: 10px;
    background: var(--bordure-forte);
    transform: translateX(-0.5px);
  }
  .repere.actif {
    width: 3px;
    background: var(--accent);
    transform: translateX(-1.5px);
  }

  input[type='range'] {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    margin: 0;
    background: transparent;
    position: relative;
    height: 28px;
    cursor: pointer;
  }
  input[type='range']::-webkit-slider-runnable-track {
    height: 2px;
    background: var(--bordure-forte);
    border-radius: 1px;
  }
  input[type='range']::-moz-range-track {
    height: 2px;
    background: var(--bordure-forte);
  }
  input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 22px;
    height: 22px;
    margin-top: -10px;
    border-radius: 50%;
    background: var(--surface-forte);
    border: 2px solid var(--accent);
    box-shadow: 0 1px 4px rgb(0 0 0 / 0.25);
  }
  input[type='range']::-moz-range-thumb {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--surface-forte);
    border: 2px solid var(--accent);
  }
  input[type='range']:focus-visible {
    outline: none;
  }
  input[type='range']:focus-visible::-webkit-slider-thumb {
    box-shadow: 0 0 0 4px var(--accent-doux);
  }

  .graduations {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0.1rem;
    height: 1rem;
    font-size: 0.7rem;
    color: var(--texte-doux);
    font-variant-numeric: tabular-nums;
  }
  .graduations span {
    position: absolute;
    transform: translateX(-50%);
    white-space: nowrap;
  }
  .graduations span:first-child {
    transform: none;
  }
  .graduations span:last-child {
    transform: translateX(-100%);
  }

  /* Fewer labels when the panel is narrow, so they never overlap. */
  @container (max-width: 40rem) {
    .graduations span:nth-child(2),
    .graduations span:nth-child(4) {
      display: none;
    }
  }
  @container (max-width: 26rem) {
    .graduations span:nth-child(5),
    .graduations span:nth-child(7) {
      display: none;
    }
  }

  @media (max-width: 520px) {
    .curseur {
      padding: 0.75rem 1rem 0.5rem;
    }
    .nombre {
      font-size: 2.1rem;
    }
  }
</style>
