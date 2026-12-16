<script lang="ts">
  // "Mes notions" (menu ☰): the notions I wrote on this device, the public
  // ones of contenu/, a button to create one, the sync with my private
  // repository, and a .zip export and import as a safety net. On top, what I
  // read, saw, visited or heard (vecu), most recent first, with filters.
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import {
    LIBELLES_TYPES,
    LIBELLES_VECU,
    VECUS,
    libelleTheme,
    type FicheIndex,
    type Vecu,
  } from '../fiches/modele'
  import { formaterPeriode, formaterVecu } from '../fiches/periode'
  import type { Bibliotheque } from '../notes/bibliotheque.svelte'
  import type { Synchronisation } from '../notes/synchronisation.svelte'
  import Panneau from './Panneau.svelte'
  import SynchroDepot from './SynchroDepot.svelte'

  interface Props {
    bibliotheque: Bibliotheque
    synchro: Synchronisation
    onouvrir: (id: string) => void
    onmodifier: (id: string) => void
    oncreer: () => void
    onfermer: () => void
  }

  let { bibliotheque, synchro, onouvrir, onmodifier, oncreer, onfermer }: Props = $props()

  const miennes = $derived(bibliotheque.notionsDeLAppareil)
  const publiques = $derived(
    bibliotheque.fiches.filter((f) => bibliotheque.origine(f.id) === 'contenu'),
  )

  // --- What I lived ---------------------------------------------------------
  const vecues = $derived(
    bibliotheque.fiches
      .filter((f) => f.vecu && !f.masque)
      .sort(
        (a, b) =>
          (b.date ?? '').localeCompare(a.date ?? '') || a.titre.localeCompare(b.titre, 'fr'),
      ),
  )
  let filtreVecu: Vecu | '' = $state('')
  let filtreTheme = $state('')
  const parVecu = $derived(vecues.filter((f) => !filtreVecu || f.vecu === filtreVecu))
  /** The themes found among them (Cinéma, Peinture…), to tell a film from a painting. */
  const themesVecus = $derived([...new Set(parVecu.flatMap((f) => f.themes))].sort())
  const vecuesAffichees = $derived(
    parVecu.filter((f) => !filtreTheme || f.themes.includes(filtreTheme)),
  )
  const combien = (v: Vecu) => vecues.filter((f) => f.vecu === v).length

  let message = $state('')
  let enCours = $state(false)

  const quand = (ms: number) =>
    new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

  async function exporter() {
    enCours = true
    try {
      const zip = await bibliotheque.exporter()
      const lien = document.createElement('a')
      lien.href = URL.createObjectURL(zip)
      lien.download = `encyclopedie-notes-${new Date().toISOString().slice(0, 10)}.zip`
      lien.click()
      setTimeout(() => URL.revokeObjectURL(lien.href), 10_000)
      message = 'Sauvegarde prête : un fichier .zip, rangé comme le dépôt privé.'
    } finally {
      enCours = false
    }
  }

  async function importer(e: Event) {
    const champ = e.currentTarget as HTMLInputElement
    const fichiers = [...(champ.files ?? [])]
    champ.value = ''
    if (!fichiers.length) return
    enCours = true
    try {
      const n = await bibliotheque.importer(fichiers)
      message = n
        ? `${n} notion${n > 1 ? 's' : ''} importée${n > 1 ? 's' : ''}.`
        : 'Aucune notion trouvée.'
    } catch (err) {
      message = `Import impossible : ${(err as Error).message}`
    } finally {
      enCours = false
    }
  }
</script>

{#snippet ligne(f: FicheIndex, detail: string)}
  <li>
    <button
      type="button"
      class="ouvrir"
      onclick={() => (f.masque ? onmodifier(f.id) : onouvrir(f.id))}
    >
      <span class="pastille" style:background={COULEURS_TYPES[f.type]}></span>
      <span class="textes">
        <span class="titre">{f.titre}</span>
        <span class="detail">{detail}</span>
      </span>
    </button>
    <button
      type="button"
      class="modifier"
      aria-label="Modifier {f.titre}"
      onclick={() => onmodifier(f.id)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
      </svg>
    </button>
  </li>
{/snippet}

<Panneau
  etiquette="Mes notions"
  couleur="var(--accent)"
  titre="Mes notions"
  cle="mes-notions"
  {onfermer}
>
  <button type="button" class="creer" onclick={oncreer}>
    <span aria-hidden="true">+</span> Nouvelle notion
  </button>

  {#if vecues.length}
    <section>
      <h3>Lu, vu, visité, écouté <span class="nombre">{vecues.length}</span></h3>
      <div class="puces" role="group" aria-label="Filtrer ce que j’ai vécu">
        <button
          type="button"
          class="puce"
          class:active={!filtreVecu}
          aria-pressed={!filtreVecu}
          onclick={() => ((filtreVecu = ''), (filtreTheme = ''))}
        >
          Tout
        </button>
        {#each VECUS.filter(combien) as v (v)}
          <button
            type="button"
            class="puce"
            class:active={filtreVecu === v}
            aria-pressed={filtreVecu === v}
            onclick={() => ((filtreVecu = v), (filtreTheme = ''))}
          >
            {LIBELLES_VECU[v]} <span class="compte">{combien(v)}</span>
          </button>
        {/each}
      </div>
      {#if themesVecus.length > 1}
        <div class="puces themes" role="group" aria-label="Filtrer par thème">
          {#each themesVecus as t (t)}
            <button
              type="button"
              class="puce"
              class:active={filtreTheme === t}
              aria-pressed={filtreTheme === t}
              onclick={() => (filtreTheme = filtreTheme === t ? '' : t)}
            >
              {libelleTheme(t)}
            </button>
          {/each}
        </div>
      {/if}
      <ul class="liste">
        {#each vecuesAffichees as f (f.id)}
          {@render ligne(
            f,
            [formaterVecu(f), LIBELLES_TYPES[f.type], formaterPeriode(f)]
              .filter(Boolean)
              .join(' · '),
          )}
        {/each}
      </ul>
      <p class="aide">
        Aussi dans la recherche : «&nbsp;livres&nbsp;lus&nbsp;», «&nbsp;films&nbsp;vus&nbsp;»,
        «&nbsp;tableaux&nbsp;vus&nbsp;».
      </p>
    </section>
  {/if}

  <section>
    <h3>Sur cet appareil <span class="nombre">{miennes.length}</span></h3>
    {#if bibliotheque.indisponible}
      <p class="aide alerte">
        Le stockage de ce navigateur est indisponible (navigation privée ?) : les notions ne peuvent
        pas être enregistrées ici.
      </p>
    {:else if !miennes.length}
      <p class="aide">
        Aucune pour l’instant. Créez une notion, ou complétez celle d’un écrivain, d’un État ou
        d’une période avec le bouton « Compléter » de sa fiche.
      </p>
    {:else}
      <ul class="liste">
        {#each miennes as { fiche, modifie } (fiche.id)}
          {@render ligne(
            fiche,
            [
              LIBELLES_TYPES[fiche.type],
              formaterPeriode(fiche),
              fiche.masque ? 'masquée dans l’app' : undefined,
              `modifiée le ${quand(modifie)}`,
            ]
              .filter(Boolean)
              .join(' · '),
          )}
        {/each}
      </ul>
    {/if}
    <p class="aide">
      Elles sont gardées dans cet appareil et fonctionnent hors ligne, jamais dans le dépôt public
      de l’app.
    </p>
  </section>

  <SynchroDepot {bibliotheque} {synchro} />

  <section>
    <h3>Sauvegarde</h3>
    <div class="boutons">
      <button type="button" disabled={enCours || !miennes.length} onclick={exporter}>
        Exporter (.zip)
      </button>
      <label class="bouton" class:desactive={enCours}>
        Importer (.zip, .md)
        <input
          type="file"
          accept=".zip,.md,application/zip,text/markdown"
          multiple
          onchange={importer}
        />
      </label>
    </div>
    {#if message}<p class="aide" role="status">{message}</p>{/if}
  </section>

  {#if publiques.length}
    <section>
      <details>
        <summary>
          <h3>Fiches publiques de l’app <span class="nombre">{publiques.length}</span></h3>
        </summary>
        <p class="aide">
          Écrites dans le dossier contenu/ du dépôt public. Les modifier ici en fait une copie sur
          cet appareil.
        </p>
        <ul class="liste">
          {#each publiques as f (f.id)}
            {@render ligne(
              f,
              [LIBELLES_TYPES[f.type], formaterPeriode(f)].filter(Boolean).join(' · '),
            )}
          {/each}
        </ul>
      </details>
    </section>
  {/if}
</Panneau>

<style>
  .creer {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.6rem;
    color: var(--surface-forte);
    background: var(--accent);
    border: none;
    border-radius: 12px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  .creer span {
    font-size: 1.2rem;
    line-height: 1;
  }
  section {
    margin-top: 1.3rem;
  }
  h3 {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0 0 0.5rem;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  .nombre {
    padding: 0.05rem 0.4rem;
    border-radius: 999px;
    background: var(--accent-doux);
    color: var(--texte);
    letter-spacing: 0;
  }
  summary {
    cursor: pointer;
  }
  summary h3 {
    margin: 0;
  }
  .aide {
    margin: 0.5rem 0 0;
    font-size: 0.85rem;
    line-height: 1.5;
    color: var(--texte-doux);
  }
  .alerte {
    color: #b3412e;
  }
  .liste {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .liste li {
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--bordure);
  }
  .ouvrir {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: flex-start;
    gap: 0.6rem;
    padding: 0.5rem 0.2rem;
    color: inherit;
    background: none;
    border: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .pastille {
    flex: none;
    width: 9px;
    height: 9px;
    margin-top: 0.45rem;
    border-radius: 50%;
  }
  .textes {
    display: grid;
    min-width: 0;
  }
  .titre {
    font-family: var(--police-titre);
    font-size: 1.05rem;
  }
  .detail {
    font-size: 0.78rem;
    color: var(--texte-doux);
  }
  .modifier {
    flex: none;
    width: 2rem;
    height: 2rem;
    display: grid;
    place-items: center;
    color: var(--texte-doux);
    background: none;
    border: none;
    border-radius: 50%;
    cursor: pointer;
  }
  .modifier:hover {
    background: var(--accent-doux);
    color: var(--texte);
  }
  .modifier svg {
    width: 1rem;
    height: 1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linejoin: round;
  }
  .boutons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .boutons button,
  .bouton {
    padding: 0.45rem 0.85rem;
    color: var(--texte);
    background: transparent;
    border: 1px solid var(--bordure-forte);
    border-radius: 999px;
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }
  .boutons button:disabled,
  .bouton.desactive {
    opacity: 0.5;
    pointer-events: none;
  }
  .bouton input {
    display: none;
  }
  .puces {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-bottom: 0.4rem;
  }
  .puce {
    padding: 0.3rem 0.65rem;
    color: var(--texte);
    background: transparent;
    border: 1px solid var(--bordure);
    border-radius: 999px;
    font: inherit;
    font-size: 0.8rem;
    white-space: nowrap;
    cursor: pointer;
  }
  .puce:hover {
    border-color: var(--bordure-forte);
  }
  .puce.active {
    color: var(--surface-forte);
    background: var(--accent);
    border-color: var(--accent);
  }
  .puces.themes .puce {
    font-size: 0.75rem;
    padding: 0.2rem 0.55rem;
  }
  .compte {
    opacity: 0.7;
    font-variant-numeric: tabular-nums;
  }
</style>
