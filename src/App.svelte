<script lang="ts">
  import { suivreConnexion } from './lib/connexion.svelte'

  const connexion = suivreConnexion()
</script>

<main>
  <h1>Encyclopédie</h1>
  <p>Mon espace de connaissances, dans le temps et l'espace.</p>

  <p class="etat" class:hors-ligne={!connexion.enLigne}>
    {connexion.enLigne ? 'En ligne' : 'Hors ligne : l’app fonctionne avec les données en cache'}
  </p>
</main>

<style>
  main {
    max-width: 40rem;
    margin: 0 auto;
    padding: 3rem 1.5rem;
    padding-top: max(3rem, env(safe-area-inset-top));
  }

  .etat {
    display: inline-block;
    padding: 0.25rem 0.75rem;
    border-radius: 999px;
    font-size: 0.875rem;
    background: #dfe9e1;
    color: #24452c;
  }

  .etat.hors-ligne {
    background: #f3e3c9;
    color: #5b3b0a;
  }
</style>
