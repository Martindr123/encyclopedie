<script lang="ts">
  // "Mes notes": my fiche of the same id as an app notion (a writer, a period,
  // a state), shown at the top of the app's own panel. Completing a notion adds
  // to what the app knows; it does not replace it. Also my notes on a notion
  // (`notes-sur`), which can be changed from here.
  import type { DepotFiches } from '../fiches/depot'
  import { rendreMarkdown } from '../fiches/markdown'
  import { mentionRelecture, type FicheIndex } from '../fiches/modele'
  import { formaterVecu } from '../fiches/periode'
  import type { Graphe } from '../notions/notions'

  interface Props {
    fiche: FicheIndex
    depot: DepotFiches
    graphe: Graphe
    onouvrir: (id: string) => void
    /** Opens the editor on these notes. */
    onmodifier?: () => void
  }

  let { fiche, depot, graphe, onouvrir, onmodifier }: Props = $props()

  let corps: string | undefined = $state()
  $effect(() => {
    const id = fiche.id
    void fiche.liensTexte // again after an edit
    void depot.chargerCorps(id).then((texte) => {
      if (fiche.id === id) corps = texte
    })
  })
  /** "Lu le 15 décembre 2026": what I did with this notion. */
  const vecu = $derived(formaterVecu(fiche))
  const html = $derived(corps ? rendreMarkdown(corps, (id) => graphe.trouver(id)?.titre) : '')

  function clic(e: MouseEvent) {
    const lien = (e.target as Element).closest<HTMLElement>('a.lien-fiche')
    if (!lien?.dataset.fiche) return
    e.preventDefault()
    onouvrir(lien.dataset.fiche)
  }
</script>

{#if html || fiche.images.length || vecu || onmodifier}
  <section class="notes">
    <div class="entete">
      <h3>Mes notes</h3>
      {#if onmodifier}
        <button type="button" class="modifier" onclick={onmodifier}>Modifier</button>
      {/if}
    </div>
    {#if mentionRelecture(fiche)}<p class="relecture">{mentionRelecture(fiche)}</p>{/if}
    {#if vecu}<p class="vecu">{vecu}</p>{/if}
    {#each fiche.images as image (image.fichier)}
      <figure>
        <img
          src={depot.urlMedia(image.fichier)}
          alt={image.legende ?? fiche.titre}
          loading="lazy"
        />
        <figcaption>
          {#if image.legende}{image.legende} ·
          {/if}<span class="credit">{image.source}, {image.licence}</span>
        </figcaption>
      </figure>
    {/each}
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- my own notes, see fiches/markdown.ts -->
    <div class="texte" onclick={clic} role="presentation">{@html html}</div>
  </section>
{/if}

<style>
  .entete {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .modifier {
    padding: 0.1rem 0.2rem;
    border: none;
    background: none;
    font: inherit;
    font-size: 0.82rem;
    color: var(--accent);
    cursor: pointer;
  }
  .modifier:hover {
    text-decoration: underline;
  }
  .relecture {
    margin: 0 0 0.35rem;
    font-size: 0.8rem;
    font-style: italic;
    color: var(--texte-doux);
  }
  .vecu {
    margin: 0 0 0.4rem;
    font-size: 0.9rem;
    color: var(--accent);
  }
  .notes {
    margin: 0.9rem 0 0.4rem;
    padding: 0.7rem 0.9rem 0.2rem;
    border-left: 3px solid var(--accent);
    border-radius: 0 10px 10px 0;
    background: var(--accent-doux);
  }
  h3 {
    margin: 0 0 0.4rem;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--accent);
  }
  figure {
    margin: 0.4rem 0 0.8rem;
  }
  img {
    display: block;
    max-width: 100%;
    max-height: 20rem;
    margin: 0 auto;
    border-radius: 6px;
  }
  figcaption {
    margin-top: 0.4rem;
    text-align: center;
    font-size: 0.75rem;
    color: var(--texte-doux);
  }
  .texte {
    font-family: var(--police-titre);
    font-size: 1.04rem;
    line-height: 1.55;
  }
  .texte :global(p) {
    margin: 0 0 0.7em;
  }
  .texte :global(h2),
  .texte :global(h3) {
    margin: 1em 0 0.4em;
    font-family: var(--police-texte);
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  .texte :global(ul),
  .texte :global(ol) {
    margin: 0 0 0.7em;
    padding-left: 1.2em;
  }
  .texte :global(strong) {
    font-weight: 600;
  }
  .texte :global(a) {
    color: var(--accent);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
  }
</style>
