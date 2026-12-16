<script lang="ts">
  // The Geography tab's card. Three panels: countries, capitals and rivers.
  // Each one shows something on the map (the names of the countries, of the
  // capitals, the rivers) and offers its game. During a game the question sits
  // at the top, so the map stays free; at the end, the result.
  import { COULEURS_QUIZ } from '../carte/style'
  import { CONTINENTS } from '../monde/monde'
  import type { creerJeu } from '../quiz/jeu.svelte'
  import {
    LISTES_FLEUVES,
    cleRecord,
    questionsDu,
    type ListeFleuves,
    type Question,
    type SorteJeu,
  } from '../quiz/quiz'

  interface Props {
    jeu: ReturnType<typeof creerJeu>
    /** All the questions of each game, to count them. */
    questions: (sorte: SorteJeu) => Question[]
    /** The panel shown. */
    mode: SorteJeu
    /** The rivers shown: of France, of Europe or of the world. */
    liste: ListeFleuves
    onmode: (mode: SorteJeu) => void
    onliste: (liste: ListeFleuves) => void
  }

  let { jeu, questions, mode, liste, onmode, onliste }: Props = $props()

  const PANNEAUX: { id: SorteJeu; nom: string }[] = [
    { id: 'pays', nom: 'Pays' },
    { id: 'capitales', nom: 'Capitales' },
    { id: 'fleuves', nom: 'Fleuves' },
  ]
  const EXPLICATIONS: Record<SorteJeu, string> = {
    pays: 'Les pays du monde, nommés sur la carte. Touche un pays pour ouvrir sa fiche.',
    capitales: 'Les capitales du monde, nommées sur la carte (zoome pour les voir toutes).',
    fleuves: 'Les fleuves et rivières principaux, tracés et nommés sur la carte.',
  }
  const CONSIGNES: Record<SorteJeu, string> = {
    pays: 'Le jeu nomme un pays : touche-le sur la carte.',
    capitales: 'Le jeu nomme une capitale : touche son point sur la carte.',
    fleuves: 'Le jeu nomme un fleuve : touche son tracé sur la carte.',
  }
  const QUESTIONS: Record<SorteJeu, string> = {
    pays: 'Où est',
    capitales: 'Où est',
    fleuves: 'Où coule',
  }
  const UNITES: Record<SorteJeu, [string, string]> = {
    pays: ['pays', 'pays'],
    capitales: ['capitale', 'capitales'],
    fleuves: ['fleuve', 'fleuves'],
  }
  const unite = (sorte: SorteJeu, n: number) => `${n} ${UNITES[sorte][n > 1 ? 1 : 0]}`

  // The sets to play: continents for countries and capitals, three lists for rivers.
  const groupes = (sorte: SorteJeu): (string | null)[] =>
    sorte === 'fleuves' ? LISTES_FLEUVES.map((l) => l.nom) : [...CONTINENTS, null]
  const nombre = (sorte: SorteJeu, groupe: string | null) =>
    questionsDu(questions(sorte), groupe).length

  let replie = $state(false)

  const duree = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  const repondues = $derived(jeu.partie ? Object.keys(jeu.partie.resultats).length : 0)
  const total = $derived(jeu.partie?.questions.length ?? 0)
  const nomDuJeu = $derived(jeu.partie?.groupe ?? 'Monde entier')
  const ratees = $derived(
    jeu.partie ? jeu.partie.questions.filter((q) => (jeu.partie!.resultats[q.id] ?? 3) < 3) : [],
  )
</script>

{#if jeu.ecran === 'choix'}
  <section class="carte-quiz choix" class:replie aria-label="Géographie">
    <div class="entete">
      <div class="panneaux" role="tablist" aria-label="Que regarder">
        {#each PANNEAUX as p (p.id)}
          <button
            type="button"
            role="tab"
            aria-selected={mode === p.id}
            class:actif={mode === p.id}
            onclick={() => {
              onmode(p.id)
              replie = false
            }}
          >
            {p.nom}
          </button>
        {/each}
      </div>
      <button
        type="button"
        class="replier"
        aria-expanded={!replie}
        aria-label={replie ? 'Déplier' : 'Replier'}
        onclick={() => (replie = !replie)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>
      </button>
    </div>

    {#if !replie}
      <p class="consigne">{EXPLICATIONS[mode]}</p>
      {#if mode === 'fleuves'}
        <div class="listes" role="group" aria-label="Quels fleuves montrer">
          {#each LISTES_FLEUVES as l (l.id)}
            <button
              type="button"
              class="puce"
              class:actif={liste === l.id}
              aria-pressed={liste === l.id}
              onclick={() => onliste(l.id)}
            >
              {l.nom}
              <span class="compte">{nombre('fleuves', l.nom)}</span>
            </button>
          {/each}
        </div>
      {/if}

      <h2>Jouer</h2>
      <p class="consigne regle">
        {CONSIGNES[mode]} Trois essais : 3 points du premier coup, puis 2, puis 1.
      </p>
      <ul class="continents">
        {#each groupes(mode) as g (g ?? 'monde')}
          {@const record = jeu.records[cleRecord(mode, g)]}
          <li>
            <button type="button" onclick={() => jeu.commencer(mode, g)}>
              <span class="nom">{g ?? 'Monde entier'}</span>
              <span class="detail">
                {unite(mode, nombre(mode, g))}
                {#if record}· record {record.pourcentage} %{/if}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{:else if jeu.ecran === 'jeu' && jeu.question && jeu.partie}
  <section class="carte-quiz jeu" aria-live="polite">
    <div class="ligne">
      <span class="progression">{repondues + 1} / {total}</span>
      <span class="score">{repondues ? `${jeu.pourcentage} %` : '—'}</span>
      <span class="chrono">{duree(jeu.secondes)}</span>
      <button type="button" class="quitter" onclick={jeu.quitter}>Arrêter</button>
    </div>
    <p class="question">
      <span class="ou">{QUESTIONS[jeu.partie.sorte]}</span>
      <strong>{jeu.question.nom}</strong> ?
    </p>
    {#if jeu.message}
      <p class="message {jeu.message.ton}">{jeu.message.texte}</p>
    {/if}
    <div class="barre" aria-hidden="true">
      <span style:width="{(repondues / total) * 100}%"></span>
    </div>
  </section>
{:else if jeu.ecran === 'fin' && jeu.partie}
  {@const partie = jeu.partie}
  <section class="carte-quiz fin" aria-labelledby="titre-fin">
    <p class="contexte">{nomDuJeu} · {unite(partie.sorte, total)}</p>
    <h2 id="titre-fin">
      <span class="resultat">{jeu.pourcentage} %</span>
      <span class="temps">en {duree(jeu.secondes)}</span>
    </h2>
    {#if jeu.nouveauRecord}<p class="record">Nouveau record !</p>{/if}

    {#if ratees.length}
      <details>
        <summary>À revoir ({ratees.length})</summary>
        <ul class="ratees">
          {#each ratees as q (q.id)}
            {@const points = partie.resultats[q.id]}
            <li>
              <span class="pastille" style:background={COULEURS_QUIZ[points]}></span>
              <strong>{q.nom}</strong>
              {#if q.detail}<span class="pays">{q.detail}</span>{/if}
            </li>
          {/each}
        </ul>
      </details>
    {/if}

    <div class="actions">
      <button
        type="button"
        class="principal"
        onclick={() => jeu.commencer(partie.sorte, partie.groupe)}
      >
        Rejouer
      </button>
      {#if ratees.length}
        <button
          type="button"
          onclick={() =>
            jeu.commencer(
              partie.sorte,
              partie.groupe,
              ratees.map((q) => q.id),
            )}
        >
          Revoir mes erreurs
        </button>
      {/if}
      <button type="button" onclick={jeu.quitter}>Terminer</button>
    </div>
  </section>
{/if}

<style>
  .carte-quiz {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    width: min(30rem, calc(100% - 1.5rem));
    max-height: calc(100dvh - 6.5rem);
    overflow-y: auto;
    box-sizing: border-box;
    padding: 0.8rem 1.1rem 1rem;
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
  .choix.replie {
    padding-bottom: 0.8rem;
  }
  /* During the game the question sits at the top, under the menu. */
  .jeu {
    top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.4rem);
    padding: 0.7rem 1.1rem 0.8rem;
  }

  .entete {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .panneaux {
    display: flex;
    flex: 1;
    padding: 0.2rem;
    gap: 0.15rem;
    border-radius: 999px;
    background: var(--accent-doux);
  }
  .panneaux button {
    flex: 1;
    padding: 0.4rem 0.6rem;
    font-family: var(--police-titre);
    font-size: 1rem;
    color: var(--texte-doux);
    background: none;
    border: none;
    border-radius: 999px;
    cursor: pointer;
  }
  .panneaux button.actif {
    color: var(--accent);
    background: var(--surface-forte);
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
    font-weight: 600;
  }
  .replier {
    display: grid;
    place-items: center;
    flex: none;
    width: 2rem;
    height: 2rem;
    padding: 0;
    color: var(--texte-doux);
    background: none;
    border: 1px solid var(--bordure);
    border-radius: 50%;
    cursor: pointer;
  }
  .replier svg {
    width: 1rem;
    height: 1rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 0.2s;
  }
  .replie .replier svg {
    transform: rotate(180deg);
  }

  h2 {
    margin: 0.7rem 0 0;
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 1.2rem;
  }
  .consigne {
    margin: 0.45rem 0 0.6rem;
    font-size: 0.83rem;
    color: var(--texte-doux);
  }
  h2 + .consigne {
    margin-top: 0.15rem;
  }

  .listes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .puce {
    padding: 0.28rem 0.7rem;
    font-size: 0.85rem;
    color: inherit;
    background: var(--surface-forte);
    border: 1px solid var(--bordure-forte);
    border-radius: 999px;
    cursor: pointer;
  }
  .puce.actif {
    color: var(--surface-forte);
    background: var(--accent);
    border-color: var(--accent);
  }
  .puce .compte {
    margin-left: 0.2rem;
    font-size: 0.75rem;
    opacity: 0.75;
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
    padding: 0.5rem 0.7rem;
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
    font-size: 1rem;
  }
  .continents .detail {
    font-size: 0.72rem;
    color: var(--texte-doux);
  }

  /* Phones: the map comes first. The sets to play become small pills (their
     count and record show on a wider screen), and the rule goes. */
  @media (max-width: 480px) {
    .regle {
      display: none;
    }
    .choix h2 {
      margin-top: 0.55rem;
      margin-bottom: 0.4rem;
      font-size: 1.05rem;
    }
    .continents {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3rem;
    }
    .continents button {
      padding: 0.3rem 0.75rem;
      border-radius: 999px;
    }
    .continents .nom {
      font-size: 0.92rem;
    }
    .continents .detail {
      display: none;
    }
    .consigne {
      margin: 0.4rem 0;
      font-size: 0.8rem;
    }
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
  .fin h2 {
    margin: 0;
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
