<script lang="ts">
  // A notion without a fiche of my own (a state imported from Wikidata, for
  // example): its dates and its links to other notions.
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import { LIBELLES_TYPES } from '../fiches/modele'
  import { periodeNotion, type Graphe, type Notion } from '../notions/notions'
  import type { Entite } from '../territoires/territoires'
  import Panneau from './Panneau.svelte'
  import Rattachements from './Rattachements.svelte'

  interface Props {
    notion: Notion
    /** For a state: its Wikidata and Wikipedia data (capitals, summary). */
    entite?: Entite
    graphe: Graphe
    onouvrir: (id: string) => void
    onfermer: () => void
  }

  let { notion, entite, graphe, onouvrir, onfermer }: Props = $props()

  const periode = $derived(periodeNotion(notion))
  const capitales = $derived([...new Set(entite?.capitales.map((c) => c.nom) ?? [])])
</script>

<Panneau
  etiquette={LIBELLES_TYPES[notion.type]}
  couleur={COULEURS_TYPES[notion.type]}
  titre={notion.titre}
  {periode}
  cle={notion.id}
  {onfermer}
>
  {#if capitales.length}
    <p class="capitales">
      {capitales.length > 1 ? 'Capitales' : 'Capitale'} : {capitales.join(', ')}
    </p>
  {/if}
  {#if entite?.resume}
    <div class="resume">
      {#each entite.resume.split('\n\n') as p, i (i)}<p>{p}</p>{/each}
    </div>
  {/if}

  <Rattachements id={notion.id} {graphe} {onouvrir} />

  {#if notion.wikidata}
    <section class="sources">
      <h3>Sources</h3>
      {#if entite?.article}
        <p>
          Résumé : Wikipédia,
          <a href={entite.article} target="_blank" rel="noreferrer">article en français</a>
          (CC BY-SA 4.0)
        </p>
      {/if}
      <p>
        <a href="https://www.wikidata.org/wiki/{notion.wikidata}" target="_blank" rel="noreferrer">
          Wikidata {notion.wikidata}
        </a>
        (CC0)
      </p>
    </section>
  {/if}
</Panneau>

<style>
  .capitales {
    margin: 0;
    font-size: 0.88rem;
    color: var(--texte-doux);
  }
  .resume p {
    margin: 0.8rem 0 0;
    font-family: var(--police-titre);
    font-size: 1.02rem;
    line-height: 1.6;
  }
  .sources {
    margin-top: 1.4rem;
    font-size: 0.8rem;
    color: var(--texte-doux);
  }
  .sources h3 {
    margin: 0 0 0.4rem;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  .sources p {
    margin: 0;
  }
  .sources a {
    color: inherit;
  }
</style>
