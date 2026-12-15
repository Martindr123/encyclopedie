<script lang="ts">
  // A field to pick a notion to link to: type a few letters, the app's search
  // suggests notions (writers, states, periods, my fiches…). A notion that does
  // not exist yet can be linked too: it will show "à créer".
  import { slug } from '../notions/notions'
  import { chercher, type Entree } from '../recherche/recherche'

  interface Props {
    /** The search index (built on first use). */
    index: () => Entree[]
    placeholder?: string
    /** Ids already chosen: not suggested again. */
    exclure?: string[]
    onchoisir: (id: string) => void
  }

  let { index, placeholder = 'Chercher une notion…', exclure = [], onchoisir }: Props = $props()

  let requete = $state('')
  let ouvert = $state(false)
  let choisi = $state(0)
  let entrees: Entree[] | undefined

  const propositions = $derived.by(() => {
    if (!requete.trim()) return []
    entrees ??= index()
    const trouvees = chercher(entrees, requete, 30)
      .filter((r) => r.entree.notion && !exclure.includes(r.entree.notion))
      .slice(0, 6)
      .map((r) => ({ id: r.entree.notion!, titre: r.entree.titre, detail: r.entree.detail }))
    const nouvel = slug(requete)
    const existe = trouvees.some((t) => t.id === nouvel)
    return nouvel && !existe
      ? [...trouvees, { id: nouvel, titre: requete.trim(), detail: 'Notion à créer' }]
      : trouvees
  })

  function choisir(id: string | undefined) {
    if (!id) return
    onchoisir(id)
    requete = ''
    choisi = 0
  }

  function clavier(e: KeyboardEvent) {
    const n = propositions.length
    if (e.key === 'ArrowDown' && n) {
      e.preventDefault()
      choisi = (choisi + 1) % n
    } else if (e.key === 'ArrowUp' && n) {
      e.preventDefault()
      choisi = (choisi + n - 1) % n
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choisir(propositions[choisi]?.id)
    } else if (e.key === 'Escape') {
      requete = ''
    }
  }
</script>

<div class="choix">
  <input
    type="text"
    bind:value={requete}
    {placeholder}
    autocomplete="off"
    autocapitalize="off"
    spellcheck="false"
    onfocus={() => (ouvert = true)}
    onblur={() => setTimeout(() => (ouvert = false), 150)}
    oninput={() => (choisi = 0)}
    onkeydown={clavier}
  />
  {#if ouvert && propositions.length}
    <ul class="propositions" role="listbox">
      {#each propositions as p, i (p.id)}
        <li>
          <button
            type="button"
            role="option"
            aria-selected={i === choisi}
            class:choisi={i === choisi}
            onpointerdown={(e) => e.preventDefault()}
            onclick={() => choisir(p.id)}
          >
            <span class="titre">{p.titre}</span>
            <span class="detail">{p.detail}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .choix {
    position: relative;
    min-width: 0;
  }
  input {
    box-sizing: border-box;
    width: 100%;
    padding: 0.4rem 0.6rem;
    color: var(--texte);
    background: var(--surface-forte);
    border: 1px dashed var(--bordure-forte);
    border-radius: 8px;
    font: inherit;
    font-size: 0.88rem;
  }
  input:focus {
    outline: none;
    border-style: solid;
    border-color: var(--accent);
  }
  .propositions {
    position: absolute;
    z-index: 3;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    margin: 0;
    padding: 0.25rem;
    list-style: none;
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 10px;
    box-shadow: var(--ombre);
  }
  .propositions button {
    width: 100%;
    display: grid;
    padding: 0.35rem 0.5rem;
    color: inherit;
    background: none;
    border: none;
    border-radius: 7px;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .propositions button.choisi {
    background: var(--accent-doux);
  }
  .titre {
    font-size: 0.92rem;
  }
  .detail {
    font-size: 0.75rem;
    color: var(--texte-doux);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
