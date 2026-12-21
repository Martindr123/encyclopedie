<script lang="ts">
  // Reading panel for one fiche: header, images, text, links and backlinks.
  // A side panel on wide screens, a bottom sheet on phones.
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import type { DepotFiches } from '../fiches/depot'
  import { liensSortants } from '../fiches/liens'
  import { rendreMarkdown } from '../fiches/markdown'
  import { LIBELLES_TYPES, libelleTheme, mentionRelecture, type FicheIndex } from '../fiches/modele'
  import { formaterPeriode, formaterVecu } from '../fiches/periode'
  import type { DonneesFrise } from '../frise/modele'
  import type { Graphe } from '../notions/notions'
  import type { DonneesTheme, ItemTheme } from '../themes/modele'
  import ContexteEpoque from './ContexteEpoque.svelte'
  import Panneau from './Panneau.svelte'
  import MesNotes from './MesNotes.svelte'
  import Rattachements from './Rattachements.svelte'

  interface Props {
    fiche: FicheIndex
    depot: DepotFiches
    graphe: Graphe
    /** The world timeline: when this fiche is about one of its periods or events. */
    frise?: DonneesFrise
    /** A theme tab's item of the same id (Dante's Divine Comedy…). */
    savoir?: { item: ItemTheme; theme: DonneesTheme }
    annee: number
    onouvrir: (id: string) => void
    onfermer: () => void
    /** Opens the editor on this notion. */
    onmodifier?: () => void
    /** My notes on this notion (`notes-sur`), shown under "Mes notes". */
    notesSur?: FicheIndex[]
    /** Opens the editor on one of those notes. */
    onmodifiernote?: (id: string) => void
  }

  let {
    fiche,
    depot,
    graphe,
    frise,
    savoir,
    annee,
    onouvrir,
    onfermer,
    onmodifier,
    notesSur = [],
    onmodifiernote,
  }: Props = $props()

  const periodeFrise = $derived(frise?.periodes.find((p) => p.id === fiche.id))
  const evenementFrise = $derived(frise?.evenements.find((e) => e.id === fiche.id))

  // The text is loaded when the fiche opens (it is not kept in memory).
  let corps: string | undefined = $state()
  $effect(() => {
    const id = fiche.id
    corps = undefined
    void depot.chargerCorps(id).then((texte) => {
      if (fiche.id === id) corps = texte
    })
  })
  const html = $derived(
    corps === undefined ? '' : rendreMarkdown(corps, (id) => graphe.trouver(id)?.titre),
  )
  const periode = $derived(formaterPeriode(fiche))
  const relieesA = $derived(
    liensSortants(fiche)
      .map((id) => depot.parId.get(id))
      .filter((f): f is FicheIndex => !!f),
  )
  const citeePar = $derived(
    (depot.retroliens.get(fiche.id) ?? [])
      .map((id) => depot.parId.get(id))
      .filter((f): f is FicheIndex => !!f),
  )

  // Links inside the Markdown text open fiches in the app.
  function clicTexte(e: MouseEvent) {
    const lien = (e.target as Element).closest<HTMLElement>('a.lien-fiche')
    if (!lien?.dataset.fiche) return
    e.preventDefault()
    onouvrir(lien.dataset.fiche)
  }
</script>

{#snippet listeFiches(fiches: FicheIndex[])}
  <ul class="liste-fiches">
    {#each fiches as f (f.id)}
      <li>
        <button type="button" onclick={() => onouvrir(f.id)}>
          <span class="pastille" style:background={COULEURS_TYPES[f.type]}></span>
          <span class="titre-lien">{f.titre}</span>
          <span class="meta">{formaterPeriode(f) ?? LIBELLES_TYPES[f.type]}</span>
        </button>
      </li>
    {/each}
  </ul>
{/snippet}

<Panneau
  action={onmodifier && { libelle: 'Modifier', onclick: onmodifier }}
  etiquette={LIBELLES_TYPES[fiche.type]}
  couleur={COULEURS_TYPES[fiche.type]}
  titre={fiche.titre}
  {periode}
  cle={fiche.id}
  {onfermer}
>
  <header>
    {#if mentionRelecture(fiche)}
      <p class="relecture">{mentionRelecture(fiche)}</p>
    {/if}
    {#if formaterVecu(fiche)}
      <p class="vecu">{formaterVecu(fiche)}</p>
    {/if}
    {#if fiche.lieux.length}
      <ul class="lieux">
        {#each fiche.lieux as lieu (lieu.nom)}
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0113 0c0 4.9-6.5 11-6.5 11z" />
              <circle cx="12" cy="10" r="2.3" />
            </svg>
            {lieu.nom}
          </li>
        {/each}
      </ul>
    {/if}
    {#if fiche.themes.length}
      <ul class="themes">
        {#each fiche.themes as theme (theme)}<li>{libelleTheme(theme)}</li>{/each}
      </ul>
    {/if}
  </header>

  {#each fiche.images as image (image.fichier)}
    <figure>
      <img src={depot.urlMedia(image.fichier)} alt={image.legende ?? fiche.titre} loading="lazy" />
      <figcaption>
        {#if image.legende}{image.legende} ·
        {/if}<span class="credit">{image.source}, {image.licence}</span>
      </figcaption>
    </figure>
  {/each}

  <!-- eslint-disable-next-line svelte/no-at-html-tags -- my own fiches, see fiches/markdown.ts -->
  <div class="texte" onclick={clicTexte} role="presentation">{@html html}</div>

  {#each notesSur as n (n.id)}
    <MesNotes fiche={n} {depot} {graphe} {onouvrir} onmodifier={() => onmodifiernote?.(n.id)} />
  {/each}

  {#if savoir && !periodeFrise?.essentiel.length}
    {@const phrases = savoir.item.essentiel ?? (savoir.item.resume ? [savoir.item.resume] : [])}
    {#if phrases.length}
      <details class="essentiel-app">
        <summary>L'essentiel, selon l'onglet {savoir.theme.nom}</summary>
        <ul>
          {#each phrases as phrase, i (i)}<li>{phrase}</li>{/each}
        </ul>
      </details>
    {/if}
  {/if}

  {#if frise && (periodeFrise || evenementFrise)}
    {#if periodeFrise?.essentiel.length}
      <details class="essentiel-app">
        <summary>L'essentiel, selon la frise</summary>
        <ul>
          {#each periodeFrise.essentiel as phrase, i (i)}<li>{phrase}</li>{/each}
        </ul>
      </details>
    {/if}
    <ContexteEpoque
      donnees={frise}
      periode={periodeFrise}
      evenement={evenementFrise}
      {annee}
      {onouvrir}
    />
  {/if}

  <Rattachements id={fiche.id} {graphe} {onouvrir} />

  {#if relieesA.length}
    <section>
      <h3>Liée à</h3>
      {@render listeFiches(relieesA)}
    </section>
  {/if}

  <section>
    <h3>Rétroliens</h3>
    {#if citeePar.length}
      {@render listeFiches(citeePar)}
    {:else}
      <p class="vide">Aucune fiche ne cite encore celle-ci.</p>
    {/if}
  </section>

  {#if fiche.sources.length}
    <section class="sources">
      <h3>Sources</h3>
      <ul>
        {#each fiche.sources as source (source)}<li>{source}</li>{/each}
      </ul>
    </section>
  {/if}
</Panneau>

<style>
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
  .essentiel-app {
    margin-top: 1.3rem;
  }
  .essentiel-app summary {
    width: fit-content;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
    cursor: pointer;
  }
  .essentiel-app ul {
    margin: 0.55rem 0 0;
    padding-left: 1.1rem;
    display: grid;
    gap: 0.45rem;
    font-family: var(--police-titre);
    line-height: 1.5;
  }

  .pastille {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }

  .lieux,
  .themes,
  .liste-fiches,
  .sources ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .lieux li {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.88rem;
    color: var(--texte-doux);
    margin: 0.15rem 0;
  }
  .lieux svg {
    flex: none;
    width: 0.95rem;
    height: 0.95rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
  }

  .themes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.7rem;
  }
  .themes li {
    font-size: 0.75rem;
    padding: 0.15rem 0.6rem;
    border-radius: 999px;
    background: var(--accent-doux);
    color: var(--texte);
  }

  figure {
    margin: 1.2rem 0 0;
  }
  /* Artworks are never cropped: the whole image, centred, at a reasonable height. */
  figure img {
    display: block;
    max-width: 100%;
    max-height: 24rem;
    margin: 0 auto;
    border-radius: 6px;
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.18);
  }
  figcaption {
    margin-top: 0.55rem;
    text-align: center;
    font-size: 0.75rem;
    color: var(--texte-doux);
  }
  .credit {
    font-style: italic;
  }

  /* The fiche text: comfortable reading. */
  .texte {
    margin-top: 1.1rem;
    padding-top: 1rem;
    border-top: 1px solid var(--bordure);
    font-family: var(--police-titre);
    font-size: 1.06rem;
    line-height: 1.6;
  }
  .texte :global(p) {
    margin: 0 0 0.85em;
  }
  .texte :global(h2),
  .texte :global(h3) {
    margin: 1.4em 0 0.5em;
    font-family: var(--police-texte);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  .texte :global(ul),
  .texte :global(ol) {
    margin: 0 0 0.85em;
    padding-left: 1.2em;
  }
  .texte :global(li) {
    margin: 0.25em 0;
  }
  .texte :global(li::marker) {
    color: var(--accent);
  }
  .texte :global(strong) {
    font-weight: 600;
  }
  .texte :global(a) {
    color: var(--accent);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
    text-decoration-color: color-mix(in srgb, var(--accent) 40%, transparent);
  }
  .texte :global(a:hover) {
    text-decoration-color: var(--accent);
  }
  .texte :global(.lien-casse) {
    color: var(--texte-doux);
    text-decoration: line-through dotted;
  }
  .texte :global(blockquote) {
    margin: 1em 0;
    padding-left: 1em;
    border-left: 2px solid var(--accent);
    color: var(--texte-doux);
    font-style: italic;
  }

  section {
    margin-top: 1.4rem;
  }
  h3 {
    margin: 0 0 0.5rem;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }

  .liste-fiches li + li {
    margin-top: 0.3rem;
  }
  .liste-fiches button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.55rem 0.7rem;
    border: 1px solid var(--bordure);
    border-radius: 10px;
    background: var(--surface-forte);
    color: var(--texte);
    text-align: left;
    cursor: pointer;
    transition:
      background 0.15s,
      border-color 0.15s;
  }
  .liste-fiches button:hover {
    background: var(--accent-doux);
    border-color: var(--bordure-forte);
  }
  .titre-lien {
    flex: 1;
    font-family: var(--police-titre);
    font-size: 1rem;
  }
  .meta {
    font-size: 0.75rem;
    color: var(--texte-doux);
    white-space: nowrap;
  }

  .vide {
    margin: 0;
    font-size: 0.85rem;
    font-style: italic;
    color: var(--texte-doux);
  }

  .sources li {
    font-size: 0.8rem;
    color: var(--texte-doux);
    margin: 0.2rem 0;
  }
</style>
