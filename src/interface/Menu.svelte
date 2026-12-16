<script lang="ts">
  // The ☰ menu at the top left: the app's name, the current tab, and the list
  // of tabs. Tabs still to be built are shown greyed out.
  import type { Snippet } from 'svelte'
  import type { EtatHorsLigne } from '../lib/horsLigne.svelte'
  import type { EtatMiseAJour } from '../lib/miseAJour.svelte'
  import { GROUPES, ONGLETS, type IdOnglet, type Onglet } from '../onglets/onglets'

  interface Props {
    onglet: IdOnglet
    enLigne: boolean
    horsLigne: { etat: EtatHorsLigne; prets: number; total: number }
    miseAJour: { etat: EtatMiseAJour; verifier: () => Promise<void>; installer: () => void }
    onchoisir: (onglet: IdOnglet) => void
    /** Entries under the tabs: "Mes notions", "Nouvelle notion". */
    actions?: { nom: string; description: string; onclick: () => void }[]
    /** Shown beside the menu button (the map / timeline switch). */
    children?: Snippet
  }

  let { onglet, enLigne, horsLigne, miseAJour, onchoisir, actions = [], children }: Props = $props()

  // "Version du 14 décembre 2026 à 20 h 15"
  const version = new Date(__VERSION__).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  const MESSAGES: Partial<Record<EtatMiseAJour, string>> = {
    recherche: 'Recherche d’une nouvelle version…',
    'a-jour': '✓ C’est la dernière version',
    'hors-ligne': 'Pas de connexion : impossible de vérifier',
    installation: 'Installation de la nouvelle version…',
  }

  let ouvert = $state(false)
  let racine: HTMLElement

  const actuel = $derived(ONGLETS.find((o) => o.id === onglet)!)

  // The menu's entries: a tab, or a family of tabs (Arts) shown as one entry.
  type Entree =
    { sorte: 'onglet'; onglet: Onglet } | { sorte: 'groupe'; id: string; onglets: Onglet[] }
  const entrees: Entree[] = ONGLETS.reduce<Entree[]>((liste, o) => {
    if (!o.groupe) return [...liste, { sorte: 'onglet', onglet: o }]
    const groupe = liste.find((e) => e.sorte === 'groupe' && e.id === o.groupe)
    if (groupe?.sorte === 'groupe') groupe.onglets.push(o)
    else liste.push({ sorte: 'groupe', id: o.groupe, onglets: [o] })
    return liste
  }, [])

  function choisir(id: IdOnglet) {
    ouvert = false
    onchoisir(id)
  }

  // Close on Escape, on a tap anywhere else, or when the address changes.
  $effect(() => {
    if (!ouvert) return
    const fermer = () => (ouvert = false)
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && fermer()
    const clic = (e: PointerEvent) => !racine.contains(e.target as Node) && fermer()
    window.addEventListener('keydown', touche)
    window.addEventListener('pointerdown', clic)
    window.addEventListener('hashchange', fermer)
    return () => {
      window.removeEventListener('keydown', touche)
      window.removeEventListener('pointerdown', clic)
      window.removeEventListener('hashchange', fermer)
    }
  })
</script>

<nav class="menu" bind:this={racine}>
  <div class="rangee">
    <button
      class="bouton"
      type="button"
      aria-expanded={ouvert}
      aria-controls="liste-onglets"
      aria-label="Menu des onglets, onglet actuel : {actuel.nom}"
      onclick={() => (ouvert = !ouvert)}
    >
      <svg class="icone" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
      <span class="nom">Encyclopédie</span>
      <span class="onglet">{actuel.nom}</span>
      {#if miseAJour.etat === 'disponible'}
        <span class="pastille-maj" title="Nouvelle version disponible"></span>
      {/if}
      {#if !enLigne}
        <span class="hors-ligne" title="L’app fonctionne avec les données enregistrées">
          Hors ligne
        </span>
      {/if}
    </button>
    {@render children?.()}
  </div>

  {#if ouvert}
    <ul id="liste-onglets" class="liste">
      {#each entrees as e (e.sorte === 'onglet' ? e.onglet.id : e.id)}
        {#if e.sorte === 'onglet'}
          {@const o = e.onglet}
          <li>
            <button
              type="button"
              class:actif={o.id === onglet}
              disabled={!o.disponible}
              aria-current={o.id === onglet ? 'page' : undefined}
              onclick={() => choisir(o.id)}
            >
              <span class="titre-onglet">
                {o.nom}
                {#if !o.disponible}<span class="bientot">bientôt</span>{/if}
              </span>
              <span class="description">{o.description}</span>
            </button>
          </li>
        {:else}
          {@const dedans = e.onglets.some((o) => o.id === onglet)}
          <li class="groupe" class:actif={dedans}>
            <span class="titre-onglet">{GROUPES[e.id]?.nom ?? e.id}</span>
            <div class="sous-onglets" role="group" aria-label={GROUPES[e.id]?.nom}>
              {#each e.onglets as o (o.id)}
                <button
                  type="button"
                  class="sous"
                  class:actif={o.id === onglet}
                  aria-current={o.id === onglet ? 'page' : undefined}
                  title={o.description}
                  onclick={() => choisir(o.id)}
                >
                  {o.nom}
                </button>
              {/each}
            </div>
          </li>
        {/if}
      {/each}
      {#each actions as a, i (a.nom)}
        <li class:separation={i === 0}>
          <button
            type="button"
            onclick={() => {
              ouvert = false
              a.onclick()
            }}
          >
            <span class="titre-onglet">{a.nom}</span>
            <span class="description">{a.description}</span>
          </button>
        </li>
      {/each}
      {#if horsLigne.etat !== 'indisponible'}
        <li class="etat-hors-ligne" class:pret={horsLigne.etat === 'pret'} role="status">
          {#if horsLigne.etat === 'pret'}
            <span>✓ Disponible hors ligne</span>
          {:else if horsLigne.etat === 'coquille'}
            <span>Préparation du mode hors ligne…</span>
          {:else}
            <span>
              {horsLigne.etat === 'pause' ? 'Hors ligne en pause' : 'Préparation hors ligne'} :
              {horsLigne.prets} / {horsLigne.total} époques
            </span>
            <progress max={horsLigne.total} value={horsLigne.prets}></progress>
          {/if}
        </li>
      {/if}
      {#if miseAJour.etat !== 'indisponible'}
        <li class="version" class:nouvelle={miseAJour.etat === 'disponible'}>
          {#if miseAJour.etat === 'disponible'}
            <span>Une nouvelle version est prête.</span>
            <button type="button" class="action principale" onclick={miseAJour.installer}>
              Mettre à jour maintenant
            </button>
          {:else}
            <span>Version du {version}</span>
            {#if MESSAGES[miseAJour.etat]}
              <span class="message" role="status">{MESSAGES[miseAJour.etat]}</span>
            {/if}
            {#if miseAJour.etat !== 'recherche' && miseAJour.etat !== 'installation'}
              <button type="button" class="action" onclick={() => void miseAJour.verifier()}>
                Rechercher une mise à jour
              </button>
            {/if}
          {/if}
        </li>
      {/if}
    </ul>
  {/if}
</nav>

<style>
  .separation {
    margin-top: 0.3rem;
    padding-top: 0.3rem;
    border-top: 1px solid var(--bordure);
  }

  .menu {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    left: 1rem;
    z-index: 3;
  }

  .rangee {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    /* Never wider than the screen: the search button must stay visible. */
    max-width: calc(100vw - 2rem);
  }

  .bouton {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.45rem 0.95rem 0.45rem 0.7rem;
    color: inherit;
    background: var(--surface);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 999px;
    box-shadow: var(--ombre);
    cursor: pointer;
    /* Shrinks (a long tab name goes on two lines) rather than pushing the
       search button off the screen. */
    min-width: 0;
  }
  .rangee > :global(:not(.bouton)) {
    flex: none;
  }
  .bouton:hover {
    border-color: var(--bordure-forte);
  }

  .icone {
    flex: none;
    width: 1.15rem;
    height: 1.15rem;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
  }

  .nom {
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 1.15rem;
    letter-spacing: 0.02em;
  }
  /* On a phone, the switch and the search beside the button need the room.
     :global() because those come from other components: without it, Svelte
     would only match this component's own elements and the rule never applied. */
  @media (max-width: 480px) {
    .rangee:has(> :global(:nth-child(2))) .nom {
      display: none;
    }
    .rangee:has(> :global(:nth-child(2))) .onglet {
      padding-left: 0;
      border-left: none;
    }
    /* Offline: a small dot instead of the words, which pushed the search
       button off the screen. The words stay for screen readers. */
    .bouton .hors-ligne {
      flex: none;
      width: 0.5rem;
      height: 0.5rem;
      padding: 0;
      overflow: hidden;
      font-size: 0;
      background: var(--accent);
    }
  }

  .onglet {
    padding-left: 0.55rem;
    border-left: 1px solid var(--bordure-forte);
    font-size: 0.85rem;
    color: var(--accent);
  }

  .hors-ligne {
    white-space: nowrap;
    font-size: 0.72rem;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
    background: var(--accent-doux);
    color: var(--accent);
  }

  .liste {
    margin: 0.5rem 0 0;
    padding: 0.35rem;
    width: min(19rem, calc(100vw - 2rem));
    box-sizing: border-box;
    list-style: none;
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 14px;
    box-shadow: var(--ombre);
    animation: apparition 0.16s ease-out;
  }

  @keyframes apparition {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  .liste button {
    display: grid;
    gap: 0.1rem;
    width: 100%;
    padding: 0.6rem 0.75rem;
    text-align: left;
    color: inherit;
    background: none;
    border: none;
    border-radius: 10px;
    cursor: pointer;
  }
  .liste button:hover:not(:disabled) {
    background: var(--accent-doux);
  }
  .liste button.actif {
    background: var(--accent-doux);
  }
  .liste button:disabled {
    cursor: default;
    opacity: 0.5;
  }

  .titre-onglet {
    font-family: var(--police-titre);
    font-size: 1.05rem;
  }
  .actif .titre-onglet {
    color: var(--accent);
  }

  .groupe {
    display: grid;
    gap: 0.4rem;
    padding: 0.6rem 0.75rem 0.55rem;
    border-radius: 10px;
  }
  .groupe.actif {
    background: var(--accent-doux);
  }
  .sous-onglets {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .liste .sous {
    display: inline-block;
    width: auto;
    padding: 0.28rem 0.6rem;
    font-size: 0.8rem;
    border: 1px solid var(--bordure-forte);
    border-radius: 999px;
  }
  .liste .sous.actif {
    color: var(--surface-forte);
    background: var(--accent);
    border-color: var(--accent);
  }

  .bientot {
    margin-left: 0.35rem;
    font-family: var(--police-texte);
    font-size: 0.68rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }

  .description {
    font-size: 0.8rem;
    color: var(--texte-doux);
  }

  .etat-hors-ligne {
    display: grid;
    gap: 0.35rem;
    margin: 0.35rem 0.1rem 0;
    padding: 0.6rem 0.65rem 0.3rem;
    border-top: 1px solid var(--bordure);
    font-size: 0.78rem;
    color: var(--texte-doux);
  }
  .etat-hors-ligne.pret {
    color: var(--accent);
  }
  .etat-hors-ligne progress {
    width: 100%;
    height: 4px;
    appearance: none;
    border: none;
    border-radius: 999px;
    background: var(--accent-doux);
    overflow: hidden;
  }
  .etat-hors-ligne progress::-webkit-progress-bar {
    background: var(--accent-doux);
  }
  .etat-hors-ligne progress::-webkit-progress-value {
    background: var(--accent);
  }
  .etat-hors-ligne progress::-moz-progress-bar {
    background: var(--accent);
  }

  /* Version and updates, at the bottom of the menu. */
  .version {
    display: grid;
    justify-items: start;
    gap: 0.3rem;
    margin: 0.35rem 0.1rem 0;
    padding: 0.6rem 0.65rem 0.4rem;
    border-top: 1px solid var(--bordure);
    font-size: 0.78rem;
    color: var(--texte-doux);
  }
  .version.nouvelle {
    color: var(--texte);
  }
  .version .message {
    color: var(--accent);
  }
  .version .action {
    width: auto;
    padding: 0;
    font: inherit;
    color: var(--texte-doux);
    background: none;
    border: none;
    border-bottom: 1px dotted var(--bordure-forte);
    cursor: pointer;
  }
  .version .action:hover:not(:disabled) {
    background: none;
    color: var(--texte);
  }
  .version .action.principale {
    margin-top: 0.15rem;
    padding: 0.4rem 0.8rem;
    font-weight: 600;
    color: var(--surface-forte);
    background: var(--accent);
    border: none;
    border-radius: 999px;
  }
  .version .action.principale:hover:not(:disabled) {
    background: var(--accent);
    color: var(--surface-forte);
    filter: brightness(1.08);
  }
  /* A small dot on the menu button: a new version is ready. */
  .pastille-maj {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2px var(--accent-doux);
  }

  /* Narrow phones: the tab name alone is enough next to the icon. */
  @media (max-width: 380px) {
    .nom {
      display: none;
    }
    .onglet {
      padding-left: 0;
      border-left: none;
    }
  }
</style>
