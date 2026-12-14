<script lang="ts">
  // Fiche of a territory tapped on the map: its name, its capital at the chosen
  // year and the introduction of its Wikipedia article, read offline.
  import { formaterPeriode } from '../fiches/periode'
  import type { Territoire } from '../frontieres/source'
  import { formaterAnnee } from '../temps/dates'
  import {
    cleTerritoire,
    type Capitale,
    type DonneesTerritoires,
    type Entite,
  } from '../territoires/territoires'
  import Panneau from './Panneau.svelte'

  interface Props {
    territoire: Territoire
    entite: (Entite & { id: string }) | undefined
    capitale: Capitale | undefined
    annee: number
    sources: DonneesTerritoires['sources'] | undefined
    /** French names of the map names. */
    noms: DonneesTerritoires['noms']
    onfermer: () => void
  }

  let { territoire, entite, capitale, annee, sources, noms, onfermer }: Props = $props()
  const enFrancais = (nom: string) => noms?.[nom] ?? nom

  const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
  const cle = $derived(cleTerritoire(territoire) ?? '')
  const titre = $derived(majuscule(entite?.nom ?? enFrancais(cle)))
  const periode = $derived(
    entite && formaterPeriode({ debut: entite.debut, fin: entite.fin, approx: false }),
  )
  const paragraphes = $derived(entite?.resume?.split('\n\n') ?? [])
  // A province or region under another power: its own name is worth showing.
  const region = $derived(
    territoire.nom && territoire.nom !== cle ? enFrancais(territoire.nom) : undefined,
  )
  const titreArticle = $derived(
    entite?.article &&
      decodeURIComponent(entite.article.split('/wiki/')[1] ?? '').replaceAll('_', ' '),
  )

  const PRECISIONS = {
    1: 'Frontières approximatives',
    2: 'Frontières assez précises',
    3: 'Frontières fixées par le droit international',
  }
</script>

<Panneau
  etiquette="Territoire"
  couleur="var(--accent)"
  {titre}
  {periode}
  cle={entite?.id ?? cle}
  {onfermer}
>
  <dl class="faits">
    <div>
      <dt>Capitale en {formaterAnnee(annee)}</dt>
      <dd>{capitale?.nom ?? 'inconnue'}</dd>
    </div>
    {#if region}
      <div>
        <dt>Région</dt>
        <dd>{region}</dd>
      </div>
    {/if}
    <div>
      <dt>Sur la carte</dt>
      <dd>{PRECISIONS[territoire.precision] ?? PRECISIONS[1]}</dd>
    </div>
  </dl>

  {#if paragraphes.length}
    <div class="resume">
      {#each paragraphes as p, i (i)}<p>{p}</p>{/each}
    </div>
  {:else}
    <p class="vide">Pas encore de résumé pour ce territoire.</p>
  {/if}

  {#if entite}
    <section class="sources">
      <h3>Sources</h3>
      <ul>
        {#if entite.article && sources}
          <li>
            Texte : introduction de l’article
            <a href={entite.article} target="_blank" rel="noreferrer">« {titreArticle} »</a>
            de Wikipédia, licence {sources.wikipedia.licence}.
          </li>
        {/if}
        {#if sources}
          <li>
            Capitales :
            <a href="https://www.wikidata.org/wiki/{entite.id}" target="_blank" rel="noreferrer">
              Wikidata
            </a>
            ({sources.wikidata.licence}).
          </li>
        {/if}
      </ul>
    </section>
  {/if}
</Panneau>

<style>
  .faits {
    display: grid;
    gap: 0.4rem;
    margin: 0.4rem 0 1.1rem;
    padding: 0.75rem 0.9rem;
    border: 1px solid var(--bordure);
    border-radius: 12px;
    background: var(--surface-forte);
  }
  .faits div {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    font-size: 0.88rem;
  }
  dt {
    color: var(--texte-doux);
  }
  dd {
    margin: 0;
    text-align: right;
    font-family: var(--police-titre);
    font-size: 0.98rem;
  }

  .resume p {
    margin: 0 0 0.8rem;
    font-family: var(--police-titre);
    font-size: 1.05rem;
    line-height: 1.55;
  }

  .vide {
    font-style: italic;
    color: var(--texte-doux);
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
  .sources ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .sources li {
    margin: 0.25rem 0;
    font-size: 0.8rem;
    color: var(--texte-doux);
  }
  .sources a {
    color: var(--accent);
  }
</style>
