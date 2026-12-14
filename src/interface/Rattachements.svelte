<script lang="ts">
  // The typed links of a notion, both ways: the timelines it belongs to
  // (states, movements…) and the notions that belong to its own timeline.
  // A link to a notion not written yet is shown as "à créer".
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import { LIBELLES_TYPES } from '../fiches/modele'
  import { formaterPeriode } from '../fiches/periode'
  import type { Graphe, Notion } from '../notions/notions'
  import { RELATIONS, TYPES_RELATIONS } from '../notions/relations'

  interface Props {
    id: string
    graphe: Graphe
    onouvrir: (id: string) => void
    /** Relation types not to list (shown elsewhere, e.g. successions in a timeline). */
    sauf?: string[]
  }

  let { id, graphe, onouvrir, sauf = [] }: Props = $props()

  const groupes = $derived.by(() => {
    const sortants = graphe.sortants(id)
    const entrants = graphe.entrants(id)
    return TYPES_RELATIONS.filter((t) => !sauf.includes(t)).flatMap((type) => {
      const vers = sortants.filter((l) => l.type === type)
      const depuis = entrants.filter((l) => l.type === type)
      const liste = []
      if (vers.length) {
        liste.push({
          cle: `${type}>`,
          titre: vers.length > 1 ? RELATIONS[type].libelles : RELATIONS[type].libelle,
          elements: vers.map((l) => ({ id: l.id, notion: l.notion })),
        })
      }
      if (depuis.length) {
        liste.push({
          cle: `${type}<`,
          titre: RELATIONS[type].inverse,
          elements: depuis
            .toSorted((a, b) => (a.notion.debut ?? 0) - (b.notion.debut ?? 0))
            .map((l) => ({ id: l.notion.id, notion: l.notion as Notion | undefined })),
        })
      }
      return liste
    })
  })
</script>

{#each groupes as g (g.cle)}
  <section>
    <h3>{g.titre}</h3>
    <ul>
      {#each g.elements as e (e.id)}
        <li>
          {#if e.notion}
            <button type="button" onclick={() => onouvrir(e.notion!.id)}>
              <span class="pastille" style:background={COULEURS_TYPES[e.notion.type]}></span>
              <span class="titre">{e.notion.titre}</span>
              <span class="meta">
                {formaterPeriode({
                  debut: e.notion.debut,
                  fin: e.notion.fin,
                  approx: !!e.notion.approx,
                }) ?? LIBELLES_TYPES[e.notion.type]}
              </span>
            </button>
          {:else}
            <span class="a-creer" title="Aucune fiche ne porte encore cet identifiant">
              <span class="pastille"></span>
              <span class="titre">{e.id}</span>
              <span class="meta">à créer</span>
            </span>
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/each}

<style>
  /* Same look as the fiche panel's lists of links. */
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
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li + li {
    margin-top: 0.3rem;
  }
  button,
  .a-creer {
    width: 100%;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.55rem 0.7rem;
    border: 1px solid var(--bordure);
    border-radius: 10px;
    background: var(--surface-forte);
    color: var(--texte);
    text-align: left;
    font: inherit;
  }
  button {
    cursor: pointer;
    transition:
      background 0.15s,
      border-color 0.15s;
  }
  button:hover {
    background: var(--accent-doux);
    border-color: var(--bordure-forte);
  }
  .a-creer {
    border-style: dashed;
    background: none;
  }
  .pastille {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }
  .a-creer .pastille {
    border: 1px dashed var(--texte-doux);
    box-sizing: border-box;
  }
  .titre {
    flex: 1;
    font-family: var(--police-titre);
    font-size: 1rem;
  }
  .a-creer .titre {
    font-style: italic;
    color: var(--texte-doux);
  }
  .meta {
    font-size: 0.75rem;
    color: var(--texte-doux);
    white-space: nowrap;
  }
</style>
