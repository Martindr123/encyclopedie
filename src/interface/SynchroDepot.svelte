<script lang="ts">
  // The "Synchronisation" part of Mes notions: connect this device to the
  // private notes repository (a token I create on GitHub), see how the sync
  // goes, and choose between two versions of a notion changed on two devices.
  import { idDuChemin } from '../notes/fusion'
  import type { Bibliotheque } from '../notes/bibliotheque.svelte'
  import { lireDepot } from '../notes/github'
  import type { Synchronisation } from '../notes/synchronisation.svelte'

  interface Props {
    bibliotheque: Bibliotheque
    synchro: Synchronisation
  }

  let { bibliotheque, synchro }: Props = $props()

  let depot = $state('')
  let jeton = $state('')
  let aide = $state('')

  async function connecter(e: SubmitEvent) {
    e.preventDefault()
    const nom = lireDepot(depot)
    if (!nom) {
      aide = 'Le dépôt s’écrit « compte/nom », par exemple « moi/encyclopedie-notes ».'
      return
    }
    if (!jeton.trim()) {
      aide = 'Collez le jeton créé sur GitHub.'
      return
    }
    aide = ''
    await synchro.configurer({ depot: nom, jeton: jeton.trim() })
    jeton = ''
  }

  const titre = (chemin: string) => {
    const id = idDuChemin(chemin)
    return (id && bibliotheque.parId.get(id)?.titre) ?? chemin
  }
</script>

<section>
  <h3>
    Synchronisation
    <span
      class="voyant"
      class:ok={synchro.etat === 'ok'}
      class:erreur={synchro.etat === 'erreur'}
      class:en-cours={synchro.etat === 'en-cours'}
      aria-hidden="true"
    ></span>
  </h3>

  {#if synchro.reglages}
    <p class="etat" role="status">
      {synchro.resume}
      {#if synchro.etat === 'ok' && synchro.message && !bibliotheque.conflits.length}<span
          class="doux"
        >
          · {synchro.message}
        </span>{/if}
    </p>
    <p class="aide">
      Avec le dépôt privé <strong>{synchro.reglages.depot}</strong>, à chaque modification, au
      démarrage et au retour du réseau. Rien n’est jamais écrasé : si une notion a changé sur deux
      appareils, vous choisissez ci-dessous.
    </p>

    {#each bibliotheque.conflits as f (f.chemin)}
      <div class="conflit">
        <p class="titre-conflit">« {titre(f.chemin)} » a changé sur deux appareils</p>
        <details>
          <summary>Voir l’autre version</summary>
          {#if f.conflit?.texte !== undefined}
            <pre>{f.conflit.texte}</pre>
          {/if}
        </details>
        <div class="boutons">
          <button type="button" onclick={() => bibliotheque.resoudre(f.chemin, 'appareil')}>
            Garder celle de cet appareil
          </button>
          <button type="button" onclick={() => bibliotheque.resoudre(f.chemin, 'depot')}>
            Garder l’autre
          </button>
        </div>
      </div>
    {/each}

    <div class="boutons">
      <button type="button" disabled={synchro.etat === 'en-cours'} onclick={() => synchro.lancer()}>
        Synchroniser maintenant
      </button>
      <button type="button" class="discret" onclick={() => synchro.deconnecter()}>
        Déconnecter cet appareil
      </button>
    </div>
  {:else}
    <p class="aide">
      Pour retrouver vos notions sur le Mac et l’iPhone, reliez chaque appareil à votre dépôt privé
      GitHub. Une fois, sur chaque appareil :
    </p>
    <ol class="aide etapes">
      <li>
        Sur GitHub, créez un jeton :
        <a
          href="https://github.com/settings/personal-access-tokens/new"
          target="_blank"
          rel="noopener"
        >
          Settings → Fine-grained tokens
        </a>.
      </li>
      <li>
        <em>Repository access</em> : <em>Only select repositories</em>, votre dépôt de notes
        seulement.
      </li>
      <li><em>Permissions → Contents</em> : <em>Read and write</em>. Rien d’autre.</li>
      <li>Copiez le jeton et collez-le ici. Il reste sur cet appareil.</li>
    </ol>
    <form onsubmit={connecter}>
      <label>
        <span>Dépôt</span>
        <input
          type="text"
          bind:value={depot}
          placeholder="compte/encyclopedie-notes"
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
        />
      </label>
      <label>
        <span>Jeton</span>
        <input
          type="password"
          bind:value={jeton}
          placeholder="github_pat_…"
          autocomplete="off"
          spellcheck="false"
        />
      </label>
      <button type="submit" class="principal">Connecter</button>
    </form>
  {/if}
  {#if aide}<p class="aide alerte">{aide}</p>{/if}
  {#if synchro.etat === 'erreur' && !synchro.reglages}
    <p class="aide alerte">{synchro.message}</p>
  {/if}
</section>

<style>
  section {
    margin-top: 1.3rem;
  }
  h3 {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    margin: 0 0 0.5rem;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  .voyant {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--bordure-forte);
  }
  .voyant.ok {
    background: #4f9a6b;
  }
  .voyant.erreur {
    background: #c0563f;
  }
  .voyant.en-cours {
    background: var(--accent);
    animation: battement 1s ease-in-out infinite alternate;
  }
  @keyframes battement {
    to {
      opacity: 0.3;
    }
  }
  .etat {
    margin: 0;
    font-size: 0.92rem;
  }
  .doux {
    color: var(--texte-doux);
  }
  .aide {
    margin: 0.5rem 0 0;
    font-size: 0.85rem;
    line-height: 1.5;
    color: var(--texte-doux);
  }
  .etapes {
    padding-left: 1.2rem;
  }
  .etapes li {
    margin-bottom: 0.2rem;
  }
  a {
    color: var(--accent);
  }
  .alerte {
    color: #c0563f;
  }
  form {
    display: grid;
    gap: 0.5rem;
    margin-top: 0.7rem;
  }
  label {
    display: grid;
    grid-template-columns: 4rem minmax(0, 1fr);
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
    color: var(--texte-doux);
  }
  input {
    box-sizing: border-box;
    width: 100%;
    padding: 0.45rem 0.6rem;
    color: var(--texte);
    background: var(--surface-forte);
    border: 1px solid var(--bordure-forte);
    border-radius: 8px;
    font: inherit;
    font-size: 0.9rem;
  }
  .conflit {
    margin-top: 0.8rem;
    padding: 0.7rem 0.8rem;
    border: 1px solid var(--accent);
    border-radius: 12px;
    background: var(--accent-doux);
  }
  .titre-conflit {
    margin: 0 0 0.3rem;
    font-weight: 600;
    font-size: 0.9rem;
  }
  details summary {
    font-size: 0.82rem;
    color: var(--texte-doux);
    cursor: pointer;
  }
  pre {
    max-height: 14rem;
    overflow: auto;
    margin: 0.4rem 0 0;
    padding: 0.5rem;
    background: var(--surface-forte);
    border-radius: 8px;
    font-size: 0.75rem;
    white-space: pre-wrap;
  }
  .boutons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: 0.7rem;
  }
  button {
    padding: 0.45rem 0.85rem;
    color: var(--texte);
    background: transparent;
    border: 1px solid var(--bordure-forte);
    border-radius: 999px;
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.5;
    pointer-events: none;
  }
  .discret {
    border-color: transparent;
    color: var(--texte-doux);
  }
  .principal {
    justify-self: end;
    color: var(--surface-forte);
    background: var(--accent);
    border-color: var(--accent);
    font-weight: 600;
  }
</style>
