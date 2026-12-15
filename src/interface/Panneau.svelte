<script lang="ts">
  // The reading panel's frame, shared by fiches and territories: a side panel on
  // wide screens, a sheet rising from the bottom on phones. It draws the label,
  // the close button, the title and the period; the content comes as children.
  // On phones, pulling the sheet down (by its handle, or from the top of its
  // text) closes it.
  import type { Snippet } from 'svelte'

  interface Props {
    /** Small label above the title (e.g. "Œuvre", "Territoire"). */
    etiquette: string
    /** Colour of the dot before the label. */
    couleur: string
    titre: string
    periode?: string
    /** Changes when other content opens: scrolls back to the top. */
    cle: string
    onfermer: () => void
    /** A button beside the close button: "Modifier", "Compléter"… */
    action?: { libelle: string; onclick: () => void }
    children: Snippet
  }

  let { etiquette, couleur, titre, periode, cle, onfermer, action, children }: Props = $props()

  let defilement: HTMLElement | undefined = $state()
  $effect(() => {
    void cle
    defilement?.scrollTo({ top: 0 })
  })

  // --- Pull down to close (phone sheet only) ---
  const telephone = () => matchMedia('(max-width: 899px)').matches
  /** How far the sheet has been pulled down, in pixels. */
  let decalage = $state(0)
  /** True while a finger or the mouse holds the sheet (no animation then). */
  let tenu = $state(false)
  let fermeture = $state(false)
  let departY = 0
  let dernierY = 0
  let dernierT = 0
  let vitesse = 0

  function commencer(y: number) {
    departY = dernierY = y
    dernierT = performance.now()
    vitesse = 0
    tenu = true
  }

  function suivre(y: number) {
    const t = performance.now()
    if (t > dernierT) vitesse = (y - dernierY) / (t - dernierT)
    dernierY = y
    dernierT = t
    // The sheet follows the finger down, never above its place.
    decalage = Math.max(0, y - departY)
  }

  function lacher() {
    if (!tenu) return
    tenu = false
    // Far enough, or a quick flick: the sheet slides away, then closes.
    if (decalage > 110 || (decalage > 20 && vitesse > 0.6)) {
      fermeture = true
      setTimeout(() => {
        onfermer()
        fermeture = false
        decalage = 0
      }, 200)
    } else decalage = 0
  }

  // The handle: a mouse or a finger can always pull it.
  function saisirPoignee(e: PointerEvent) {
    if (!telephone()) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    commencer(e.clientY)
  }

  // The text: pulling down when it is scrolled to the top moves the sheet
  // instead of scrolling. Touch listeners must not be passive to do that.
  $effect(() => {
    const zone = defilement
    if (!zone) return
    let possible = false
    const debut = (e: TouchEvent) => {
      possible = telephone() && zone.scrollTop <= 0 && e.touches.length === 1
      if (possible) departY = e.touches[0].clientY
    }
    const deplacement = (e: TouchEvent) => {
      if (!possible) return
      const y = e.touches[0].clientY
      if (!tenu) {
        // Wait to see which way the finger goes: up scrolls the text.
        if (y - departY < -4) possible = false
        else if (y - departY > 6) commencer(y)
        return
      }
      e.preventDefault()
      suivre(y)
    }
    const fin = () => {
      possible = false
      lacher()
    }
    zone.addEventListener('touchstart', debut, { passive: true })
    zone.addEventListener('touchmove', deplacement, { passive: false })
    zone.addEventListener('touchend', fin)
    zone.addEventListener('touchcancel', fin)
    return () => {
      zone.removeEventListener('touchstart', debut)
      zone.removeEventListener('touchmove', deplacement)
      zone.removeEventListener('touchend', fin)
      zone.removeEventListener('touchcancel', fin)
    }
  })
</script>

<aside
  class="panneau"
  class:tenu
  class:relache={!tenu && (decalage > 0 || fermeture)}
  style:transform={fermeture ? 'translateY(100%)' : decalage ? `translateY(${decalage}px)` : null}
  aria-label="{etiquette} : {titre}"
>
  <div
    class="poignee"
    aria-hidden="true"
    onpointerdown={saisirPoignee}
    onpointermove={(e) => tenu && suivre(e.clientY)}
    onpointerup={lacher}
    onpointercancel={lacher}
  ></div>
  <div class="defilement" bind:this={defilement}>
    <header>
      <div class="ligne-haut">
        <span class="etiquette">
          <span class="pastille" style:background={couleur}></span>
          {etiquette}
        </span>
        {#if action}
          <button class="action" type="button" onclick={action.onclick}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
            </svg>
            {action.libelle}
          </button>
        {/if}
        <button class="fermer" type="button" onclick={onfermer} aria-label="Fermer">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <h2>{titre}</h2>
      {#if periode}<p class="periode">{periode}</p>{/if}
    </header>
    {@render children()}
  </div>
</aside>

<style>
  .panneau {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    right: 1rem;
    /* As tall as its content, up to the bottom of the screen. */
    max-height: calc(
      100% - max(0.75rem, env(safe-area-inset-top)) - max(1rem, env(safe-area-inset-bottom))
    );
    width: var(--largeur-panneau);
    display: flex;
    flex-direction: column;
    background: var(--surface);
    backdrop-filter: blur(18px) saturate(1.2);
    -webkit-backdrop-filter: blur(18px) saturate(1.2);
    border: 1px solid var(--bordure);
    border-radius: 18px;
    box-shadow: var(--ombre);
    animation: glisser-cote 0.22s ease-out;
    z-index: 5;
  }

  @keyframes glisser-cote {
    from {
      opacity: 0;
      transform: translateX(12px);
    }
  }

  .poignee {
    display: none;
  }

  /* Let go: the sheet slides back to its place, or away. */
  .relache {
    transition: transform 0.2s ease-out;
  }

  .defilement {
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 1.25rem 1.5rem 1.5rem;
  }

  .ligne-haut {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .etiquette {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.72rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }

  .pastille {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }

  .action {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.7rem 0.3rem 0.6rem;
    border: 1px solid var(--bordure);
    border-radius: 999px;
    background: transparent;
    color: var(--texte-doux);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }
  .action:hover {
    color: var(--texte);
    border-color: var(--bordure-forte);
    background: var(--accent-doux);
  }
  .action svg {
    width: 0.9rem;
    height: 0.9rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linejoin: round;
  }
  .action + .fermer {
    margin-left: 0.25rem;
  }

  .fermer {
    width: 2rem;
    height: 2rem;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--texte-doux);
    cursor: pointer;
  }
  .fermer:hover {
    background: var(--accent-doux);
    color: var(--texte);
  }
  .fermer svg {
    width: 1.1rem;
    height: 1.1rem;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  h2 {
    margin: 0.35rem 0 0.15rem;
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 2rem;
    line-height: 1.1;
    letter-spacing: -0.005em;
  }

  .periode {
    margin: 0 0 0.6rem;
    font-family: var(--police-titre);
    font-style: italic;
    font-size: 1.1rem;
    color: var(--accent);
  }

  /* Phone: a sheet rising from the bottom. */
  @media (max-width: 899px) {
    .panneau {
      top: auto;
      left: 0;
      right: 0;
      bottom: 0;
      width: auto;
      max-height: 72vh;
      /* Opaque: the time panel sits right behind the sheet. */
      background: var(--surface-forte);
      border-radius: 20px 20px 0 0;
      border-bottom: none;
      animation-name: glisser-bas;
    }
    /* A wide, invisible grip around the small bar, easy to catch with a thumb. */
    .poignee {
      display: block;
      flex: none;
      height: 1.25rem;
      margin-bottom: -0.5rem;
      position: relative;
      z-index: 1;
      cursor: grab;
      touch-action: none;
    }
    .poignee::before {
      content: '';
      position: absolute;
      top: 0.5rem;
      left: 50%;
      width: 2.5rem;
      height: 4px;
      margin-left: -1.25rem;
      border-radius: 2px;
      background: var(--bordure-forte);
    }
    .tenu .poignee {
      cursor: grabbing;
    }
    .defilement {
      padding: 0.5rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
    }
    h2 {
      font-size: 1.7rem;
    }
  }

  @keyframes glisser-bas {
    from {
      transform: translateY(30%);
      opacity: 0;
    }
  }
</style>
