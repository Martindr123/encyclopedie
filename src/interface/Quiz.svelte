<script lang="ts">
  // The Geography tab's card: choosing a continent, the question during the
  // game (at the top, so the map stays free), then the result.
  import { COULEURS_QUIZ } from '../carte/style'
  import { CONTINENTS, type Continent, type Pays } from '../monde/monde'
  import type { creerJeu } from '../quiz/jeu.svelte'
  import { cleContinent } from '../quiz/quiz'

  interface Props {
    jeu: ReturnType<typeof creerJeu>
    pays: Pays[]
  }

  let { jeu, pays }: Props = $props()

  const CHOIX: (Continent | null)[] = [...CONTINENTS, null]
  const nombre = (c: Continent | null) =>
    c === null ? pays.length : pays.filter((p) => p.continent === c).length

  const duree = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  const repondues = $derived(jeu.partie ? Object.keys(jeu.partie.resultats).length : 0)
  const total = $derived(jeu.partie?.questions.length ?? 0)
  const nomDuJeu = $derived(jeu.partie?.continent ?? 'Monde entier')
  const ratees = $derived(
    jeu.partie ? jeu.partie.questions.filter((q) => (jeu.partie!.resultats[q.iso] ?? 3) < 3) : [],
  )
</script>

{#if jeu.ecran === 'choix'}
  <section class="carte-quiz choix" aria-labelledby="titre-quiz">
    <h2 id="titre-quiz">Quiz des capitales</h2>
    <p class="consigne">
      Le jeu nomme une capitale : touche son point sur la carte. Trois essais : 3 points du premier
      coup, puis 2, puis 1.
    </p>
    <ul class="continents">
      {#each CHOIX as c (cleContinent(c))}
        {@const record = jeu.records[cleContinent(c)]}
        <li>
          <button type="button" onclick={() => jeu.commencer(c)}>
            <span class="nom">{c ?? 'Monde entier'}</span>
            <span class="detail">
              {nombre(c)} capitales
              {#if record}· record {record.pourcentage} %{/if}
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </section>
{:else if jeu.ecran === 'jeu' && jeu.question}
  <section class="carte-quiz jeu" aria-live="polite">
    <div class="ligne">
      <span class="progression">{repondues + 1} / {total}</span>
      <span class="score">{repondues ? `${jeu.pourcentage} %` : '—'}</span>
      <span class="chrono">{duree(jeu.secondes)}</span>
      <button type="button" class="quitter" onclick={jeu.quitter}>Arrêter</button>
    </div>
    <p class="question">
      <span class="ou">Où est</span>
      <strong>{jeu.question.capitale}</strong> ?
    </p>
    {#if jeu.message}
      <p class="message {jeu.message.ton}">{jeu.message.texte}</p>
    {/if}
    <div class="barre" aria-hidden="true">
      <span style:width="{(repondues / total) * 100}%"></span>
    </div>
  </section>
{:else if jeu.ecran === 'fin' && jeu.partie}
  <section class="carte-quiz fin" aria-labelledby="titre-fin">
    <p class="contexte">{nomDuJeu} · {total} capitales</p>
    <h2 id="titre-fin">
      <span class="resultat">{jeu.pourcentage} %</span>
      <span class="temps">en {duree(jeu.secondes)}</span>
    </h2>
    {#if jeu.nouveauRecord}<p class="record">Nouveau record !</p>{/if}

    {#if ratees.length}
      <details>
        <summary>À revoir ({ratees.length})</summary>
        <ul class="ratees">
          {#each ratees as q (q.iso)}
            {@const points = jeu.partie.resultats[q.iso]}
            <li>
              <span class="pastille" style:background={COULEURS_QUIZ[points]}></span>
              <strong>{q.capitale}</strong>
              <span class="pays">{q.pays}</span>
            </li>
          {/each}
        </ul>
      </details>
    {/if}

    <div class="actions">
      <button type="button" class="principal" onclick={() => jeu.commencer(jeu.partie!.continent)}>
        Rejouer
      </button>
      {#if ratees.length}
        <button
          type="button"
          onclick={() =>
            jeu.commencer(
              jeu.partie!.continent,
              ratees.map((q) => q.iso),
            )}
        >
          Revoir mes erreurs
        </button>
      {/if}
      <button type="button" onclick={jeu.quitter}>Autre continent</button>
    </div>
  </section>
{/if}

<style>
  .carte-quiz {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    width: min(30rem, calc(100% - 1.5rem));
    box-sizing: border-box;
    padding: 1rem 1.2rem;
    background: var(--surface);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 18px;
    box-shadow: var(--ombre);
    z-index: 2;
  }
  .choix,
  .fin {
    bottom: calc(max(0.5rem, env(safe-area-inset-bottom)) + 1.6rem);
  }
  /* During the game the question sits at the top, under the menu. */
  .jeu {
    top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.4rem);
    padding: 0.7rem 1.1rem 0.8rem;
  }

  h2 {
    margin: 0;
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 1.45rem;
  }
  .consigne {
    margin: 0.3rem 0 0.8rem;
    font-size: 0.85rem;
    color: var(--texte-doux);
  }

  .continents {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(8.2rem, 1fr));
    gap: 0.45rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .continents button {
    display: grid;
    width: 100%;
    gap: 0.1rem;
    padding: 0.55rem 0.7rem;
    text-align: left;
    color: inherit;
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 12px;
    cursor: pointer;
  }
  .continents button:hover {
    border-color: var(--accent);
  }
  .continents .nom {
    font-family: var(--police-titre);
    font-size: 1.02rem;
  }
  .continents .detail {
    font-size: 0.74rem;
    color: var(--texte-doux);
  }

  .ligne {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
    color: var(--texte-doux);
  }
  .score {
    color: var(--accent);
    font-weight: 600;
  }
  .quitter {
    margin-left: auto;
    padding: 0.2rem 0.65rem;
    font-size: 0.78rem;
    color: inherit;
    background: none;
    border: 1px solid var(--bordure);
    border-radius: 999px;
    cursor: pointer;
  }

  .question {
    margin: 0.3rem 0 0;
    font-family: var(--police-titre);
    font-size: 1.15rem;
  }
  .question .ou {
    color: var(--texte-doux);
  }
  .question strong {
    font-size: 1.65rem;
    font-weight: 600;
  }

  .message {
    margin: 0.25rem 0 0;
    font-size: 0.85rem;
  }
  .message.juste {
    color: #4b8748;
  }
  .message.faux,
  .message.rate {
    color: #b8443a;
  }

  .barre {
    height: 3px;
    margin-top: 0.6rem;
    border-radius: 999px;
    background: var(--accent-doux);
    overflow: hidden;
  }
  .barre span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.3s ease;
  }

  .contexte {
    margin: 0;
    font-size: 0.8rem;
    color: var(--texte-doux);
  }
  .resultat {
    font-size: 2.6rem;
    line-height: 1.1;
  }
  .temps {
    margin-left: 0.4rem;
    font-size: 1.05rem;
    font-style: italic;
    color: var(--texte-doux);
  }
  .record {
    margin: 0.1rem 0 0;
    color: var(--accent);
    font-weight: 600;
  }

  details {
    margin-top: 0.6rem;
    font-size: 0.88rem;
  }
  summary {
    cursor: pointer;
    color: var(--texte-doux);
  }
  .ratees {
    max-height: 9rem;
    overflow-y: auto;
    margin: 0.4rem 0 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.2rem;
  }
  .ratees li {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }
  .pastille {
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
    flex: none;
  }
  .ratees .pays {
    color: var(--texte-doux);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    margin-top: 0.8rem;
  }
  .actions button {
    padding: 0.45rem 0.9rem;
    font-size: 0.88rem;
    color: inherit;
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 999px;
    cursor: pointer;
  }
  .actions .principal {
    color: #fff;
    background: var(--accent);
    border-color: var(--accent);
  }
</style>
