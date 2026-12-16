<script lang="ts">
  // A country's fiche: its timeline, the most recent at the top. Scrolling down
  // goes back in time, through the states that held its capital. Each period
  // has its capital, what to remember about it (from the world timeline), my
  // fiches that belong to it, and the Wikipedia summary of its state (folded).
  // The period of the chosen year is highlighted; a state's name opens it.
  import { tick } from 'svelte'
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import type { DonneesFrise } from '../frise/modele'
  import type { Pays, Ville } from '../monde/monde'
  import type { Graphe, Notion } from '../notions/notions'
  import { periodeA, type PeriodeFrise } from '../pays/frise'
  import { formaterAnnee } from '../temps/dates'
  import { FIN } from '../temps/echelle'
  import { capitaleA } from '../territoires/territoires'
  import Panneau from './Panneau.svelte'
  import Rattachements from './Rattachements.svelte'

  interface Props {
    pays: Pays
    /** Its main cities, the largest first (also shown on the map). */
    villes?: Ville[]
    frise: PeriodeFrise[]
    /** My fiches located in the country or hung on one of its states. */
    fiches: Notion[]
    /** The chosen year: its period is highlighted. */
    annee: number
    /** What was tapped on the map, when it differs from the country's own state. */
    ici?: { id?: string; titre: string; capitale?: string }
    graphe: Graphe
    /** The world timeline, for what to remember about each state. */
    monde?: DonneesFrise
    onouvrir: (id: string) => void
    /** Shows the map at a year (History tab). */
    onvoir: (annee: number) => void
    onfermer: () => void
  }

  let {
    pays,
    villes = [],
    frise,
    fiches,
    annee,
    ici,
    graphe,
    monde,
    onouvrir,
    onvoir,
    onfermer,
  }: Props = $props()

  // "1,4 M", "850 k": the size of a city at a glance.
  const habitants = new Intl.NumberFormat('fr-FR', {
    notation: 'compact',
    maximumSignificantDigits: 2,
  })

  /** The timeline's period for a state of the country, by its Wikidata id. */
  const periodeMonde = (qid: string | undefined) =>
    qid ? monde?.periodes.find((p) => p.wikidata === qid) : undefined
  const notionDe = (qid: string | undefined) => (qid ? graphe.trouver(qid) : undefined)
  const notionIci = $derived(notionDe(ici?.id))

  const active = $derived(periodeA(frise, annee))
  const recentes = $derived(frise.toReversed())
  const notionPays = $derived(pays.wikidata ? graphe.trouver(pays.wikidata) : undefined)

  const fichesDe = (p: PeriodeFrise) =>
    fiches
      .filter(
        (f) => f.debut !== undefined && f.debut >= p.debut && (p.fin === null || f.debut <= p.fin),
      )
      .toSorted((a, b) => b.debut! - a.debut!)
  const sansDate = $derived(fiches.filter((f) => f.debut === undefined))

  function capitaleDe(p: PeriodeFrise) {
    if (!p.entite) return undefined
    const dans = p === active ? annee : (p.fin ?? FIN)
    return capitaleA(p.entite, dans)
  }

  const bornes = (p: PeriodeFrise) =>
    p.fin === null
      ? `depuis ${formaterAnnee(p.debut)}`
      : `${formaterAnnee(p.debut)} – ${formaterAnnee(p.fin)}`

  // Bring the highlighted period into view when the panel opens (the present,
  // at the top, is already in view).
  let liste: HTMLOListElement | undefined = $state()
  $effect(() => {
    void pays.iso
    if (active === recentes[0]) return
    void tick().then(() =>
      liste?.querySelector('.active')?.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
  })

  const titreArticle = (url: string) =>
    decodeURIComponent(url.split('/wiki/')[1] ?? '').replaceAll('_', ' ')
</script>

<Panneau
  etiquette="Pays"
  couleur="var(--accent)"
  titre={pays.nom}
  periode="Capitale : {pays.capitale.nom} · {pays.continent}"
  cle={pays.iso}
  {onfermer}
>
  <!-- What the map draws there, unless the timeline knows better (a colony the
       map draws in the colours of its ruling state). -->
  {#if ici && ici.id !== active?.entite?.id && !active?.statut}
    <p class="ici">
      En {formaterAnnee(annee)}, ici :
      {#if notionIci}
        <button type="button" class="lien-ici" onclick={() => onouvrir(notionIci.id)}>
          {ici.titre}
        </button>
      {:else}
        <strong>{ici.titre}</strong>
      {/if}
      {#if ici.capitale}<span class="ici-capitale">(capitale : {ici.capitale})</span>{/if}
    </p>
  {/if}

  {#if villes.length}
    <section class="villes">
      <h3>Grandes villes</h3>
      <ul>
        {#each villes as v (v.nom + v.coords.join())}
          <li>{v.nom} <span class="habitants">{habitants.format(v.population)}</span></li>
        {/each}
      </ul>
    </section>
  {/if}

  <h3 class="titre-frise">Son histoire, du plus récent au plus ancien</h3>
  <ol class="frise" bind:this={liste}>
    {#each recentes as p (p.debut)}
      {@const capitale = capitaleDe(p)}
      {@const notion = notionDe(p.entite?.id)}
      {@const essentiel = periodeMonde(p.entite?.id)?.essentiel}
      {@const dedans = fichesDe(p)}
      {@const paragraphes = p.entite?.resume?.split('\n\n') ?? []}
      {@const suite = p.statut ? paragraphes.slice(1) : paragraphes}
      <li class="periode" class:active={p === active} class:vide={!p.entite && !p.cle}>
        <span class="jalon" aria-hidden="true"></span>
        <p class="dates">{bornes(p)}</p>
        <h4>
          {#if notion}
            <button type="button" class="titre-etat" onclick={() => onouvrir(notion.id)}>
              {p.titre}
            </button>
          {:else}
            {p.titre}
          {/if}
        </h4>
        {#if p.statut}
          <p class="statut">{p.statut}</p>
        {:else if p.gouverneDepuis}
          <p class="statut">Territoire gouverné depuis {p.gouverneDepuis}, hors du pays actuel</p>
        {/if}
        {#if capitale && !p.gouverneDepuis}<p class="capitale">Capitale : {capitale.nom}</p>{/if}
        {#if p.statut && paragraphes.length}
          <!-- A period written by hand: its article tells this territory's own
               history then, so its first paragraph is shown open. -->
          <p class="raconte">{paragraphes[0]}</p>
        {/if}
        {#if essentiel?.length}
          <ul class="essentiel">
            {#each essentiel as phrase, i (i)}<li>{phrase}</li>{/each}
          </ul>
        {/if}

        {#if dedans.length}
          <ul class="fiches">
            {#each dedans as f (f.id)}
              <li>
                <button type="button" onclick={() => onouvrir(f.id)}>
                  <span class="pastille" style:background={COULEURS_TYPES[f.type]}></span>
                  <span class="annee-fiche">{formaterAnnee(f.debut!)}</span>
                  <span class="titre-fiche">{f.titre}</span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}

        <div class="actions">
          {#if p.entite?.resume}
            <details>
              <summary>
                {!suite.length
                  ? 'Source'
                  : p.statut
                    ? 'Suite du résumé Wikipédia'
                    : 'Résumé Wikipédia'}
              </summary>
              {#each suite as paragraphe, i (i)}<p>{paragraphe}</p>{/each}
              {#if p.entite.article}
                <p class="source">
                  Wikipédia,
                  <a href={p.entite.article} target="_blank" rel="noreferrer">
                    {titreArticle(p.entite.article)}
                  </a>
                  (CC BY-SA 4.0)
                </p>
              {/if}
            </details>
          {/if}
          {#if p !== active}
            <button type="button" class="voir" onclick={() => onvoir(p.fin ?? FIN)}>
              Voir sur la carte
            </button>
          {/if}
        </div>
      </li>
    {/each}
  </ol>

  {#if sansDate.length}
    <section class="sans-date">
      <h3>Autres fiches</h3>
      <ul class="fiches">
        {#each sansDate as f (f.id)}
          <li>
            <button type="button" onclick={() => onouvrir(f.id)}>
              <span class="pastille" style:background={COULEURS_TYPES[f.type]}></span>
              <span class="titre-fiche">{f.titre}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if notionPays}
    <Rattachements id={notionPays.id} {graphe} {onouvrir} sauf={['successeur-de', 'etats']} />
  {/if}

  <section class="sources">
    <h3>Sources</h3>
    <p>
      Frise : les colonies, protectorats, mandats et républiques soviétiques sont écrits pour l'app,
      avec leurs dates et leur article de
      <a href="https://fr.wikipedia.org/" target="_blank" rel="noreferrer">Wikipédia</a>
      (CC BY-SA 4.0) ; les autres périodes sont les États qui ont tenu la capitale actuelle sur les cartes
      de
      <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noreferrer">
        historical-basemaps
      </a>
      (GPL-3.0), reliés à
      <a href="https://www.wikidata.org/" target="_blank" rel="noreferrer">Wikidata</a>
      (CC0). Pays, capitale et grandes villes actuels (population de l'agglomération) :
      <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
      (domaine public).
    </p>
  </section>
</Panneau>

<style>
  .villes {
    margin: 0 0 1.2rem;
  }
  .villes h3 {
    margin-bottom: 0.4rem;
  }
  .villes ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 0.9rem;
    margin: 0;
    padding: 0;
    list-style: none;
    font-family: var(--police-titre);
    font-size: 0.98rem;
  }
  .habitants {
    font-family: var(--police-texte);
    font-size: 0.75rem;
    color: var(--texte-doux);
  }
  .ici {
    margin: 0 0 1rem;
    padding: 0.6rem 0.8rem;
    border-radius: 10px;
    background: var(--accent-doux);
    font-size: 0.9rem;
  }
  .ici strong {
    font-family: var(--police-titre);
    font-size: 1.02rem;
  }
  .ici-capitale {
    color: var(--texte-doux);
  }
  .lien-ici,
  .titre-etat {
    padding: 0;
    color: inherit;
    background: none;
    border: none;
    border-bottom: 1px dotted var(--bordure-forte);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .lien-ici {
    font-family: var(--police-titre);
    font-size: 1.02rem;
    font-weight: 600;
  }
  .lien-ici:hover,
  .titre-etat:hover {
    color: var(--accent);
  }
  .statut {
    margin: 0.1rem 0 0;
    font-size: 0.82rem;
    color: var(--accent);
  }
  .raconte {
    margin: 0.45rem 0 0;
    font-family: var(--police-titre);
    font-size: 0.98rem;
    line-height: 1.5;
  }
  .essentiel {
    margin: 0.4rem 0 0;
    padding-left: 1rem;
    display: grid;
    gap: 0.3rem;
    font-family: var(--police-titre);
    font-size: 0.95rem;
    line-height: 1.45;
  }
  .essentiel li::marker {
    color: var(--accent);
  }

  h3 {
    margin: 0 0 0.6rem;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }

  /* The timeline: a thin rail on the left, one milestone per period. */
  .frise {
    position: relative;
    margin: 0;
    padding: 0 0 0 1.4rem;
    list-style: none;
  }
  .frise::before {
    content: '';
    position: absolute;
    left: 0.38rem;
    top: 0.5rem;
    bottom: 0.5rem;
    width: 2px;
    border-radius: 2px;
    background: linear-gradient(var(--accent), var(--bordure-forte));
    opacity: 0.55;
  }

  .periode {
    position: relative;
    padding: 0.2rem 0 1.1rem;
  }
  .jalon {
    position: absolute;
    left: -1.32rem;
    top: 0.45rem;
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
    background: var(--surface-forte);
    border: 2px solid var(--accent);
    box-sizing: border-box;
  }
  .active .jalon {
    background: var(--accent);
    box-shadow: 0 0 0 4px var(--accent-doux);
  }
  .vide .jalon {
    border-color: var(--bordure-forte);
  }

  .dates {
    margin: 0;
    font-size: 0.76rem;
    font-variant-numeric: tabular-nums;
    color: var(--texte-doux);
  }
  .active .dates {
    color: var(--accent);
    font-weight: 600;
  }
  h4 {
    margin: 0.1rem 0 0;
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 1.15rem;
    line-height: 1.25;
  }
  .vide h4 {
    font-size: 0.95rem;
    font-style: italic;
    color: var(--texte-doux);
  }
  .capitale {
    margin: 0.1rem 0 0;
    font-size: 0.82rem;
    color: var(--texte-doux);
  }

  .fiches {
    margin: 0.45rem 0 0;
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
    font: inherit;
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
  .annee-fiche {
    font-size: 0.74rem;
    font-variant-numeric: tabular-nums;
    color: var(--texte-doux);
  }
  .titre-fiche {
    font-family: var(--police-titre);
    font-size: 0.97rem;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.3rem 0.8rem;
    margin-top: 0.35rem;
  }
  details {
    flex-basis: 100%;
    font-size: 0.9rem;
  }
  summary {
    width: fit-content;
    font-size: 0.8rem;
    color: var(--accent);
    cursor: pointer;
  }
  details p {
    margin: 0.5rem 0 0;
    font-family: var(--police-titre);
    font-size: 0.98rem;
    line-height: 1.55;
  }
  details .source {
    font-family: var(--police-texte);
    font-size: 0.74rem;
    color: var(--texte-doux);
  }
  .source a,
  .sources a {
    color: inherit;
  }
  .voir {
    padding: 0;
    font-size: 0.8rem;
    color: var(--texte-doux);
    background: none;
    border: none;
    border-bottom: 1px dotted var(--bordure-forte);
    cursor: pointer;
  }
  .voir:hover {
    color: var(--texte);
  }

  .sans-date,
  .sources {
    margin-top: 1.4rem;
  }
  .sources p {
    margin: 0;
    font-size: 0.78rem;
    color: var(--texte-doux);
  }
</style>
