<script lang="ts">
  // The search: a magnifier beside the menu, or the "/" key, or ⌘K / Ctrl+K.
  // It opens a sheet with a field and the results, grouped by what they are
  // (Pays, Histoire, Littérature…). Arrows and Enter choose without the mouse.
  // With nothing typed, it shows the last results chosen.
  import {
    chercher,
    grouper,
    lireDemandeVecu,
    NOMS_GROUPES,
    type Entree,
    type Resultat,
  } from '../recherche/recherche'

  interface Props {
    /** Built when the search opens (it depends on the current tab). */
    index: () => Entree[]
    onchoisir: (entree: Entree) => void
    /** Offers to create a notion of mine with the words typed. */
    creer?: boolean
  }

  let { index, onchoisir, creer = false }: Props = $props()

  const CLE_RECENTS = 'encyclopedie-recherches-recentes'
  const lireRecents = (): string[] => {
    try {
      return JSON.parse(localStorage.getItem(CLE_RECENTS) ?? '[]')
    } catch {
      return []
    }
  }

  let ouvert = $state(false)
  let requete = $state('')
  let entrees: Entree[] = $state([])
  let choisi = $state(0)
  let champ: HTMLInputElement | undefined = $state()
  let liste: HTMLElement | undefined = $state()

  const resultats: Resultat[] = $derived.by(() => {
    if (requete.trim()) return chercher(entrees, requete)
    const parCle = new Map(entrees.map((e) => [e.cle, e]))
    return lireRecents()
      .map((cle) => parCle.get(cle))
      .filter((e): e is Entree => !!e)
      .map((entree) => ({ entree, score: 0 }))
  })
  const groupes = $derived.by(() => {
    const q = requete.trim()
    if (!q)
      return resultats.length ? [{ groupe: 'recents', nom: 'Récemment', liste: resultats }] : []
    const liste: { groupe: string; nom: string; liste: Resultat[] }[] = grouper(resultats)
    if (creer && !/^-?\d+( av.*)?$/i.test(q) && !lireDemandeVecu(q)) {
      const entree: Entree = {
        cle: 'creer',
        titre: `Créer la notion « ${q} »`,
        detail: 'Une notion à moi, gardée sur cet appareil',
        couleur: 'var(--accent)',
        groupe: 'creer',
        destination: { sorte: 'creer', titre: q },
        noms: [],
        poids: 0,
      }
      liste.push({ groupe: 'creer', nom: 'Nouvelle notion', liste: [{ entree, score: 0 }] })
    }
    return liste
  })
  /** The results in the order shown, for the arrows. */
  const affiches = $derived(groupes.flatMap((g) => g.liste))

  function ouvrir() {
    entrees = index()
    requete = ''
    choisi = 0
    ouvert = true
  }

  function fermer() {
    ouvert = false
  }

  function choisir(r: Resultat | undefined) {
    if (!r) return
    if (r.entree.destination.sorte !== 'annee' && r.entree.destination.sorte !== 'creer') {
      const recents = [r.entree.cle, ...lireRecents().filter((c) => c !== r.entree.cle)]
      localStorage.setItem(CLE_RECENTS, JSON.stringify(recents.slice(0, 8)))
    }
    fermer()
    onchoisir(r.entree)
  }

  function clavier(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const n = affiches.length
      if (!n) return
      choisi = (choisi + (e.key === 'ArrowDown' ? 1 : n - 1)) % n
      liste?.querySelector(`#resultat-${choisi}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choisir(affiches[choisi])
    } else if (e.key === 'Escape') {
      fermer()
    }
  }

  // A new query starts from the first result.
  $effect(() => {
    void requete
    choisi = 0
  })

  $effect(() => {
    if (ouvert) champ?.focus()
  })

  // "/" (outside a field) or ⌘K / Ctrl+K opens the search from anywhere.
  $effect(() => {
    const raccourci = (e: KeyboardEvent) => {
      const cible = e.target as Partial<HTMLElement> | null
      const dansUnChamp = cible?.closest?.('input, textarea, select, [contenteditable="true"]')
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !dansUnChamp)) {
        e.preventDefault()
        if (ouvert) fermer()
        else ouvrir()
      }
    }
    window.addEventListener('keydown', raccourci)
    return () => window.removeEventListener('keydown', raccourci)
  })
</script>

<button
  class="loupe"
  type="button"
  aria-label="Rechercher (touche /)"
  title="Rechercher (/ ou ⌘K)"
  onclick={ouvrir}
>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M15.5 15.5L20 20" />
  </svg>
</button>

{#if ouvert}
  <div class="fond" role="presentation" onclick={fermer}></div>
  <div class="feuille" role="dialog" aria-modal="true" aria-label="Recherche">
    <div class="ligne-champ">
      <svg class="icone-champ" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5L20 20" />
      </svg>
      <input
        bind:this={champ}
        bind:value={requete}
        type="search"
        placeholder="Un pays, un État, une période, un écrivain, une œuvre, une année…"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        enterkeyhint="go"
        role="combobox"
        aria-expanded={affiches.length > 0}
        aria-controls="resultats-recherche"
        aria-activedescendant={affiches.length ? `resultat-${choisi}` : undefined}
        onkeydown={clavier}
      />
      <button class="annuler" type="button" onclick={fermer}>Annuler</button>
    </div>

    <div class="resultats" id="resultats-recherche" role="listbox" bind:this={liste}>
      {#each groupes as g (g.groupe)}
        <p class="groupe">{g.nom ?? NOMS_GROUPES[g.groupe]}</p>
        {#each g.liste as r (r.entree.cle)}
          {@const i = affiches.indexOf(r)}
          {@const raison = r.raison && !r.entree.detail.includes(r.raison) ? r.raison : ''}
          <button
            id="resultat-{i}"
            type="button"
            role="option"
            aria-selected={i === choisi}
            class="resultat"
            class:choisi={i === choisi}
            onpointermove={() => (choisi = i)}
            onclick={() => choisir(r)}
          >
            <span class="pastille" style:background={r.entree.couleur}></span>
            <span class="textes">
              <span class="titre">{r.entree.titre}</span>
              <span class="detail">
                {#if raison}<em>{raison}</em>{/if}{r.entree.detail}
              </span>
            </span>
          </button>
        {/each}
      {:else}
        <p class="vide">
          {#if requete.trim()}
            Rien trouvé pour « {requete.trim()} ».
          {:else}
            Cherchez dans toute l’encyclopédie : pays et capitales, États, périodes, colonies,
            écrivains, penseurs, œuvres, courants, mes fiches, ou une année (1789, 500 av. J.-C.).
            Ce que j’ai vécu aussi : «&nbsp;livres&nbsp;lus&nbsp;», «&nbsp;films&nbsp;vus&nbsp;»,
            «&nbsp;lieux&nbsp;visités&nbsp;».
          {/if}
        </p>
      {/each}
    </div>
  </div>
{/if}

<style>
  .loupe {
    width: 2.4rem;
    height: 2.4rem;
    display: grid;
    place-items: center;
    flex: none;
    color: inherit;
    background: var(--surface);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 50%;
    box-shadow: var(--ombre);
    cursor: pointer;
  }
  .loupe:hover {
    border-color: var(--bordure-forte);
  }
  svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
  }
  .loupe svg {
    width: 1.15rem;
    height: 1.15rem;
  }

  .fond {
    position: fixed;
    inset: 0;
    z-index: 20;
    background: rgb(0 0 0 / 0.18);
    animation: apparaitre 0.15s ease-out;
  }
  .feuille {
    position: fixed;
    z-index: 21;
    top: max(0.75rem, env(safe-area-inset-top));
    left: 50%;
    width: min(40rem, calc(100% - 2rem));
    max-height: min(42rem, calc(100% - 2rem));
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 18px;
    box-shadow: var(--ombre);
    overflow: hidden;
    animation: apparaitre 0.15s ease-out;
  }
  @keyframes apparaitre {
    from {
      opacity: 0;
    }
  }

  .ligne-champ {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.75rem 0.9rem;
    border-bottom: 1px solid var(--bordure);
  }
  .icone-champ {
    flex: none;
    width: 1.2rem;
    height: 1.2rem;
    color: var(--texte-doux);
  }
  input {
    flex: 1;
    min-width: 0;
    padding: 0.2rem 0;
    color: var(--texte);
    background: none;
    border: none;
    outline: none;
    font: inherit;
    font-family: var(--police-titre);
    font-size: 1.2rem;
  }
  input::placeholder {
    color: var(--texte-doux);
    opacity: 0.8;
  }
  input::-webkit-search-cancel-button {
    display: none;
  }
  .annuler {
    flex: none;
    padding: 0.3rem 0.2rem;
    color: var(--accent);
    background: none;
    border: none;
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
  }

  .resultats {
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 0.35rem 0.5rem 0.7rem;
  }
  .groupe {
    margin: 0.7rem 0.6rem 0.25rem;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  .resultat {
    width: 100%;
    display: flex;
    align-items: flex-start;
    gap: 0.65rem;
    padding: 0.45rem 0.6rem;
    color: inherit;
    background: none;
    border: none;
    border-radius: 10px;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .resultat.choisi {
    background: var(--accent-doux);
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
    gap: 0.05rem;
    min-width: 0;
  }
  .titre {
    font-family: var(--police-titre);
    font-size: 1.05rem;
    line-height: 1.3;
  }
  .detail {
    font-size: 0.8rem;
    color: var(--texte-doux);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail em::after {
    content: ' · ';
    font-style: normal;
  }
  .detail em {
    color: var(--accent);
    font-style: normal;
  }
  .vide {
    margin: 0.8rem 0.6rem;
    font-size: 0.9rem;
    line-height: 1.5;
    color: var(--texte-doux);
  }

  /* Phone: the whole screen, the keyboard below. */
  @media (max-width: 600px) {
    .feuille {
      inset: 0;
      width: auto;
      max-height: none;
      transform: none;
      padding-top: env(safe-area-inset-top);
      border: none;
      border-radius: 0;
    }
    input {
      font-size: 1.1rem;
    }
    .detail {
      white-space: normal;
    }
  }
</style>
