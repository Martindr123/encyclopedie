<script lang="ts">
  // A writer, a thinker, a work, a movement or an event of a theme tab
  // (Littérature, Philosophie et théologie). What matters comes first: what to
  // remember and the main works; then where and when it lived (birth, death,
  // the history of the time, the contemporaries), my fiches and links; the
  // Wikipedia introduction comes last, folded, with its link.
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import { bornes, type VueCarte } from '../frise/contexte'
  import type { Graphe } from '../notions/notions'
  import type { Vue } from '../onglets/onglets'
  import { formaterAnnee } from '../temps/dates'
  import { FIN } from '../temps/echelle'
  import {
    age,
    anneeSurLaCarte,
    dates,
    contemporains,
    coordsDe,
    roleDe,
    type DonneesTheme,
    type ItemTheme,
    type LieuHistorique,
  } from '../themes/modele'
  import type { DepotFiches } from '../fiches/depot'
  import type { FicheIndex as FicheNotes } from '../fiches/modele'
  import MesNotes from './MesNotes.svelte'
  import Panneau from './Panneau.svelte'
  import Rattachements from './Rattachements.svelte'

  interface Props {
    item: ItemTheme
    theme: DonneesTheme
    graphe: Graphe
    vue: Vue
    /** The Wikipedia introduction, loaded when the panel opens. */
    resume?: string
    /**
     * Where its place lay in history: the territory on the borders map of the
     * time (at birth, or when the work was written), and today's country.
     */
    histoire?: LieuHistorique[]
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
    item,
    theme,
    graphe,
    vue,
    resume,
    histoire = [],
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

  const parId = $derived(new Map(theme.items.map((i) => [i.id, i])))
  const couloir = $derived(theme.couloirs.find((c) => c.id === item.couloir))
  const auteur = $derived(item.auteur ? parId.get(item.auteur) : undefined)

  const etiquette = $derived([roleDe(item, theme), couloir?.nom].filter(Boolean).join(' · '))
  const sousTitre = $derived.by(() => {
    const a = age(item, FIN)
    return a ? `${dates(item)} · ${item.approx ? 'environ ' : ''}${a} ans` : dates(item)
  })

  // Where and when to see it on the map.
  const lieu: VueCarte | undefined = $derived.by(() => {
    const coords = coordsDe(item)
    return coords ? { annee: anneeSurLaCarte(item, FIN), coords } : undefined
  })

  const autres = $derived(contemporains(item, theme))
  const oeuvresOuvrables = $derived((item.oeuvres ?? []).flatMap((o) => (o.id ? [o.id] : [])))

  const naissance = $derived(item.naissance?.lieu && item.sorte === 'personne' && item.naissance)
  const mort = $derived(item.mort?.lieu && item.sorte === 'personne' && item.mort)

  const titreArticle = (url: string) =>
    decodeURIComponent(url.split('/wiki/')[1] ?? '').replaceAll('_', ' ')
  const anneeOeuvre = (o: { annee: number; fin?: number; approx?: boolean }) =>
    bornes({ debut: o.annee, fin: o.fin, approx: o.approx })
</script>

<Panneau
  action={oncompleter && { libelle: notes ? 'Modifier' : 'Compléter', onclick: oncompleter }}
  {etiquette}
  couleur={couloir?.couleur ?? COULEURS_TYPES.personne}
  titre={item.nom}
  periode={sousTitre}
  cle={item.id}
  {onfermer}
>
  <div class="actions">
    {#if lieu}
      <button type="button" class:principal={vue === 'frise'} onclick={() => onvoircarte(lieu)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17M12 3.5c-2.6 2.4-2.6 14.6 0 17M12 3.5c2.6 2.4 2.6 14.6 0 17" />
        </svg>
        Voir sur la carte
      </button>
    {/if}
    {#if vue === 'carte'}
      <button type="button" class="principal" onclick={() => onvoirfrise(item.id)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h9M8 12h12M4 17.5h11" /></svg>
        Voir sur la frise
      </button>
    {/if}
  </div>

  {#if notes && depot}<MesNotes fiche={notes} {depot} {graphe} {onouvrir} />{/if}
  {#if depot}
    {#each notesSur as n (n.id)}
      <MesNotes fiche={n} {depot} {graphe} {onouvrir} onmodifier={() => onmodifiernote?.(n.id)} />
    {/each}
  {/if}

  {#if auteur}
    <p class="auteur">
      {item.sorte === 'oeuvre' ? 'De' : 'Par'}
      <button type="button" onclick={() => onouvrir(auteur.id)}>{auteur.nom}</button>
    </p>
  {/if}

  {#if item.resume}
    <p class="resume-oeuvre">{item.resume}</p>
  {/if}

  {#if item.essentiel?.length}
    <section class="essentiel">
      <h3>L'essentiel</h3>
      <ul>
        {#each item.essentiel as phrase, i (i)}<li>{phrase}</li>{/each}
      </ul>
    </section>
  {/if}

  {#if item.oeuvres?.length}
    <section>
      <h3>Œuvres principales</h3>
      <ul class="oeuvres">
        {#each item.oeuvres as o, i (i)}
          <li>
            {#if o.id && parId.has(o.id)}
              <button type="button" class="ouvrable" onclick={() => onouvrir(o.id!)}>
                <span class="titre-oeuvre">{o.titre}</span>
                <span class="annee-oeuvre">{anneeOeuvre(o)}</span>
              </button>
            {:else}
              <span class="titre-oeuvre">{o.titre}</span>
              <span class="annee-oeuvre">{anneeOeuvre(o)}</span>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if naissance || mort || item.lieu}
    <section>
      <h3>Lieux</h3>
      <dl class="lieux">
        {#if item.lieu}
          <dt>{item.sorte === 'personne' ? 'Vécut à' : 'Lieu'}</dt>
          <dd>{item.lieu.nom}</dd>
        {/if}
        {#if naissance}
          <dt>Naissance</dt>
          <dd>{naissance.lieu}{naissance.annee ? `, ${formaterAnnee(naissance.annee)}` : ''}</dd>
        {/if}
        {#if mort}
          <dt>Mort</dt>
          <dd>{mort.lieu}{mort.annee ? `, ${formaterAnnee(mort.annee)}` : ''}</dd>
        {/if}
      </dl>
    </section>
  {/if}

  {#if histoire.length}
    <section>
      <h3>Dans l'histoire</h3>
      <ul class="liste">
        {#each histoire as h (h.quand)}
          <li>
            {#if h.id}
              <button type="button" onclick={() => onouvrir(h.id!)}>
                <span class="pastille" style:background={COULEURS_TYPES.etat}></span>
                <span class="titre">{h.nom}</span>
                <span class="meta">{h.quand}</span>
              </button>
            {:else}
              <span class="ligne">
                <span class="pastille" style:background={COULEURS_TYPES.etat}></span>
                <span class="titre">{h.nom}</span>
                <span class="meta">{h.quand}</span>
              </span>
            {/if}
          </li>
        {/each}
      </ul>
      {#if histoire[0]?.carte}
        <p class="note">D'après la carte des frontières de {formaterAnnee(histoire[0].carte)}.</p>
      {/if}
    </section>
  {/if}

  {#if autres.length}
    <section>
      <h3>Contemporains</h3>
      <ul class="liste">
        {#each autres as c (c.id)}
          {@const r = theme.couloirs.find((q) => q.id === c.couloir)}
          <li>
            <button type="button" onclick={() => onouvrir(c.id)}>
              <span class="pastille" style:background={r?.couleur}></span>
              <span class="titre">{c.nom}</span>
              <span class="meta">{dates(c)}</span>
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <Rattachements id={item.id} {graphe} {onouvrir} deja={oeuvresOuvrables} />

  {#if resume}
    <details class="wikipedia">
      <summary>Résumé Wikipédia</summary>
      {#each resume.split('\n\n') as p, i (i)}<p>{p}</p>{/each}
    </details>
  {/if}

  <section class="sources">
    <h3>Sources</h3>
    <p>{theme.sources.redaction}</p>
    {#if item.article}
      <p>
        Wikipédia :
        <a href={item.article} target="_blank" rel="noreferrer">{titreArticle(item.article)}</a>
        (CC BY-SA 4.0)
      </p>
    {/if}
    {#if item.wikidata}
      <p>
        <a href="https://www.wikidata.org/wiki/{item.wikidata}" target="_blank" rel="noreferrer">
          Wikidata {item.wikidata}
        </a>
        (CC0) : naissance, mort, lieux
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
  .actions:empty {
    display: none;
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

  .resume-oeuvre {
    margin: 0;
    font-family: var(--police-titre);
    font-size: 1.08rem;
    line-height: 1.55;
  }
  .resume-oeuvre + .essentiel {
    margin-top: 1.3rem;
  }

  .auteur {
    margin: 0 0 1rem;
    font-family: var(--police-titre);
    font-size: 1.05rem;
    font-style: italic;
    color: var(--texte-doux);
  }
  .auteur button {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    font-style: normal;
    color: var(--accent);
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, var(--accent) 35%, transparent);
    text-underline-offset: 3px;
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

  /* Works: a reading list, the year on the right. */
  .oeuvres {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .oeuvres li {
    border-bottom: 1px solid var(--bordure);
  }
  .oeuvres li:last-child {
    border-bottom: none;
  }
  .oeuvres li,
  .oeuvres .ouvrable {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
  }
  .oeuvres li > .titre-oeuvre,
  .oeuvres .ouvrable {
    padding: 0.38rem 0;
  }
  .oeuvres .ouvrable {
    width: 100%;
    border: none;
    background: none;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .titre-oeuvre {
    font-family: var(--police-titre);
    font-style: italic;
    font-size: 1rem;
  }
  .ouvrable .titre-oeuvre {
    color: var(--accent);
  }
  .ouvrable:hover .titre-oeuvre {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .annee-oeuvre {
    margin-left: auto;
    flex: none;
    font-size: 0.78rem;
    font-variant-numeric: tabular-nums;
    color: var(--texte-doux);
  }

  .lieux {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.3rem 0.9rem;
    margin: 0;
  }
  .lieux dt {
    font-size: 0.8rem;
    color: var(--texte-doux);
  }
  .lieux dd {
    margin: 0;
    font-family: var(--police-titre);
  }

  .liste {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.25rem;
  }
  .liste button,
  .liste .ligne {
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
  .liste .ligne {
    cursor: default;
  }
  .note {
    margin: 0.4rem 0 0;
    font-size: 0.74rem;
    color: var(--texte-doux);
  }
  .liste button:hover {
    background: var(--accent-doux);
  }
  .pastille {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .titre {
    font-family: var(--police-titre);
    font-size: 0.97rem;
  }
  .meta {
    margin-left: auto;
    flex: none;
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
