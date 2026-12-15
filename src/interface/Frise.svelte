<script lang="ts">
  // The world timeline: one lane per region of the world, the civilisations and
  // states of each region as bars, the great events as diamonds and my fiches
  // as dots. Few bars at first; zooming reveals dynasties and smaller states.
  // The year is the same as on the map: a vertical line marks it, and
  // "Pendant ce temps-là…" lists what existed at that moment.
  //
  // Gestures: drag to move through time (and up and down through the lanes),
  // pinch or scroll to zoom, tap a bar to open it, tap elsewhere to choose a year.
  import { tick, untrack } from 'svelte'
  import {
    SEUILS,
    disposer,
    niveauPour,
    nombreDeLignes,
    periodesA,
    periodesVisibles,
    type Barre,
  } from '../frise/disposition'
  import { anneeEntiere, graduations, libelleGraduation, position } from '../frise/echelle'
  import type { DonneesFrise, MarqueFiche, PeriodeMonde, Region } from '../frise/modele'
  import { decomposerAnnee, formaterAnnee } from '../temps/dates'
  import { FIN } from '../temps/echelle'

  interface Props {
    donnees: DonneesFrise
    annee: number
    marques: MarqueFiche[]
    /** The open period, event or fiche: highlighted. */
    selection?: string
    /** Changes to bring a period or an event into view. */
    focus?: { id: string; demande: number }
    onouvrir: (id: string) => void
    /** Years shown at first and by "Tout voir" (the whole timeline by default). */
    etendue?: [number, number]
    /** The same on a phone, where the whole span is too cramped to read. */
    etendueTelephone?: [number, number]
    /** Its name for screen readers. */
    titre?: string
    /**
     * "Pendant ce temps-là…": the most important first (a theme's great authors),
     * rather than the most detailed (the world's dynasties).
     */
    importantsDabord?: boolean
  }

  let {
    donnees,
    annee = $bindable(),
    marques,
    selection,
    focus,
    onouvrir,
    etendue,
    etendueTelephone,
    titre = 'Frise du monde',
    importantsDabord = false,
  }: Props = $props()

  // --- Geometry -------------------------------------------------------------

  const telephone = typeof window !== 'undefined' && window.innerWidth < 600
  const LIGNE = telephone ? 22 : 25 // height of a line of bars
  const BARRE = telephone ? 18 : 20
  const TETE = 22 // lane header: its name, events and my fiches
  const ESPACE = 10 // between lanes
  const PORTEE_MIN = 0.0035 // narrowest window: a few years around 1900

  let largeur = $state(800)
  /** The window shown at first: the whole timeline, or the theme's years. */
  const depart = () => {
    const annees = (telephone && etendueTelephone) || etendue
    return annees
      ? { debut: Math.max(0, position(annees[0]) - 0.012), fin: position(annees[1]) }
      : { debut: 0, fin: 1 }
  }
  let fenetre = $state(depart())
  const portee = $derived(fenetre.fin - fenetre.debut)
  const ppu = $derived(largeur / portee) // pixels per unit of position
  const niveau = $derived(niveauPour(ppu))
  const x = (pos: number) => (pos - fenetre.debut) * ppu

  const regions = $derived(donnees.regions)
  const parRegion = $derived(
    new Map(regions.map((r) => [r.id, donnees.periodes.filter((p) => p.region === r.id)])),
  )
  // Bars depend on the zoom level only, so lines stay put while moving.
  const barres = $derived(
    new Map(
      regions.map((r) => {
        const toutes = parRegion.get(r.id) ?? []
        return [r.id, disposer(periodesVisibles(toutes, niveau), toutes)]
      }),
    ),
  )
  const couloirs = $derived.by(() => {
    let haut = 0
    return regions.map((r) => {
      const lignes = Math.max(1, nombreDeLignes(barres.get(r.id) ?? []))
      const c = { region: r, haut, hauteur: TETE + lignes * LIGNE + ESPACE }
      haut += c.hauteur
      return c
    })
  })
  const hauteurTotale = $derived(couloirs.reduce((h, c) => h + c.hauteur, 0))

  // --- Labels: inside the bar, or just after it when there is room ----------

  let contexte: CanvasRenderingContext2D | null = null
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a cache of text widths, not state
  const mesures = new Map<string, number>()
  function mesurer(texte: string, police: string) {
    const cle = police + texte
    let l = mesures.get(cle)
    if (l === undefined) {
      contexte ??= document.createElement('canvas').getContext('2d')
      if (contexte) contexte.font = police
      l = contexte?.measureText(texte).width ?? texte.length * 7
      mesures.set(cle, l)
    }
    return l
  }
  const POLICE_BARRE = `500 ${telephone ? 12 : 13}px 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif`
  const POLICE_PETITE = `500 11px 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif`
  const POLICE_MARQUE = `${telephone ? 11 : 11.5}px system-ui, -apple-system, sans-serif`

  interface Dessin {
    barre: Barre
    gauche: number
    largeur: number
    texte?: string
    /** Label placed after the bar (the bar is too short). */
    dehors?: boolean
    /** Label in a smaller type, to fit a narrow bar. */
    petit?: boolean
    /** Space before the label, inside the bar. */
    retrait: number
    /** Shift of the label inside the bar, so it stays readable at the left edge. */
    decalage: number
  }

  function dessiner(liste: Barre[]): Dessin[] {
    const visibles = liste.filter((b) => x(b.fin) > -40 && x(b.debut) < largeur + 40)
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to this function
    const parLigne = new Map<number, Barre[]>()
    for (const b of liste) parLigne.set(b.ligne, [...(parLigne.get(b.ligne) ?? []), b])
    for (const l of parLigne.values()) l.sort((a, b) => a.debut - b.debut)
    return visibles.map((b) => {
      const gauche = x(b.debut)
      const l = Math.max(2, x(b.fin) - gauche - 1.5)
      const vu = Math.min(gauche + l, largeur) - Math.max(gauche, 0)
      const decalage = Math.max(0, -gauche)
      const nom = b.periode.nom
      const court = b.periode.court ?? nom
      const d: Dessin = { barre: b, gauche, largeur: l, decalage, retrait: 6 }
      // Approximate dates fade at both ends: the label keeps clear of them.
      const flou = b.periode.approx && l > 50
      const marge = flou ? 20 : 12
      d.retrait = flou ? 10 : 6
      if (mesurer(nom, POLICE_BARRE) + marge <= vu) d.texte = nom
      else if (mesurer(court, POLICE_BARRE) + marge <= vu) d.texte = court
      else if (mesurer(court, POLICE_PETITE) + marge - 4 <= vu) {
        d.texte = court
        d.petit = true
        d.retrait -= 2
      } else {
        const ligne = parLigne.get(b.ligne)!
        const suivante = ligne[ligne.indexOf(b) + 1]
        const place = (suivante ? x(suivante.debut) : largeur) - (gauche + l) - 8
        if (mesurer(court, POLICE_BARRE) + 4 <= place && gauche + l > 0) {
          d.texte = court
          d.dehors = true
        }
      }
      return d
    })
  }

  interface Marque {
    id: string
    nom: string
    x: number
    fin?: number
    sorte: 'evenement' | 'fiche'
    couleur: string
    texte?: string
  }

  function marquesDe(r: Region): Marque[] {
    const liste: Marque[] = [
      ...donnees.evenements
        .filter((e) => e.region === r.id && e.niveau <= niveau)
        .map((e) => ({
          id: e.id,
          nom: e.nom,
          x: x(position(e.debut)),
          fin: e.fin === undefined || e.fin === e.debut ? undefined : x(position(e.fin)),
          sorte: 'evenement' as const,
          couleur: r.couleur,
        })),
      ...marques
        .filter((m) => m.region === r.id)
        .map((m) => ({
          id: m.id,
          nom: m.titre,
          x: x(position(m.debut)),
          fin: m.fin === undefined || m.fin === m.debut ? undefined : x(position(m.fin)),
          sorte: 'fiche' as const,
          couleur: m.couleur,
        })),
    ]
      .filter((m) => (m.fin ?? m.x) > -20 && m.x < largeur + 20)
      .sort((a, b) => a.x - b.x)
    // A label only where it does not run into the next marker.
    const debutNom = 130 // the lane's name covers the left of its header
    liste.forEach((m, i) => {
      const suivant = liste[i + 1]
      const place = (suivant ? suivant.x : largeur) - m.x - 14
      if (m.x > debutNom && mesurer(m.nom, POLICE_MARQUE) <= place) m.texte = m.nom
    })
    return liste
  }

  // --- The axis -------------------------------------------------------------

  const ticks = $derived(graduations(fenetre.debut, fenetre.fin, largeur, telephone ? 58 : 76))
  const eres = $derived(
    donnees.eres.flatMap((e) =>
      niveau >= 3 && e.parties ? e.parties.map((p) => ({ ...p, partie: true })) : [{ ...e }],
    ),
  )

  // --- The year -------------------------------------------------------------

  const xAnnee = $derived(x(position(annee)))
  /** Half the width of the year's badge on the axis (the ticks under it hide). */
  const demiBadge = $derived((mesurer(formaterAnnee(annee), POLICE_MARQUE) + 16) / 2)
  const affichage = $derived(decomposerAnnee(annee))
  const pendant = $derived(
    regions
      .map((r) => {
        const visibles = periodesVisibles(parRegion.get(r.id) ?? [], Math.max(niveau, 2) as 2 | 3)
        const alors = periodesA(visibles, annee)
        if (importantsDabord) alors.sort((a, b) => a.niveau - b.niveau || a.debut - b.debut)
        return { region: r, periodes: alors.slice(0, 2) }
      })
      .filter((p) => p.periodes.length),
  )

  function choisirAnnee(pos: number) {
    annee = Math.min(FIN, Math.max(-3500, anneeEntiere(pos)))
  }

  // --- Moving and zooming ---------------------------------------------------

  function borner(debut: number, fin: number) {
    let p = Math.min(1, Math.max(PORTEE_MIN, fin - debut))
    let d = debut
    if (p >= 1) return { debut: 0, fin: 1 }
    d = Math.min(1 - p, Math.max(0, d))
    return { debut: d, fin: d + p }
  }

  let animation = 0
  function animer(vers: { debut: number; fin: number }, duree = 380) {
    cancelAnimationFrame(animation)
    const depuis = { ...fenetre }
    const t0 = performance.now()
    const pas = (t: number) => {
      const k = Math.min(1, (t - t0) / duree)
      const e = 1 - Math.pow(1 - k, 3)
      fenetre = {
        debut: depuis.debut + (vers.debut - depuis.debut) * e,
        fin: depuis.fin + (vers.fin - depuis.fin) * e,
      }
      if (k < 1) animation = requestAnimationFrame(pas)
    }
    animation = requestAnimationFrame(pas)
  }

  /** Zoom by a factor (< 1 zooms in) around a point of the screen. */
  function zoomer(facteur: number, ancre = largeur / 2, anime = false) {
    const pos = fenetre.debut + ancre / ppu
    const p = Math.min(1, Math.max(PORTEE_MIN, portee * facteur))
    const cible = borner(pos - (ancre / largeur) * p, pos - (ancre / largeur) * p + p)
    if (anime) animer(cible)
    else fenetre = cible
  }

  function deplacer(pixels: number) {
    fenetre = borner(fenetre.debut + pixels / ppu, fenetre.fin + pixels / ppu)
  }

  let zone: HTMLElement | undefined = $state()
  let defilement: HTMLElement | undefined = $state()

  // Width of the drawing.
  $effect(() => {
    if (!zone) return
    const obs = new ResizeObserver(([e]) => (largeur = Math.max(200, e.contentRect.width)))
    obs.observe(zone)
    return () => obs.disconnect()
  })

  // Pointer gestures: one finger moves, two fingers zoom, a tap opens or dates.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- fingers on the screen, not shown
  const pointeurs = new Map<number, { x: number; y: number }>()
  let geste:
    | {
        x0: number
        y0: number
        fenetre0: { debut: number; fin: number }
        defile0: number
        bouge: boolean
        cible: string | null
        vitesse: number
        dernier: { x: number; t: number }
      }
    | undefined
  let pincement: { distance: number; pos: number; portee: number } | undefined
  let inertie = 0

  const local = (e: PointerEvent) => {
    const r = zone!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function commencerGlisser(p: { x: number; y: number }, cible: string | null) {
    geste = {
      x0: p.x,
      y0: p.y,
      fenetre0: { ...fenetre },
      defile0: defilement?.scrollTop ?? 0,
      bouge: false,
      cible,
      vitesse: 0,
      dernier: { x: p.x, t: performance.now() },
    }
  }

  function appui(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    cancelAnimationFrame(animation)
    cancelAnimationFrame(inertie)
    // Keep receiving this finger's moves outside the timeline (not always allowed).
    try {
      zone!.setPointerCapture(e.pointerId)
    } catch {
      /* the gesture still works inside */
    }
    const p = local(e)
    pointeurs.set(e.pointerId, p)
    if (pointeurs.size === 1) {
      const cible = (e.target as Element).closest<HTMLElement>('[data-id]')?.dataset.id ?? null
      commencerGlisser(p, cible)
    } else if (pointeurs.size === 2) {
      const [a, b] = [...pointeurs.values()]
      pincement = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        pos: fenetre.debut + ((a.x + b.x) / 2) * (portee / largeur),
        portee,
      }
      geste = undefined
    }
  }

  function mouvement(e: PointerEvent) {
    if (!pointeurs.has(e.pointerId)) return
    const p = local(e)
    pointeurs.set(e.pointerId, p)
    if (pincement && pointeurs.size >= 2) {
      const [a, b] = [...pointeurs.values()]
      const distance = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y))
      const nouvelle = Math.min(
        1,
        Math.max(PORTEE_MIN, (pincement.portee * pincement.distance) / distance),
      )
      const centre = (a.x + b.x) / 2
      fenetre = borner(
        pincement.pos - (centre / largeur) * nouvelle,
        pincement.pos - (centre / largeur) * nouvelle + nouvelle,
      )
      return
    }
    if (!geste) return
    const dx = p.x - geste.x0
    const dy = p.y - geste.y0
    if (!geste.bouge && Math.hypot(dx, dy) > 5) geste.bouge = true
    if (!geste.bouge) return
    const ppu0 = largeur / (geste.fenetre0.fin - geste.fenetre0.debut)
    fenetre = borner(geste.fenetre0.debut - dx / ppu0, geste.fenetre0.fin - dx / ppu0)
    if (defilement) defilement.scrollTop = geste.defile0 - dy
    const t = performance.now()
    const dt = Math.max(1, t - geste.dernier.t)
    geste.vitesse = 0.8 * ((p.x - geste.dernier.x) / dt) + 0.2 * geste.vitesse
    geste.dernier = { x: p.x, t }
  }

  function relache(e: PointerEvent) {
    if (!pointeurs.has(e.pointerId)) return
    pointeurs.delete(e.pointerId)
    if (pincement) {
      if (pointeurs.size < 2) pincement = undefined
      if (pointeurs.size === 1) commencerGlisser([...pointeurs.values()][0], null)
      if (geste) geste.bouge = true // the remaining finger only moves
      return
    }
    const g = geste
    geste = undefined
    if (!g || e.type === 'pointercancel') return
    if (!g.bouge) {
      if (g.cible) onouvrir(g.cible)
      else choisirAnnee(fenetre.debut + local(e).x / ppu)
      return
    }
    // A flick keeps moving for a moment.
    let v = performance.now() - g.dernier.t < 80 ? g.vitesse : 0
    const glisse = () => {
      if (Math.abs(v) < 0.02) return
      deplacer(-v * 16)
      v *= 0.93
      inertie = requestAnimationFrame(glisse)
    }
    inertie = requestAnimationFrame(glisse)
  }

  // The wheel: zoom (or a trackpad pinch); sideways scrolling moves in time;
  // up and down scrolls the lanes when they do not all fit.
  $effect(() => {
    const el = zone
    if (!el) return
    const roue = (e: WheelEvent) => {
      const ancre = e.clientX - el.getBoundingClientRect().left
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        e.preventDefault()
        deplacer(e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX)
        return
      }
      const deborde = defilement && defilement.scrollHeight > defilement.clientHeight + 2
      if (deborde && !e.ctrlKey && !e.metaKey) return // native vertical scroll
      e.preventDefault()
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      zoomer(Math.exp(d * (e.ctrlKey ? 0.01 : 0.0025)), ancre)
    }
    el.addEventListener('wheel', roue, { passive: false })
    return () => el.removeEventListener('wheel', roue)
  })

  function clavier(e: KeyboardEvent) {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => deplacer(-largeur * 0.15),
      ArrowRight: () => deplacer(largeur * 0.15),
      '+': () => zoomer(0.6, largeur / 2, true),
      '=': () => zoomer(0.6, largeur / 2, true),
      '-': () => zoomer(1 / 0.6, largeur / 2, true),
    }
    if (!actions[e.key]) return
    e.preventDefault()
    actions[e.key]()
  }

  // --- Bringing an item into view -------------------------------------------

  $effect(() => {
    const demande = focus
    if (!demande) return
    untrack(() => {
      const periode = donnees.periodes.find((p) => p.id === demande.id)
      const evenement = donnees.evenements.find((e) => e.id === demande.id)
      const marque = marques.find((m) => m.id === demande.id)
      const debutItem = periode?.debut ?? evenement?.debut ?? marque?.debut
      if (debutItem === undefined) return
      const finItem = periode ? (periode.fin ?? FIN) : (evenement?.fin ?? marque?.fin ?? debutItem)
      const d = position(debutItem)
      const f = position(finItem)
      const requis = (periode?.niveau ?? evenement?.niveau ?? 1) as 1 | 2 | 3
      let p = portee
      if (SEUILS[requis] > ppu) p = largeur / (SEUILS[requis] * 1.08)
      p = Math.max(p, Math.min(1, (f - d) * 1.3))
      const visible = d >= fenetre.debut && f <= fenetre.fin && p === portee
      if (!visible) animer(borner((d + f) / 2 - p / 2, (d + f) / 2 + p / 2))
      void tick().then(() =>
        setTimeout(
          () =>
            defilement
              ?.querySelector(`[data-id="${CSS.escape(demande.id)}"]`)
              ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
          visible ? 0 : 420,
        ),
      )
    })
  })

  const etiquetteBarre = (p: PeriodeMonde) =>
    `${p.nom}, ${p.approx ? 'vers ' : ''}${formaterAnnee(p.debut)} – ${p.fin === null ? "aujourd'hui" : formaterAnnee(p.fin)}`
</script>

<section class="frise" aria-label={titre}>
  <div class="entete" aria-hidden="true">
    <div class="eres">
      {#each eres as e (e.nom)}
        {@const g = x(position(e.debut))}
        {@const d = x(position(e.fin ?? FIN))}
        {#if d > 0 && g < largeur}
          {@const vg = Math.max(g, 0)}
          {@const vd = Math.min(d, largeur)}
          <span class="ere" class:partie={'partie' in e} style:left="{g}px" style:width="{d - g}px">
            {#if mesurer(e.nom, POLICE_MARQUE) + 12 < vd - vg}
              <span class="nom-ere" style:left="{(vg + vd) / 2 - g}px">{e.nom}</span>
            {/if}
          </span>
        {/if}
      {/each}
    </div>
    <div class="axe">
      {#each ticks as t (t)}
        <span
          class="tick"
          class:cache={Math.abs(x(position(t)) - xAnnee) < demiBadge + 22 ||
            x(position(t)) < 22 ||
            x(position(t)) > largeur - 22}
          style:left="{x(position(t))}px"
        >
          {libelleGraduation(t)}
        </span>
      {/each}
      {#if xAnnee >= 0 && xAnnee <= largeur}
        <span
          class="repere-annee"
          style:left="{Math.min(Math.max(xAnnee, demiBadge), largeur - demiBadge)}px"
        >
          {formaterAnnee(annee)}
        </span>
      {/if}
    </div>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class="zone"
    bind:this={zone}
    role="application"
    aria-label="Frise : glisser pour avancer dans le temps, pincer pour zoomer"
    tabindex="0"
    onpointerdown={appui}
    onpointermove={mouvement}
    onpointerup={relache}
    onpointercancel={relache}
    onkeydown={clavier}
  >
    <div class="grille" aria-hidden="true">
      {#each ticks as t (t)}
        <span style:left="{x(position(t))}px"></span>
      {/each}
    </div>

    <div class="defilement" bind:this={defilement}>
      <div class="couloirs" style:height="{hauteurTotale}px">
        {#each couloirs as c (c.region.id)}
          <div
            class="couloir"
            style:top="{c.haut}px"
            style:height="{c.hauteur}px"
            style:--couleur={c.region.couleur}
          >
            <div class="tete">
              {#each marquesDe(c.region) as m (m.id)}
                {#if m.fin !== undefined}
                  <span
                    class="duree {m.sorte}"
                    style:left="{m.x}px"
                    style:width="{Math.max(2, m.fin - m.x)}px"
                    style:--teinte={m.couleur}
                  ></span>
                {/if}
                <button
                  type="button"
                  class="marque {m.sorte}"
                  class:choisie={m.id === selection}
                  data-id={m.id}
                  style:left="{m.x}px"
                  style:--teinte={m.couleur}
                  title={m.nom}
                  aria-label={m.nom}
                  onclick={(e) => e.detail === 0 && onouvrir(m.id)}
                >
                  <span class="symbole"></span>
                  {#if m.texte}<span class="nom-marque">{m.texte}</span>{/if}
                </button>
              {/each}
              <span class="nom-couloir">{c.region.nom}</span>
            </div>
            {#each dessiner(barres.get(c.region.id) ?? []) as d (d.barre.periode.id)}
              {@const p = d.barre.periode}
              <button
                type="button"
                class="barre {p.type}"
                class:approx={p.approx && d.largeur > 50}
                class:en-cours={p.fin === null}
                class:choisie={p.id === selection}
                class:mineure={p.niveau === 3}
                data-id={p.id}
                style:left="{d.gauche}px"
                style:width="{d.largeur}px"
                style:top="{TETE + d.barre.ligne * LIGNE}px"
                style:height="{BARRE}px"
                title={etiquetteBarre(p)}
                aria-label={etiquetteBarre(p)}
                onclick={(e) => e.detail === 0 && onouvrir(p.id)}
              >
                {#if d.texte}
                  <span
                    class="nom-barre"
                    class:dehors={d.dehors}
                    class:petit={d.petit}
                    style:left={d.dehors ? `${d.largeur + 5}px` : `${d.decalage + d.retrait}px`}
                  >
                    {d.texte}
                  </span>
                {/if}
              </button>
            {/each}
          </div>
        {/each}
      </div>
    </div>

    {#if xAnnee >= 0 && xAnnee <= largeur}
      <div class="ligne-annee" style:left="{xAnnee}px" aria-hidden="true"></div>
    {/if}
  </div>

  <footer class="pied">
    <div class="annee" aria-live="polite">
      <span class="nombre">{affichage.nombre}</span>
      <span class="ere-annee">{affichage.ere}</span>
    </div>
    <div class="pendant">
      {#if pendant.length}<span class="titre-pendant">Pendant ce temps-là…</span>{/if}
      <ul>
        {#each pendant as p (p.region.id)}
          {#each p.periodes as q (q.id)}
            <li>
              <button
                type="button"
                style:--couleur={p.region.couleur}
                title="{p.region.nom} : {q.nom}"
                onclick={() => onouvrir(q.id)}
              >
                <span class="point"></span>{q.nom}
              </button>
            </li>
          {/each}
        {/each}
      </ul>
    </div>
    <div class="zoom">
      <button
        type="button"
        aria-label="Dézoomer"
        onclick={() => zoomer(1 / 0.55, largeur / 2, true)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
      </button>
      <button
        type="button"
        aria-label="Zoomer"
        onclick={() => zoomer(0.55, xAnnee >= 0 && xAnnee <= largeur ? xAnnee : largeur / 2, true)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" /></svg>
      </button>
      <button type="button" class="tout" onclick={() => animer(depart())}> Tout voir </button>
    </div>
  </footer>
</section>

<style>
  .frise {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    padding-top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.4rem);
    background: var(--fond-frise);
    z-index: 2;
    user-select: none;
    -webkit-user-select: none;
  }

  /* --- Eras and axis --- */
  .entete {
    position: relative;
    margin: 0 0.75rem;
    height: 2.75rem;
    flex: none;
  }
  .eres,
  .axe {
    position: absolute;
    left: 0;
    right: 0;
    overflow: hidden;
  }
  .eres {
    top: 0;
    height: 1.25rem;
  }
  .axe {
    top: 1.35rem;
    height: 1.4rem;
    border-bottom: 1px solid var(--bordure-forte);
  }
  .ere {
    position: absolute;
    top: 0;
    bottom: 0;
    box-sizing: border-box;
    border-left: 1px solid var(--bordure-forte);
    background: color-mix(in srgb, var(--texte) 4%, transparent);
  }
  .ere:nth-child(even) {
    background: color-mix(in srgb, var(--texte) 7%, transparent);
  }
  .nom-ere {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    white-space: nowrap;
    font-family: var(--police-titre);
    font-style: italic;
    font-size: 0.8rem;
    color: var(--texte-doux);
  }
  .ere.partie .nom-ere {
    font-size: 0.74rem;
  }
  .tick {
    position: absolute;
    bottom: 0.2rem;
    transform: translateX(-50%);
    font-size: 0.72rem;
    font-variant-numeric: tabular-nums;
    color: var(--texte-doux);
    white-space: nowrap;
  }
  .tick.cache {
    visibility: hidden;
  }
  .repere-annee {
    position: absolute;
    bottom: -0.05rem;
    transform: translateX(-50%);
    padding: 0.05rem 0.4rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--surface-forte);
    font-size: 0.72rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* --- Lanes --- */
  .zone {
    position: relative;
    flex: 1;
    margin: 0 0.75rem;
    min-height: 0;
    touch-action: none;
    outline: none;
    cursor: grab;
  }
  .zone:active {
    cursor: grabbing;
  }
  .zone:focus-visible {
    box-shadow: inset 0 0 0 2px var(--accent-doux);
  }
  .grille span {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
    background: var(--bordure);
  }
  .defilement {
    position: absolute;
    inset: 0;
    overflow-x: hidden;
    overflow-y: auto;
    scrollbar-width: thin;
  }
  .couloirs {
    position: relative;
    overflow: hidden;
  }
  .couloir {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 1px solid color-mix(in srgb, var(--couleur) 30%, transparent);
    background: linear-gradient(
      color-mix(in srgb, var(--couleur) 7%, transparent),
      transparent 70%
    );
  }

  .tete {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 22px;
  }
  .nom-couloir {
    position: absolute;
    top: 3px;
    left: 0;
    padding: 0 0.55rem 0 0.15rem;
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    line-height: 16px;
    color: color-mix(in srgb, var(--couleur) 80%, var(--texte));
    background: linear-gradient(to right, var(--fond-frise) 85%, transparent);
    pointer-events: none;
    white-space: nowrap;
  }

  .marque {
    position: absolute;
    top: 3px;
    height: 16px;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0;
    margin-left: -5px;
    background: none;
    border: none;
    color: inherit;
    cursor: pointer;
    white-space: nowrap;
  }
  .symbole {
    flex: none;
    width: 9px;
    height: 9px;
    box-sizing: border-box;
  }
  .evenement .symbole {
    transform: rotate(45deg) scale(0.85);
    background: var(--surface-forte);
    border: 2px solid color-mix(in srgb, var(--teinte) 85%, var(--texte));
  }
  .fiche .symbole {
    border-radius: 50%;
    background: var(--teinte);
    box-shadow: 0 0 0 2px var(--surface-forte);
  }
  .marque.choisie .symbole {
    box-shadow: 0 0 0 4px var(--accent-doux);
  }
  .evenement.choisie .symbole {
    background: color-mix(in srgb, var(--teinte) 85%, var(--texte));
  }
  .nom-marque {
    font-size: 11.5px;
    color: var(--texte-doux);
  }
  .fiche .nom-marque {
    color: var(--texte);
  }
  .marque:hover .nom-marque {
    color: var(--texte);
  }
  .duree {
    position: absolute;
    top: 10px;
    height: 2px;
    border-radius: 1px;
    background: color-mix(in srgb, var(--teinte) 55%, transparent);
  }

  .barre {
    position: absolute;
    box-sizing: border-box;
    padding: 0;
    border: 1px solid color-mix(in srgb, var(--couleur) 55%, transparent);
    border-radius: 5px;
    background: color-mix(in srgb, var(--couleur) 24%, var(--fond-frise));
    color: color-mix(in srgb, var(--couleur) 55%, var(--texte));
    cursor: pointer;
    transition:
      top 0.25s ease,
      background 0.15s;
  }
  .barre:hover {
    background: color-mix(in srgb, var(--couleur) 36%, var(--fond-frise));
  }
  .barre.mineure {
    background: color-mix(in srgb, var(--couleur) 15%, var(--fond-frise));
  }
  /* Periods that are not states (the slave trade, the Silk Road…) and the
     movements of a theme: hatched. */
  .barre.periode,
  .barre.mouvement {
    background: repeating-linear-gradient(
      -45deg,
      color-mix(in srgb, var(--couleur) 22%, var(--fond-frise)) 0 6px,
      color-mix(in srgb, var(--couleur) 10%, var(--fond-frise)) 6px 10px
    );
  }
  /* A long work of a theme (the Bible, the Upanishads): a dotted outline. */
  .barre.oeuvre {
    border-style: dotted;
    border-width: 1.5px;
  }
  /* Approximate dates: the ends fade out. */
  .barre.approx {
    -webkit-mask-image: linear-gradient(
      to right,
      transparent,
      #000 14px,
      #000 calc(100% - 14px),
      transparent
    );
    mask-image: linear-gradient(
      to right,
      transparent,
      #000 14px,
      #000 calc(100% - 14px),
      transparent
    );
  }
  .barre.approx.en-cours {
    -webkit-mask-image: linear-gradient(to right, transparent, #000 14px);
    mask-image: linear-gradient(to right, transparent, #000 14px);
  }
  .barre.en-cours {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
    border-right-style: dashed;
  }
  .barre.choisie {
    background: color-mix(in srgb, var(--couleur) 55%, var(--fond-frise));
    border-color: color-mix(in srgb, var(--couleur) 80%, var(--texte));
    color: color-mix(in srgb, var(--couleur) 20%, var(--texte));
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--couleur) 35%, transparent);
    z-index: 1;
  }
  .nom-barre {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    font-family: var(--police-titre);
    font-weight: 500;
    font-size: 13px;
    line-height: 1;
    white-space: nowrap;
    pointer-events: none;
  }
  .nom-barre.petit {
    font-size: 11px;
  }
  .nom-barre.dehors {
    color: var(--texte-doux);
  }
  .barre.choisie .nom-barre.dehors {
    color: var(--texte);
  }

  .ligne-annee {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    margin-left: -1px;
    background: var(--accent);
    opacity: 0.75;
    pointer-events: none;
  }

  /* --- Footer: the year and what existed then --- */
  .pied {
    flex: none;
    display: flex;
    align-items: center;
    gap: 1rem;
    margin: 0.4rem 0.75rem calc(max(0.5rem, env(safe-area-inset-bottom)) + 0.2rem);
    padding: 0.55rem 0.9rem;
    background: var(--surface);
    border: 1px solid var(--bordure);
    border-radius: 16px;
    box-shadow: var(--ombre);
    min-width: 0;
  }
  .annee {
    flex: none;
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
  }
  .nombre {
    font-family: var(--police-titre);
    font-size: 1.9rem;
    font-weight: 500;
    line-height: 1;
    font-variant-numeric: lining-nums tabular-nums;
  }
  .ere-annee {
    font-family: var(--police-titre);
    font-style: italic;
    font-size: 0.9rem;
    color: var(--texte-doux);
  }
  .pendant {
    flex: 1;
    min-width: 0;
  }
  .titre-pendant {
    display: block;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  .pendant ul {
    display: flex;
    gap: 0.3rem;
    margin: 0.25rem 0 0;
    padding: 0 0 0.1rem;
    list-style: none;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .pendant button {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--couleur) 35%, transparent);
    background: color-mix(in srgb, var(--couleur) 12%, transparent);
    color: inherit;
    font-family: var(--police-titre);
    font-size: 0.88rem;
    white-space: nowrap;
    cursor: pointer;
  }
  .pendant button:hover {
    background: color-mix(in srgb, var(--couleur) 24%, transparent);
  }
  .point {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--couleur);
  }
  .zoom {
    flex: none;
    display: flex;
    gap: 0.3rem;
  }
  .zoom button {
    height: 2.1rem;
    min-width: 2.1rem;
    display: grid;
    place-items: center;
    padding: 0 0.6rem;
    border-radius: 999px;
    border: 1px solid var(--bordure);
    background: var(--surface-forte);
    color: var(--texte);
    font-size: 0.82rem;
    cursor: pointer;
  }
  .zoom button:hover {
    background: var(--accent-doux);
  }
  .zoom svg {
    width: 1rem;
    height: 1rem;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  @media (max-width: 600px) {
    .entete,
    .zone {
      margin: 0 0.4rem;
    }
    .pied {
      flex-wrap: wrap;
      gap: 0.4rem 0.8rem;
      margin: 0.3rem 0.4rem calc(max(0.4rem, env(safe-area-inset-bottom)) + 0.1rem);
      padding: 0.5rem 0.7rem;
    }
    .pendant {
      order: 3;
      flex-basis: 100%;
    }
    .zoom {
      margin-left: auto;
    }
    .tout {
      display: none !important;
    }
    .nombre {
      font-size: 1.6rem;
    }
    .nom-barre {
      font-size: 12px;
    }
  }
</style>
