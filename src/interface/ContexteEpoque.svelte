<script lang="ts">
  // Around a period or an event: its capitals, its landmarks, its rulers, and
  // what existed elsewhere in the world at the same time. Shown in the panel of
  // a period, and under my own fiche when it is about a period of the timeline.
  import { ailleurs, anneeDans, bornes, reperesDe } from '../frise/contexte'
  import { periodesA } from '../frise/disposition'
  import type { DonneesFrise, EvenementMonde, PeriodeMonde } from '../frise/modele'
  import { formaterAnnee } from '../temps/dates'
  import type { Entite } from '../territoires/territoires'

  interface Props {
    donnees: DonneesFrise
    periode?: PeriodeMonde
    evenement?: EvenementMonde
    /** The state on Wikidata, for its capitals when the timeline has none. */
    entite?: Entite
    /** The chosen year. */
    annee: number
    onouvrir: (id: string) => void
  }

  let { donnees, periode, evenement, entite, annee, onouvrir }: Props = $props()

  const REPERES_VISIBLES = 8

  const capitales = $derived.by(() => {
    const liste = periode?.capitales?.length ? periode.capitales : (entite?.capitales ?? [])
    // Only during the period (Wikidata gives Rome's Constantinople until 1453),
    // and one line per city, even when it was the capital several times.
    const debut = periode?.debut ?? -Infinity
    const fin = periode?.fin ?? Infinity
    const pendant = liste.filter(
      (c) => (c.debut === undefined || c.debut < fin) && (c.fin === undefined || c.fin > debut),
    )
    return pendant
      .filter((c, i) => pendant.findIndex((d) => d.nom === c.nom) === i)
      .toSorted((a, b) => (a.debut ?? 0) - (b.debut ?? 0))
  })

  const reperes = $derived(periode ? reperesDe(periode, donnees) : [])
  let tousLesReperes = $state(false)
  $effect(() => {
    void periode?.id
    tousLesReperes = false
  })

  /** The year to look around: the chosen one if inside, else its height. */
  const moment = $derived(periode ? anneeDans(periode, annee) : (evenement?.debut ?? annee))
  const region = $derived(donnees.regions.find((r) => r.id === (periode ?? evenement)?.region))
  const autour = $derived(ailleurs(donnees, moment, region?.id))
  // For an event: the periods of its own region at that date.
  const dansSaRegion = $derived(
    evenement
      ? periodesA(
          donnees.periodes.filter((p) => p.region === evenement.region && p.niveau <= 2),
          evenement.debut,
        )
      : [],
  )

  const bornesCapitale = (c: { debut?: number; fin?: number }) =>
    c.debut !== undefined || c.fin !== undefined
      ? ` (${c.debut !== undefined ? formaterAnnee(c.debut) : '…'} – ${c.fin !== undefined ? formaterAnnee(c.fin) : '…'})`
      : ''
</script>

{#if capitales.length}
  <section>
    <h3>{capitales.length > 1 ? 'Capitales' : 'Capitale'}</h3>
    <p class="capitales">
      {#each capitales as c, i (c.nom)}{i ? ', ' : ''}<span class="capitale">{c.nom}</span><span
          class="dates-capitale"
        >
          {bornesCapitale(c)}
        </span>{/each}
    </p>
  </section>
{/if}

{#if dansSaRegion.length}
  <section>
    <h3>À cette date, dans la région</h3>
    <ul class="liens">
      {#each dansSaRegion as p (p.id)}
        <li>
          <button type="button" style:--couleur={region?.couleur} onclick={() => onouvrir(p.id)}>
            <span class="point"></span>
            <span class="titre">{p.nom}</span>
            <span class="meta">{bornes(p)}</span>
          </button>
        </li>
      {/each}
    </ul>
  </section>
{/if}

{#if reperes.length}
  <section>
    <h3>Repères</h3>
    <ol class="reperes">
      {#each tousLesReperes ? reperes : reperes.slice(0, REPERES_VISIBLES) as r (r.nom + r.annee)}
        <li>
          <span class="date">{bornes({ debut: r.annee, fin: r.fin })}</span>
          {#if r.id}
            <button type="button" class="repere" onclick={() => onouvrir(r.id!)}>{r.nom}</button>
          {:else}
            <span class="repere">{r.nom}</span>
          {/if}
        </li>
      {/each}
    </ol>
    {#if reperes.length > REPERES_VISIBLES}
      <button type="button" class="plus" onclick={() => (tousLesReperes = !tousLesReperes)}>
        {tousLesReperes ? 'Moins de repères' : `Voir les ${reperes.length} repères`}
      </button>
    {/if}
  </section>
{/if}

{#if periode?.souverains?.length}
  <details class="souverains">
    <summary>
      {periode.type === 'etat' ? 'Souverains et chefs d’État' : 'Souverains'}
      <span class="nombre">{periode.souverains.length}</span>
    </summary>
    <ol>
      {#each periode.souverains as s, i (i)}
        <li>
          <span class="date">{bornes({ debut: s.debut, fin: s.fin ?? undefined })}</span>
          <span>{s.nom}</span>
        </li>
      {/each}
    </ol>
  </details>
{/if}

{#if autour.length}
  <section>
    <h3>Ailleurs, en {formaterAnnee(moment)}</h3>
    <ul class="liens">
      {#each autour as a (a.periode.id)}
        <li>
          <button
            type="button"
            style:--couleur={a.region.couleur}
            onclick={() => onouvrir(a.periode.id)}
          >
            <span class="point"></span>
            <span class="titre">{a.periode.nom}</span>
            <span class="meta">{a.region.nom}</span>
          </button>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  section,
  details {
    margin-top: 1.3rem;
  }
  h3,
  summary {
    margin: 0 0 0.55rem;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  summary {
    cursor: pointer;
    width: fit-content;
  }
  .nombre {
    margin-left: 0.3rem;
    padding: 0 0.4rem;
    border-radius: 999px;
    background: var(--accent-doux);
    color: var(--accent);
    letter-spacing: 0;
  }

  .capitales {
    margin: 0;
    font-family: var(--police-titre);
    font-size: 1.02rem;
  }
  .dates-capitale {
    font-family: var(--police-texte);
    font-size: 0.78rem;
    color: var(--texte-doux);
  }

  .reperes,
  .souverains ol {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.3rem;
  }
  .reperes li,
  .souverains li {
    display: grid;
    grid-template-columns: 5.6rem 1fr;
    gap: 0.6rem;
    align-items: baseline;
  }
  .date {
    font-size: 0.76rem;
    font-variant-numeric: tabular-nums;
    color: var(--texte-doux);
    text-align: right;
  }
  .repere {
    font-family: var(--police-titre);
    font-size: 0.98rem;
    line-height: 1.3;
  }
  button.repere {
    padding: 0;
    text-align: left;
    color: inherit;
    background: none;
    border: none;
    border-bottom: 1px dotted var(--bordure-forte);
    cursor: pointer;
    width: fit-content;
  }
  button.repere:hover {
    color: var(--accent);
  }
  .plus {
    margin-top: 0.45rem;
    padding: 0;
    font-size: 0.8rem;
    color: var(--accent);
    background: none;
    border: none;
    cursor: pointer;
  }
  .souverains li {
    font-size: 0.9rem;
  }

  .liens {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.25rem;
  }
  .liens button {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    padding: 0.4rem 0.6rem;
    text-align: left;
    color: inherit;
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 9px;
    cursor: pointer;
  }
  .liens button:hover {
    background: color-mix(in srgb, var(--couleur) 14%, var(--surface-forte));
  }
  .point {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--couleur);
  }
  .titre {
    font-family: var(--police-titre);
    font-size: 0.97rem;
  }
  .meta {
    margin-left: auto;
    font-size: 0.74rem;
    color: var(--texte-doux);
    white-space: nowrap;
  }
</style>
