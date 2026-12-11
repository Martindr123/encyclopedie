<script lang="ts">
  // Reading panel for one fiche: header, images, text, links and backlinks.
  // A side panel on wide screens, a bottom sheet on phones.
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import type { DepotFiches } from '../fiches/depot'
  import { liensSortants } from '../fiches/liens'
  import { rendreMarkdown } from '../fiches/markdown'
  import { LIBELLES_TYPES, libelleTheme, type Fiche } from '../fiches/modele'
  import { formaterPeriode } from '../fiches/periode'

  interface Props {
    fiche: Fiche
    depot: DepotFiches
    onouvrir: (id: string) => void
    onfermer: () => void
  }

  let { fiche, depot, onouvrir, onfermer }: Props = $props()

  const html = $derived(rendreMarkdown(fiche.corps, (id) => depot.parId.get(id)?.titre))
  const periode = $derived(formaterPeriode(fiche))
  const relieesA = $derived(
    liensSortants(fiche)
      .map((id) => depot.parId.get(id))
      .filter((f): f is Fiche => !!f),
  )
  const citeePar = $derived(
    (depot.retroliens.get(fiche.id) ?? [])
      .map((id) => depot.parId.get(id))
      .filter((f): f is Fiche => !!f),
  )

  let defilement: HTMLElement | undefined = $state()
  // Back to the top when another fiche opens.
  $effect(() => {
    void fiche.id
    defilement?.scrollTo({ top: 0 })
  })

  // Links inside the Markdown text open fiches in the app.
  function clicTexte(e: MouseEvent) {
    const lien = (e.target as Element).closest<HTMLElement>('a.lien-fiche')
    if (!lien?.dataset.fiche) return
    e.preventDefault()
    onouvrir(lien.dataset.fiche)
  }
</script>

{#snippet listeFiches(fiches: Fiche[])}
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

<aside class="panneau" aria-label="Fiche : {fiche.titre}">
  <div class="poignee" aria-hidden="true"></div>
  <div class="defilement" bind:this={defilement}>
    <header>
      <div class="ligne-haut">
        <span class="type" style:--couleur={COULEURS_TYPES[fiche.type]}>
          <span class="pastille"></span>
          {LIBELLES_TYPES[fiche.type]}
        </span>
        <button class="fermer" type="button" onclick={onfermer} aria-label="Fermer la fiche">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <h2>{fiche.titre}</h2>
      {#if periode}<p class="periode">{periode}</p>{/if}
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

    <!-- eslint-disable-next-line svelte/no-at-html-tags -- my own fiches, see fiches/markdown.ts -->
    <div class="texte" onclick={clicTexte} role="presentation">{@html html}</div>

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
  </div>
</aside>

<style>
  .panneau {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    right: 1rem;
    bottom: max(1rem, env(safe-area-inset-bottom));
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

  .type {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.72rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  .type .pastille {
    background: var(--couleur);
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
