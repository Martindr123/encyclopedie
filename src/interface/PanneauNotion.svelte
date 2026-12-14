<script lang="ts">
  // A notion without a fiche of my own (a state imported from Wikidata, for
  // example): its dates and its links to other notions.
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import { LIBELLES_TYPES } from '../fiches/modele'
  import { formaterPeriode } from '../fiches/periode'
  import type { Graphe, Notion } from '../notions/notions'
  import Panneau from './Panneau.svelte'
  import Rattachements from './Rattachements.svelte'

  interface Props {
    notion: Notion
    graphe: Graphe
    onouvrir: (id: string) => void
    onfermer: () => void
  }

  let { notion, graphe, onouvrir, onfermer }: Props = $props()

  const periode = $derived(
    formaterPeriode({ debut: notion.debut, fin: notion.fin, approx: !!notion.approx }),
  )
</script>

<Panneau
  etiquette={LIBELLES_TYPES[notion.type]}
  couleur={COULEURS_TYPES[notion.type]}
  titre={notion.titre}
  {periode}
  cle={notion.id}
  {onfermer}
>
  <Rattachements id={notion.id} {graphe} {onouvrir} />

  {#if notion.wikidata}
    <section class="sources">
      <h3>Source</h3>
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
