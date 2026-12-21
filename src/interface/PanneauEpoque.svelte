<script lang="ts">
  // A period, a civilisation, a state or an event that is not one of my fiches.
  // What matters comes first: what to remember, its landmarks and rulers, what
  // existed elsewhere at the same time, my fiches. The Wikipedia introduction
  // comes last, folded, with its link.
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import { LIBELLES_TYPES, type FicheIndex } from '../fiches/modele'
  import { formaterPeriode } from '../fiches/periode'
  import { bornes, duree, surLaCarte, type VueCarte } from '../frise/contexte'
  import {
    LIBELLES_PERIODES,
    type DonneesFrise,
    type EvenementMonde,
    type PeriodeMonde,
  } from '../frise/modele'
  import { periodeNotion, type Graphe, type Notion } from '../notions/notions'
  import type { Vue } from '../onglets/adresse'
  import { FIN } from '../temps/echelle'
  import { lieuDeLEntite, type Entite } from '../territoires/territoires'
  import ContexteEpoque from './ContexteEpoque.svelte'
  import type { DepotFiches } from '../fiches/depot'
  import type { FicheIndex as FicheNotes } from '../fiches/modele'
  import MesNotes from './MesNotes.svelte'
  import Panneau from './Panneau.svelte'
  import Rattachements from './Rattachements.svelte'

  interface Props {
    notion: Notion
    periode?: PeriodeMonde
    evenement?: EvenementMonde
    /** The state on Wikidata and Wikipedia (capitals, summary). */
    entite?: Entite
    frise?: DonneesFrise
    graphe: Graphe
    /** All my fiches, to find those of this period. */
    fiches: FicheIndex[]
    annee: number
    vue: Vue
    onouvrir: (id: string) => void
    onvoircarte: (lieu: VueCarte) => void
    onvoirfrise: (id: string) => void
    onfermer: () => void
    /** Opens the editor on this notion. */
    oncompleter?: () => void
    /** My fiche of the same id, shown as "Mes notes". */
    notes?: FicheNotes
    /** My notes on this notion (`notes-sur`), shown under "Mes notes". */
    notesSur?: FicheNotes[]
    /** Opens the editor on one of those notes. */
    onmodifiernote?: (id: string) => void
    depot?: DepotFiches
  }

  let {
    notion,
    periode,
    evenement,
    entite,
    frise,
    graphe,
    fiches,
    annee,
    vue,
    onouvrir,
    onvoircarte,
    onvoirfrise,
    onfermer,
    oncompleter,
    notes,
    notesSur = [],
    onmodifiernote,
    depot,
  }: Props = $props()

  const region = $derived(frise?.regions.find((r) => r.id === (periode ?? evenement)?.region))
  const etiquette = $derived(
    [
      periode
        ? LIBELLES_PERIODES[periode.type]
        : evenement
          ? 'Événement'
          : LIBELLES_TYPES[notion.type],
      region?.nom,
    ]
      .filter(Boolean)
      .join(' · '),
  )
  const sousTitre = $derived.by(() => {
    if (periode) {
      const n = duree(periode.debut, periode.fin)
      return `${bornes(periode)} · ${periode.approx ? 'environ ' : ''}${n} an${n > 1 ? 's' : ''}`
    }
    if (evenement) return bornes(evenement)
    return periodeNotion(notion)
  })

  // Where to see it on the map.
  const lieu: VueCarte | undefined = $derived.by(() => {
    const item = periode ?? evenement
    if (item) return surLaCarte(item, frise)
    return entite ? lieuDeLEntite(entite, FIN) : undefined
  })

  // My fiches of this period: linked to it, or dated within it at one of its places.
  const mesFiches = $derived.by(() => {
    const cles = new Set([notion.id, notion.wikidata].filter(Boolean))
    const debut = periode?.debut ?? notion.debut
    const fin = periode ? (periode.fin ?? FIN) : (notion.fin ?? FIN)
    const zone = periode?.carte?.zone
    return fiches
      .filter(
        (f) =>
          f.id !== notion.id &&
          (f.relations.some((r) => cles.has(r.vers)) ||
            (zone &&
              debut !== undefined &&
              f.debut !== undefined &&
              f.debut >= debut &&
              f.debut <= fin &&
              f.lieux.some(
                (l) =>
                  l.coords &&
                  l.coords[0] >= zone[0] &&
                  l.coords[0] <= zone[2] &&
                  l.coords[1] >= zone[1] &&
                  l.coords[1] <= zone[3],
              ))),
      )
      .toSorted((a, b) => (a.debut ?? 0) - (b.debut ?? 0))
  })

  const titreArticle = (url: string) =>
    decodeURIComponent(url.split('/wiki/')[1] ?? '').replaceAll('_', ' ')
  const article = $derived(periode?.article ?? evenement?.article ?? entite?.article)
</script>

<Panneau
  action={oncompleter && { libelle: notes ? 'Modifier' : 'Compléter', onclick: oncompleter }}
  {etiquette}
  couleur={region?.couleur ?? COULEURS_TYPES[notion.type]}
  titre={periode?.nom ?? evenement?.nom ?? notion.titre}
  periode={sousTitre}
  cle={notion.id}
  {onfermer}
>
  {#if lieu || periode || evenement}
    <div class="actions">
      {#if lieu}
        <button type="button" class:principal={vue === 'frise'} onclick={() => onvoircarte(lieu)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M3.5 12h17M12 3.5c-2.6 2.4-2.6 14.6 0 17M12 3.5c2.6 2.4 2.6 14.6 0 17" />
          </svg>
          Voir sur la carte{lieu.annee !== annee
            ? ` en ${lieu.annee < 0 ? `${-lieu.annee} av. J.-C.` : lieu.annee}`
            : ''}
        </button>
      {/if}
      {#if (periode || evenement) && vue === 'carte'}
        <button type="button" class="principal" onclick={() => onvoirfrise(notion.id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h9M8 12h12M4 17.5h11" /></svg>
          Voir sur la frise
        </button>
      {/if}
    </div>
  {/if}

  {#if notes && depot}<MesNotes fiche={notes} {depot} {graphe} {onouvrir} />{/if}
  {#if depot}
    {#each notesSur as n (n.id)}
      <MesNotes fiche={n} {depot} {graphe} {onouvrir} onmodifier={() => onmodifiernote?.(n.id)} />
    {/each}
  {/if}

  {#if evenement?.resume}
    <p class="resume-evenement">{evenement.resume}</p>
  {/if}

  {#if periode?.essentiel.length}
    <section class="essentiel">
      <h3>L'essentiel</h3>
      <ul>
        {#each periode.essentiel as phrase, i (i)}<li>{phrase}</li>{/each}
      </ul>
    </section>
  {/if}

  {#if frise && (periode || evenement)}
    <ContexteEpoque donnees={frise} {periode} {evenement} {entite} {annee} {onouvrir} />
  {:else if entite?.capitales.length}
    <section>
      <h3>{entite.capitales.length > 1 ? 'Capitales' : 'Capitale'}</h3>
      <p class="capitales">{[...new Set(entite.capitales.map((c) => c.nom))].join(', ')}</p>
    </section>
  {/if}

  {#if mesFiches.length}
    <section>
      <h3>Mes fiches</h3>
      <ul class="fiches">
        {#each mesFiches as f (f.id)}
          <li>
            <button type="button" onclick={() => onouvrir(f.id)}>
              <span class="pastille" style:background={COULEURS_TYPES[f.type]}></span>
              <span class="titre-fiche">{f.titre}</span>
              <span class="meta">{formaterPeriode(f) ?? LIBELLES_TYPES[f.type]}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <Rattachements id={notion.id} {graphe} {onouvrir} sauf={['etats']} />

  {#if entite?.resume}
    <details class="wikipedia" open={!periode && !evenement}>
      <summary>Résumé Wikipédia</summary>
      {#each entite.resume.split('\n\n') as p, i (i)}<p>{p}</p>{/each}
    </details>
  {/if}

  <section class="sources">
    <h3>Sources</h3>
    {#if periode || evenement}
      <p>{frise?.sources.redaction}</p>
    {/if}
    {#if article}
      <p>
        Wikipédia :
        <a href={article} target="_blank" rel="noreferrer">{titreArticle(article)}</a>
        (CC BY-SA 4.0)
      </p>
    {/if}
    {#if notion.wikidata}
      <p>
        <a href="https://www.wikidata.org/wiki/{notion.wikidata}" target="_blank" rel="noreferrer">
          Wikidata {notion.wikidata}
        </a>
        (CC0) : capitales, souverains, repères
      </p>
    {/if}
  </section>
</Panneau>

<style>
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin: -0.2rem 0 1rem;
  }
  .actions button {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.35rem 0.75rem 0.35rem 0.6rem;
    border-radius: 999px;
    border: 1px solid var(--bordure);
    background: var(--surface-forte);
    color: var(--texte);
    font-size: 0.82rem;
    cursor: pointer;
  }
  .actions button:hover {
    border-color: var(--bordure-forte);
  }
  .actions button.principal {
    background: var(--accent-doux);
    border-color: transparent;
    color: var(--accent);
    font-weight: 600;
  }
  .actions svg {
    width: 1rem;
    height: 1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
  }

  .resume-evenement {
    margin: 0;
    font-family: var(--police-titre);
    font-size: 1.08rem;
    line-height: 1.55;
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
  section,
  details {
    margin-top: 1.3rem;
  }
  .essentiel {
    margin-top: 0;
  }
  .essentiel ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.6rem;
  }
  .essentiel li {
    position: relative;
    padding-left: 1.05rem;
    font-family: var(--police-titre);
    font-size: 1.04rem;
    line-height: 1.5;
  }
  .essentiel li::before {
    content: '';
    position: absolute;
    left: 0.1rem;
    top: 0.62em;
    width: 0.4rem;
    height: 0.4rem;
    border-radius: 50%;
    background: var(--accent);
    opacity: 0.7;
  }
  .capitales {
    margin: 0;
    font-family: var(--police-titre);
  }

  .fiches {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.25rem;
  }
  .fiches button {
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
  .fiches button:hover {
    background: var(--accent-doux);
  }
  .pastille {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .titre-fiche {
    font-family: var(--police-titre);
    font-size: 0.97rem;
  }
  .meta {
    margin-left: auto;
    font-size: 0.74rem;
    color: var(--texte-doux);
  }

  summary {
    cursor: pointer;
    width: fit-content;
  }
  .wikipedia p {
    margin: 0.5rem 0 0;
    font-family: var(--police-titre);
    font-size: 0.98rem;
    line-height: 1.55;
  }

  .sources p {
    margin: 0 0 0.3rem;
    font-size: 0.78rem;
    color: var(--texte-doux);
  }
  .sources a {
    color: inherit;
  }
</style>
