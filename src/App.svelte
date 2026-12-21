<script lang="ts">
  import type { Feature, FeatureCollection } from 'geojson'
  import { cadreAutour, pres } from './carte/geometrie'
  import PanneauPays from './interface/PanneauPays.svelte'
  import {
    avecPeriodesEcrites,
    construireFrise,
    marquerDependances,
    type DonneesPeriodes,
    type Lignees,
  } from './pays/frise'
  import { DEBUT_MONDE_ACTUEL } from './frontieres/histoire'
  import Carte from './carte/Carte.svelte'
  import { chargerGeoJSON } from './carte/geojson'
  import type { Cible, PointCapitale, RepereFiche } from './carte/reperes'
  import { Bibliotheque } from './notes/bibliotheque.svelte'
  import type { Edition, LieuConnu } from './notes/edition'
  import Editeur from './interface/Editeur.svelte'
  import MesNotions from './interface/MesNotions.svelte'
  import { Synchronisation } from './notes/synchronisation.svelte'
  import { presence } from './fiches/temporalite'
  import { frontieresHistoire } from './frontieres/histoire'
  import { instantanePour, type Instantane } from './frontieres/instantanes'
  import type { Territoire } from './frontieres/source'
  import CurseurDate from './interface/CurseurDate.svelte'
  import Menu from './interface/Menu.svelte'
  import PanneauFiche from './interface/PanneauFiche.svelte'
  import BasculeVue from './interface/BasculeVue.svelte'
  import Frise from './interface/Frise.svelte'
  import PanneauEpoque from './interface/PanneauEpoque.svelte'
  import PanneauSavoir from './interface/PanneauSavoir.svelte'
  import Recherche from './interface/Recherche.svelte'
  import { construireIndex, type Entree } from './recherche/recherche'
  import {
    anneeSurLaCarte,
    coordsDe,
    friseDuTheme,
    lieuEtAnnee,
    presenceItem,
    IMPORTANCE_NIVEAUX,
    type DonneesTheme,
    type ItemTheme,
    type LieuHistorique,
  } from './themes/modele'
  import { formaterAnnee } from './temps/dates'
  import { surLaCarte, type VueCarte } from './frise/contexte'
  import { regionDe, type DonneesFrise, type MarqueFiche } from './frise/modele'
  import { COULEURS_TYPES } from './fiches/couleurs'
  import { cibleDesNotes, notesParCible } from './notions/notesSur'
  import { creerGraphe, notionDeFiche, notionsDeReference } from './notions/notions'
  import PanneauTerritoire from './interface/PanneauTerritoire.svelte'
  import Geographie from './interface/Geographie.svelte'
  import { cadreDe, creerJeu } from './quiz/jeu.svelte'
  import {
    questionsCapitales,
    questionsFleuves,
    questionsPays,
    type Fleuve,
    type ListeFleuves,
    type Question,
    type SorteJeu,
  } from './quiz/quiz'
  import type { DonneesMonde, DonneesVilles } from './monde/monde'
  import { suivreConnexion } from './lib/connexion.svelte'
  import { preparerHorsLigne } from './lib/horsLigne.svelte'
  import { suivreMisesAJour } from './lib/miseAJour.svelte'
  import { ecrireAdresse, lireAdresse, vueDe, type Vue } from './onglets/adresse'
  import { ONGLETS_THEMES, ongletDe, vueParDefaut, type IdOnglet } from './onglets/onglets'
  import { DEBUT, FIN } from './temps/echelle'
  import {
    capitaleA,
    cleTerritoire,
    entitePour,
    lieuDeLEntite,
    nomFrancais,
    type DonneesTerritoires,
  } from './territoires/territoires'

  const source = frontieresHistoire
  const connexion = suivreConnexion()

  // The tab and the open fiche live in the address (#histoire/fiche/<id>), so
  // the browser's back button goes back to the previous fiche.
  const depart = lireAdresse(location.hash)
  let onglet: IdOnglet = $state(depart.onglet)
  // History and the theme tabs are seen on the map or on the timeline.
  let vueChoisie: Vue = $state(vueDe(depart))
  const vues = $derived(ongletDe(onglet).vues)
  const vue: Vue = $derived(vues.includes(vueChoisie) ? vueChoisie : vues[0])

  // The app opens on today's world.
  let annee = $state(FIN)
  let instantanes: Instantane[] = $state([])
  let territoire: Territoire | null = $state(null)
  let erreur = $state(false)

  const actuel = $derived(instantanePour(annee, instantanes))

  // Borders shown, loaded from the offline cache: the chosen snapshot in the
  // History tab, today's world in the Geography tab.
  const URL_MONDE = new URL(
    `${import.meta.env.BASE_URL}donnees/monde/pays.geojson`,
    document.baseURI,
  ).href
  const urlFrontieres = $derived(
    onglet === 'geographie'
      ? URL_MONDE
      : actuel && new URL(source.url(actuel), document.baseURI).href,
  )
  let frontieres: FeatureCollection | undefined = $state()
  $effect(() => {
    const url = urlFrontieres
    if (!url) return
    void chargerGeoJSON(url).then((donnees) => {
      // Ignore a file that arrives after the user has already moved on.
      if (urlFrontieres === url) frontieres = donnees
    })
  })

  /** Year the map shows: the chosen one, or today in the Geography tab. */
  const anneeAffichee = $derived(onglet === 'geographie' ? FIN : annee)

  // --- Territories: Wikipedia summaries and capitals --------------------------

  let territoires: DonneesTerritoires | undefined = $state()
  fetch(`${import.meta.env.BASE_URL}donnees/territoires/territoires.json`)
    .then((r) => r.json())
    .then((d: DonneesTerritoires) => (territoires = d))
    .catch(() => console.warn('Fiches des territoires indisponibles'))

  // My notions: the public fiches of contenu/ and those written on this device
  // (notes/bibliotheque.svelte.ts). A fiche with "masque: true" hides the app's
  // notion of the same id from the timelines, the map and the search.
  const depot = new Bibliotheque()
  // ...synced with my private notes repository (notes/synchronisation.svelte.ts).
  const synchro = new Synchronisation(depot)
  $effect(() => {
    if (depot.pret && depot.erreurs.length) {
      console.warn('Fiches à corriger :\n' + depot.erreurs.join('\n'))
    }
  })
  const visible = <T extends { id: string }>(liste: T[]) =>
    depot.masques.size ? liste.filter((x) => !depot.masques.has(x.id)) : liste

  // The world timeline: periods, events, what to remember (donnees/frise/).
  let friseChargee: DonneesFrise | undefined = $state()
  fetch(`${import.meta.env.BASE_URL}donnees/frise/frise.json`)
    .then((r) => r.json())
    .then((d: DonneesFrise) => (friseChargee = d))
    .catch(() => console.warn('Frise indisponible'))
  const frise: DonneesFrise | undefined = $derived(
    friseChargee && {
      ...friseChargee,
      periodes: visible(friseChargee.periodes),
      evenements: visible(friseChargee.evenements),
    },
  )
  const periodeParId = $derived(new Map(frise?.periodes.map((p) => [p.id, p])))
  const evenementParId = $derived(new Map(frise?.evenements.map((e) => [e.id, e])))

  // The theme tabs (Littérature, Philosophie et théologie): their people, works
  // and movements (donnees/themes/). All load at startup, so links between tabs
  // work; the Wikipedia summaries load when one is opened.
  let themesCharges: Partial<Record<IdOnglet, DonneesTheme>> = $state({})
  for (const id of ONGLETS_THEMES) {
    fetch(`${import.meta.env.BASE_URL}donnees/themes/${id}/${id}.json`)
      .then((r) => r.json())
      .then((d: DonneesTheme) => (themesCharges = { ...themesCharges, [id]: d }))
      .catch(() => console.warn(`Onglet ${id} indisponible`))
  }
  const themes: Partial<Record<IdOnglet, DonneesTheme>> = $derived(
    Object.fromEntries(
      Object.entries(themesCharges).map(([id, t]) => [id, { ...t, items: visible(t.items) }]),
    ),
  )
  const listeThemes = $derived(ONGLETS_THEMES.flatMap((id) => themes[id] ?? []))
  const themeCourant = $derived(themes[onglet])
  const friseTheme = $derived(themeCourant && friseDuTheme(themeCourant))
  const itemsParTheme = $derived(
    new Map(listeThemes.map((t) => [t.id, new Map(t.items.map((i) => [i.id, i]))])),
  )
  /** A theme's item: in the current tab first, then in the others. */
  function trouverSavoir(id: string): { item: ItemTheme; theme: DonneesTheme } | undefined {
    for (const t of themeCourant ? [themeCourant, ...listeThemes] : listeThemes) {
      const item = itemsParTheme.get(t.id)?.get(id)
      if (item) return { item, theme: t }
    }
  }
  let resumes: Record<string, Record<string, string>> = $state({})
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- requests made, not shown
  const resumesDemandes = new Set<string>()
  function chargerResumes(theme: string) {
    if (resumesDemandes.has(theme)) return
    resumesDemandes.add(theme)
    fetch(`${import.meta.env.BASE_URL}donnees/themes/${theme}/resumes.json`)
      .then((r) => r.json())
      .then((d: Record<string, string>) => (resumes = { ...resumes, [theme]: d }))
      .catch(() => resumesDemandes.delete(theme))
  }

  // Today's countries and capitals (Natural Earth).
  let monde: DonneesMonde | undefined = $state()
  fetch(`${import.meta.env.BASE_URL}donnees/monde/pays.json`)
    .then((r) => r.json())
    .then((d: DonneesMonde) => (monde = d))
    .catch(() => console.warn('Pays actuels indisponibles'))
  const paysParIso = $derived(new Map(monde?.pays.map((p) => [p.iso, p])))
  const paysParWikidata = $derived(new Map(monde?.pays.map((p) => [p.wikidata, p])))

  // Today's borders (to find the country under a tap) and each country's
  // lineage of states (its timeline).
  let formesPays: Feature[] = $state([])
  void chargerGeoJSON(URL_MONDE).then((d) => (formesPays = d.features))
  let lignees: Lignees | undefined = $state()
  fetch(`${import.meta.env.BASE_URL}donnees/monde/lignees.json`)
    .then((r) => r.json())
    .then((d: Lignees) => (lignees = d))
    .catch(() => console.warn('Lignées des pays indisponibles'))
  // Colonies, protectorates, mandates… written by hand (donnees/monde/periodes.yaml).
  let periodesEcrites: DonneesPeriodes | undefined = $state()
  fetch(`${import.meta.env.BASE_URL}donnees/monde/periodes.json`)
    .then((r) => r.json())
    .then((d: DonneesPeriodes) => (periodesEcrites = d))
    .catch(() => console.warn('Périodes écrites des pays indisponibles'))

  // --- Geography tab: countries, capitals and rivers, and their games --------

  /** The panel shown in the Geography tab, and which rivers. */
  let modeGeo: SorteJeu = $state('pays')
  let listeFleuves: ListeFleuves = $state('monde')

  // The rivers (donnees/monde/fleuves.geojson), loaded the first time the tab opens.
  let fleuvesDuMonde: FeatureCollection | undefined = $state()
  let fleuvesDemandes = false
  $effect(() => {
    if (onglet !== 'geographie' || fleuvesDemandes) return
    fleuvesDemandes = true
    void chargerGeoJSON(`${import.meta.env.BASE_URL}donnees/monde/fleuves.geojson`)
      .then((d) => (fleuvesDuMonde = d))
      .catch(() => {
        fleuvesDemandes = false
        console.warn('Fleuves indisponibles')
      })
  })
  const fleuves = $derived((fleuvesDuMonde?.features ?? []).map((f) => f.properties as Fleuve))

  // Countries without a shape on the map (Vatican, Monaco, Malta…): played as a dot.
  const paysSansForme = $derived.by(() => {
    const formes = new Set(formesPays.map((f) => f.properties?.iso as string | undefined))
    return new Set((monde?.pays ?? []).filter((p) => !formes.has(p.iso)).map((p) => p.iso))
  })
  const questionsGeo = $derived<Record<SorteJeu, Question[]>>({
    pays: questionsPays(monde?.pays ?? []),
    capitales: questionsCapitales(monde?.pays ?? []),
    fleuves: questionsFleuves(fleuves),
  })

  // What the map shows in each panel: the countries' names (largest first, so
  // they keep their room), the capitals' names, or the rivers of a list.
  // The size of a country's frame, enough to tell large from small.
  const aireDe = (f: Feature) => {
    const g = f.geometry
    const anneaux =
      g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []
    const points = anneaux.flat()
    if (!points.length) return 0
    const xs = points.map((p) => p[0])
    const ys = points.map((p) => p[1])
    return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
  }
  const nomsDesPays = $derived.by(() => {
    const aires = new Map(formesPays.map((f) => [f.properties?.iso as string, aireDe(f)]))
    return (monde?.pays ?? [])
      .toSorted((a, b) => (aires.get(b.iso) ?? 0) - (aires.get(a.iso) ?? 0))
      .map((p) => ({ nom: p.nom, coords: p.etiquette ?? p.capitale.coords }))
  })

  const jeu = creerJeu({
    questions: (sorte) => questionsGeo[sorte],
    petits: () => paysSansForme,
    // Countries: framed by their capitals (Russia's label lies far in Siberia).
    // Rivers: the frame of all their courses.
    cadre: (sorte, questions) => {
      if (sorte === 'pays') {
        const capitales = questions.flatMap((q) => {
          const c = paysParIso.get(q.id)?.capitale.coords
          return c ? [c] : []
        })
        return capitales.length ? cadreDe(capitales) : undefined
      }
      if (sorte !== 'fleuves') return undefined
      const ids = new Set(questions.map((q) => q.id))
      const cadres = fleuves.filter((f) => ids.has(f.id)).map((f) => f.cadre)
      if (!cadres.length) return undefined
      return [
        Math.min(...cadres.map((c) => c[0])) - 1,
        Math.min(...cadres.map((c) => c[1])) - 1,
        Math.max(...cadres.map((c) => c[2])) + 1,
        Math.max(...cadres.map((c) => c[3])) + 1,
      ]
    },
  })
  const quizEnCours = $derived(onglet === 'geographie' && jeu.ecran !== 'choix')

  const fleuvesAffiches: FeatureCollection | undefined = $derived.by(() => {
    if (onglet !== 'geographie' || !fleuvesDuMonde) return undefined
    const partie = jeu.partie
    let garder: (f: Fleuve) => boolean
    if (quizEnCours && partie?.sorte === 'fleuves') {
      const ids = new Set(partie.questions.map((q) => q.id))
      garder = (f) => ids.has(f.id)
    } else if (!quizEnCours && modeGeo === 'fleuves') {
      garder = (f) => f.listes.split(',').includes(listeFleuves)
    } else return undefined
    return {
      type: 'FeatureCollection',
      features: fleuvesDuMonde.features.filter((f) => garder(f.properties as Fleuve)),
    }
  })
  const nomsGeo = $derived(
    onglet !== 'geographie' || quizEnCours
      ? {}
      : modeGeo === 'pays'
        ? { pays: nomsDesPays }
        : modeGeo === 'capitales'
          ? { capitales: true }
          : { fleuves: true },
  )

  // Choosing a list of rivers frames it.
  const CADRES_FLEUVES: Record<ListeFleuves, [number, number, number, number]> = {
    france: [-5, 42, 8.5, 51.2],
    europe: [-10, 36, 55, 66],
    monde: [-160, -45, 160, 70],
  }
  function choisirFleuves(liste: ListeFleuves) {
    listeFleuves = liste
    cible = { zone: CADRES_FLEUVES[liste], demande: Date.now() }
  }
  $effect(() => {
    if (quizEnCours) territoire = null
  })

  // One dot per state of the snapshot whose capital is known at this year.
  const capitales: PointCapitale[] = $derived.by(() => {
    if (!frontieres) return []
    const proprietes = frontieres.features.map((f) => f.properties as Territoire)
    // Today's world: the capitals of today's states.
    if (proprietes.some((p) => p.iso !== undefined)) {
      return proprietes.flatMap((p) => {
        const pays = p.iso ? paysParIso.get(p.iso) : undefined
        return pays && p.nom
          ? [{ nom: pays.capitale.nom, coords: pays.capitale.coords, territoire: p.nom }]
          : []
      })
    }
    if (!territoires) return []
    const cles = new Set(proprietes.map((p) => cleTerritoire(p)))
    return [...cles].flatMap((cle) => {
      const entite = territoires && entitePour(territoires, cle, anneeAffichee)
      const capitale = entite && capitaleA(entite, anneeAffichee)
      return cle && capitale
        ? [{ nom: capitale.nom, coords: capitale.coords, territoire: cle }]
        : []
    })
  })

  // A country of today is found by its Wikidata identifier, a territory of the
  // past by its name on the maps.
  const entiteChoisie = $derived.by(() => {
    if (!territoire || !territoires) return undefined
    if (territoire.wikidata) {
      const entite = territoires.entites[territoire.wikidata]
      return entite && { ...entite, id: territoire.wikidata }
    }
    return entitePour(territoires, cleTerritoire(territoire), anneeAffichee)
  })
  const paysChoisi = $derived.by(() =>
    territoire?.iso ? paysParIso.get(territoire.iso) : undefined,
  )
  const capitaleChoisie = $derived(
    paysChoisi ? paysChoisi.capitale : entiteChoisie && capitaleA(entiteChoisie, anneeAffichee),
  )

  // --- Fiches ---------------------------------------------------------------

  /**
   * My notes on another notion (`notes-sur`), by target: shown inside it under
   * "Mes notes", not as notions of their own (notions/notesSur.ts).
   */
  const notesSur = $derived.by(() =>
    notesParCible(depot.fiches, (id) => depot.parId.has(id) || idsReference.has(id)),
  )
  const notesRepliees = $derived(new Set([...notesSur.values()].flat().map((f) => f.id)))
  /** My fiches as notions of their own: on the map, the timelines, in the network. */
  const fichesPropres = $derived(depot.fiches.filter((f) => !notesRepliees.has(f.id)))

  // Every fiche active at the chosen year, at each of its places.
  const reperesFiches: RepereFiche[] = $derived(
    onglet === 'geographie'
      ? []
      : fichesPropres.flatMap((f) => {
          const p = presence(f, annee)
          if (p === undefined || f.masque) return []
          return f.lieux.flatMap((lieu, i) =>
            lieu.coords
              ? [
                  {
                    cle: `${f.id}#${i}`,
                    id: f.id,
                    titre: f.titre,
                    type: f.type,
                    importance: f.importance,
                    coords: lieu.coords,
                    presence: p,
                  },
                ]
              : [],
          )
        }),
  )
  const nombreDeFiches = $derived(new Set(reperesFiches.map((r) => r.id)).size)
  // In a theme tab, its people, works and events of the chosen year, where they
  // were born or took place (my fiche of the same id takes their place).
  const reperes: RepereFiche[] = $derived(
    themeCourant
      ? [
          ...reperesFiches,
          ...themeCourant.items.flatMap((i) => {
            const coords = coordsDe(i)
            const p = presenceItem(i, annee, FIN)
            if (!coords || p === undefined || depot.parId.has(i.id)) return []
            const type = i.sorte
            return [
              {
                cle: `${i.id}#t`,
                id: i.id,
                titre: i.nom,
                type,
                importance: IMPORTANCE_NIVEAUX[i.niveau],
                coords,
                presence: p,
              },
            ]
          }),
        ]
      : reperesFiches,
  )

  // The open fiche, from the address.
  let idOuvert = $state(depart.fiche ?? '')
  const ficheChoisie = $derived(depot.parId.get(idOuvert))

  // Every notion the app knows: the reference layer (states, countries) and my
  // fiches, in one network of typed links.
  const fichesNotions = $derived(fichesPropres.filter((f) => !f.masque).map(notionDeFiche))
  const notionsReference = $derived(notionsDeReference(territoires, monde, frise, listeThemes))
  /** Ids of the app's own notions (states, periods, writers…), masked ones included. */
  const idsReference = $derived(
    new Set([
      ...notionsDeReference(territoires, monde, friseChargee, Object.values(themesCharges)).map(
        (n) => n.id,
      ),
    ]),
  )
  const graphe = $derived(creerGraphe(visible(notionsReference), fichesNotions))
  /**
   * My fiche that completes an app notion (same id): shown as "Mes notes" in
   * the app's own panel, so the app's knowledge stays in view.
   */
  const notesOuvertes = $derived(
    ficheChoisie && !ficheChoisie.masque && idsReference.has(ficheChoisie.id)
      ? ficheChoisie
      : undefined,
  )
  /** One of my fiches, alone (not completing an app notion). */
  const ficheOuverte = $derived(notesOuvertes ? undefined : ficheChoisie)
  /** An open notion that is not one of my fiches (a state from Wikidata…). */
  const notionOuverte = $derived(ficheOuverte ? undefined : graphe.parId.get(idOuvert))
  /**
   * An open writer, thinker, work or movement of a theme tab. A period or an
   * event of the world timeline opens as such outside its theme tab.
   */
  const savoirOuvert = $derived.by(() => {
    if (ficheOuverte || !idOuvert) return undefined
    const ici = themeCourant && itemsParTheme.get(themeCourant.id)?.get(idOuvert)
    if (ici) return { item: ici, theme: themeCourant! }
    if (periodeParId.has(idOuvert) || evenementParId.has(idOuvert)) return undefined
    return trouverSavoir(idOuvert)
  })
  $effect(() => {
    if (savoirOuvert) chargerResumes(savoirOuvert.theme.id)
  })

  // Where the open item's place lay in history: the territory under it on the
  // borders map of its time (as a tap on the map would find it), and today's
  // country. "Victor Hugo, born in Besançon: France in 1802; France today."
  let histoireSavoir: LieuHistorique[] = $state([])
  $effect(() => {
    const item = savoirOuvert?.item
    const ou = item && lieuEtAnnee(item, FIN)
    void territoires // again once the names are known
    histoireSavoir = []
    if (!item || !ou || !instantanes.length) return
    const instantane = instantanePour(ou.annee, instantanes)
    const pays = pres(ou.coords, formesPays)?.properties?.iso as string | undefined
    const aujourdhui = pays ? paysParIso.get(pays) : undefined
    const ligneAujourdhui: LieuHistorique[] = aujourdhui
      ? [
          {
            quand: "Aujourd'hui",
            nom: aujourdhui.nom,
            id: aujourdhui.wikidata ? graphe.trouver(aujourdhui.wikidata)?.id : undefined,
          },
        ]
      : []
    if (!instantane || instantane.annee >= DEBUT_MONDE_ACTUEL) {
      histoireSavoir = ligneAujourdhui
      return
    }
    void chargerGeoJSON(new URL(source.url(instantane), document.baseURI).href).then((geo) => {
      if (savoirOuvert?.item !== item) return
      const t = pres(ou.coords, geo.features)?.properties as Territoire | undefined
      const cle = t && cleTerritoire(t)
      const entite = territoires && cle ? entitePour(territoires, cle, ou.annee) : undefined
      const nom = entite
        ? entite.nom.charAt(0).toUpperCase() + entite.nom.slice(1)
        : cle && nomFrancais(territoires, cle)
      const alors: LieuHistorique[] = nom
        ? [
            {
              quand: `${ou.naissance ? 'Naissance,' : 'En'} ${formaterAnnee(ou.annee)}`,
              nom,
              id: entite && graphe.trouver(entite.id)?.id,
              carte: instantane.annee,
            },
          ]
        : []
      // Today's country, when its name differs (Prague: Austria-Hungary, then Czechia).
      histoireSavoir = [...alors, ...ligneAujourdhui.filter((l) => l.nom !== alors[0]?.nom)]
    })
  })
  let cible: Cible | undefined = $state()
  /** Asks the timeline to bring a period, an event or a fiche into view. */
  let focusFrise: { id: string; demande: number } | undefined = $state()

  // My dated fiches on the timeline, in the lane of their place (or of their state).
  const marques: MarqueFiche[] = $derived.by(() => {
    if (!frise) return []
    return fichesPropres.flatMap((f) => {
      if (f.debut === undefined) return []
      const coords = f.lieux.find((l) => l.coords)?.coords
      const etat = f.relations
        .filter((r) => r.type === 'etats')
        .map((r) => graphe.trouver(r.vers)?.id)
        .find((id) => id && periodeParId.has(id))
      const region =
        (coords && regionDe(frise!, coords)) ?? (etat && periodeParId.get(etat)?.region)
      if (!region || periodeParId.has(f.id) || evenementParId.has(f.id)) return []
      return [
        {
          id: f.id,
          titre: f.titre,
          couleur: COULEURS_TYPES[f.type],
          debut: f.debut,
          fin: f.fin,
          region,
        },
      ]
    })
  })

  // On a theme's timeline, my fiches linked to one of its items (by their
  // author, their movement…), in that item's lane; the others of the theme
  // (themes: [cinema]) in a lane of their own, "Mes notions".
  const COULOIR_MIENNES = 'mes-notions'
  const marquesTheme: MarqueFiche[] = $derived.by(() => {
    const items = themeCourant && itemsParTheme.get(themeCourant.id)
    if (!items) return []
    return fichesPropres.flatMap((f) => {
      if (f.debut === undefined || items.has(f.id)) return []
      const lie = f.relations
        .map((r) => graphe.trouver(r.vers)?.id)
        .find((id) => id && items.has(id))
      if (!lie && !f.themes.includes(themeCourant!.id)) return []
      return [
        {
          id: f.id,
          titre: f.titre,
          couleur: COULEURS_TYPES[f.type],
          debut: f.debut,
          fin: f.fin,
          region: lie ? items.get(lie)!.couloir : COULOIR_MIENNES,
        },
      ]
    })
  })
  const friseThemeAvecMiennes = $derived(
    friseTheme && marquesTheme.some((m) => m.region === COULOIR_MIENNES)
      ? {
          ...friseTheme,
          regions: [
            ...friseTheme.regions,
            { id: COULOIR_MIENNES, nom: 'Mes notions', couleur: '#c08a4a', zones: [] },
          ],
        }
      : friseTheme,
  )

  /**
   * Brings a fiche into view: if it is not visible at the current year, the date
   * jumps to it and the map moves to its place. `toujoursDeplacer` moves the map
   * even when it is already visible (opening from a link in the text).
   */
  function montrer(id: string, toujoursDeplacer: boolean) {
    const fiche = depot.parId.get(id)
    if (!fiche) return montrerSavoir(id, toujoursDeplacer)
    const invisible = fiche.debut !== undefined && presence(fiche, annee) === undefined
    if (invisible) annee = Math.min(FIN, Math.max(DEBUT, fiche.debut === 0 ? 1 : fiche.debut!))
    const lieu = fiche.lieux.find((l) => l.coords)
    if (lieu?.coords && (invisible || toujoursDeplacer)) {
      cible = { coords: lieu.coords, demande: Date.now() }
    }
  }

  /** The same for a theme's item: the year of its life, the place of its birth. */
  function montrerSavoir(id: string, toujoursDeplacer: boolean) {
    if (!themeCourant) return
    const item = itemsParTheme.get(themeCourant.id)?.get(id)
    if (!item) return
    const invisible = presenceItem(item, annee, FIN) === undefined
    if (invisible) annee = Math.min(FIN, Math.max(DEBUT, anneeSurLaCarte(item, FIN)))
    const coords = coordsDe(item)
    if (coords && (invisible || toujoursDeplacer)) cible = { coords, demande: Date.now() }
  }

  // Address changes (back button, shared link) open the matching fiche.
  $effect(() => {
    const suivre = () => {
      const nouvel = lireAdresse(location.hash).onglet
      if (nouvel !== onglet) {
        territoire = null
        if (!garderPays) isoOuvert = null
        if (onglet === 'geographie') jeu.quitter()
      }
      garderPays = false
      onglet = nouvel
      const adresse = lireAdresse(location.hash)
      vueChoisie = vueDe(adresse)
      idOuvert = adresse.fiche ?? ''
      if (idOuvert && vue === 'frise') {
        // Tapped on the timeline: it is already in view, the timeline stays still.
        if (idOuvert !== ouvertSurLaFrise) focusFrise = { id: idOuvert, demande: Date.now() }
      } else if (idOuvert === resultatAMontrer) montrerResultat(idOuvert)
      else if (idOuvert) montrer(idOuvert, false)
      ouvertSurLaFrise = ''
      resultatAMontrer = ''
    }
    window.addEventListener('hashchange', suivre)
    return () => window.removeEventListener('hashchange', suivre)
  })

  // A fiche in the address at startup (shared link, reload).
  if (depart.fiche && vueDe(depart) === 'frise') focusFrise = { id: depart.fiche, demande: 0 }
  else if (depart.fiche) montrer(depart.fiche, false)

  // My notes on another notion open that notion, where they are shown.
  $effect(() => {
    const cible = notesRepliees.has(idOuvert)
      ? cibleDesNotes(depot.parId.get(idOuvert)!)
      : undefined
    if (cible) location.replace(ecrireAdresse({ onglet, vue, fiche: cible }))
  })

  /** A fiche opened by a tap on the timeline (it needs no moving). */
  let ouvertSurLaFrise = ''

  /** Opens a fiche, from a marker on the map or the timeline, or from a link in a fiche. */
  function ouvrirFiche(id: string, depuisLaCarte = false) {
    if (!depot.parId.has(id) && !graphe.parId.has(id)) return
    territoire = null
    mesNotions = false
    // On the timeline, the change of address brings it into view.
    if (vue === 'frise') ouvertSurLaFrise = depuisLaCarte ? id : ''
    else if (!depuisLaCarte) montrer(id, true)
    location.hash = ecrireAdresse({ onglet, vue, fiche: id })
  }

  function fermerFiche() {
    history.pushState(
      null,
      '',
      location.pathname + location.search + ecrireAdresse({ onglet, vue }),
    )
    idOuvert = ''
  }

  /** Map or timeline: the open fiche stays open. */
  function choisirVue(v: Vue) {
    if (v === vue) return
    if (v === 'carte') isoOuvert = null
    location.hash = ecrireAdresse({ onglet, vue: v, fiche: idOuvert || undefined })
  }

  /**
   * "Voir sur la carte" from a period, an event or a theme's item: its year,
   * its place. A theme tab shows it on its own map, the others on History's.
   */
  function voirSurLaCarte(lieu: VueCarte) {
    annee = Math.min(FIN, Math.max(DEBUT, lieu.annee))
    if (lieu.zone || lieu.coords)
      cible = { coords: lieu.coords, zone: lieu.zone, demande: Date.now() }
    location.hash = ecrireAdresse({
      onglet: themeCourant ? onglet : 'histoire',
      vue: 'carte',
      fiche: idOuvert || undefined,
    })
  }

  /** "Voir sur la frise": the theme's timeline for its items, the world's for the rest. */
  function voirSurLaFrise(id: string) {
    const duTheme = themeCourant && itemsParTheme.get(themeCourant.id)?.has(id)
    location.hash = ecrireAdresse({
      onglet: duTheme ? onglet : 'histoire',
      vue: 'frise',
      fiche: id,
    })
  }

  // --- Country fiche: the timeline of the country under a tap ---------------

  /** Country whose fiche is open after a tap on the map. */
  let isoOuvert: string | null = $state(null)
  // Set when "Voir sur la carte" moves to the History tab: the fiche stays open.
  let garderPays = false

  /** A territory tapped on the map (null: tapped elsewhere). It replaces an open fiche. */
  function choisirTerritoire(t: Territoire | null, position?: [number, number]) {
    territoire = t
    // No place: new borders cleared the selection, the country fiche stays.
    if (!position) return
    if (t && idOuvert) fermerFiche()
    const forme = t?.iso ? undefined : t ? pres(position, formesPays) : undefined
    const iso = t?.iso ?? (forme?.properties?.iso as string | null | undefined)
    isoOuvert = t && iso ? iso : null
  }

  /** The country shown: tapped on the map, or opened as a notion (from a link). */
  const paysAffiche = $derived.by(() => {
    if (ficheOuverte || savoirOuvert) return undefined
    // A period of the timeline (France since 1792…) opens as a period.
    if (notionOuverte && periodeParId.has(notionOuverte.id)) return undefined
    if (notionOuverte?.wikidata) return paysParWikidata.get(notionOuverte.wikidata)
    return isoOuvert ? paysParIso.get(isoOuvert) : undefined
  })
  // The main cities of the country shown, loaded the first time a country
  // opens. Only on today's map: in 1500, today's cities would be out of place.
  let villesDuMonde: DonneesVilles | undefined = $state()
  let villesDemandees = false
  $effect(() => {
    if (!paysAffiche || villesDemandees) return
    villesDemandees = true
    fetch(`${import.meta.env.BASE_URL}donnees/monde/villes.json`)
      .then((r) => r.json())
      .then((d: DonneesVilles) => (villesDuMonde = d))
      .catch(() => {
        villesDemandees = false
        console.warn('Villes des pays indisponibles')
      })
  })
  const mondeActuel = $derived(
    !!frontieres?.features.some((f) => (f.properties as Territoire).iso !== undefined),
  )
  const villesDuPays = $derived(paysAffiche ? (villesDuMonde?.villes[paysAffiche.iso] ?? []) : [])

  const friseDuPays = $derived.by(() => {
    if (!paysAffiche || !lignees) return []
    const forme = formesPays.find((f) => f.properties?.iso === paysAffiche.iso)
    const frise = avecPeriodesEcrites(
      construireFrise(lignees[paysAffiche.iso] ?? [], territoires, paysAffiche),
      periodesEcrites?.pays[paysAffiche.iso],
    )
    return forme ? marquerDependances(frise, (c) => !!pres(c, [forme])) : frise
  })
  // My fiches in this country: placed inside it, or hung on one of its states.
  const fichesDuPays = $derived.by(() => {
    if (!paysAffiche) return []
    const forme = formesPays.find((f) => f.properties?.iso === paysAffiche.iso)
    const etats = new Set(friseDuPays.map((p) => p.entite?.id).filter(Boolean))
    return fichesPropres
      .filter(
        (f) =>
          (forme && f.lieux.some((l) => l.coords && pres(l.coords, [forme]))) ||
          f.relations.some(
            (r) => r.type === 'etats' && etats.has(graphe.trouver(r.vers)?.wikidata ?? ''),
          ),
      )
      .map(notionDeFiche)
  })
  // What was tapped, when the map shows the past.
  const ici = $derived(
    territoire && onglet === 'histoire' && annee < DEBUT_MONDE_ACTUEL
      ? {
          id: entiteChoisie?.id,
          titre: entiteChoisie
            ? entiteChoisie.nom.charAt(0).toUpperCase() + entiteChoisie.nom.slice(1)
            : nomFrancais(territoires, cleTerritoire(territoire) ?? ''),
          capitale: capitaleChoisie?.nom,
        }
      : undefined,
  )

  function fermerPays() {
    isoOuvert = null
    territoire = null
    if (idOuvert) fermerFiche()
  }

  /** "Voir sur la carte": the History tab at a year, the fiche still open. */
  function voirAnnee(a: number) {
    annee = Math.min(FIN, Math.max(DEBUT, a))
    if (onglet !== 'histoire') {
      garderPays = true
      location.hash = ecrireAdresse({ onglet: 'histoire', fiche: idOuvert || undefined })
    }
  }

  // --- Search: where a result leads (see recherche/recherche.ts) --------------

  /** The result being opened, to bring into view once its tab is shown. */
  let resultatAMontrer = ''

  function indexDeRecherche() {
    return construireIndex({
      graphe,
      monde,
      frise,
      themes: listeThemes,
      periodesPays: periodesEcrites,
      onglet,
      fiches: depot.fiches,
    })
  }

  /**
   * Opens a search result. It stays in the current tab when it lives there
   * (a writer in Littérature, a period in Histoire, a country in Géographie);
   * otherwise it goes to the tab where it lives best: a writer or a thinker to
   * their theme's timeline, a period or an event to the world timeline, a
   * state, a country or a colony to the History map, at its years. The panel
   * opens, and the map or the timeline moves to it.
   */
  function allerA({ destination: d }: Entree) {
    if (d.sorte === 'creer') return nouvelleNotion(d.titre)
    territoire = null
    isoOuvert = null
    mesNotions = false
    if (d.sorte === 'annee') {
      annee = Math.min(FIN, Math.max(DEBUT, d.annee))
      if (onglet === 'geographie') location.hash = ecrireAdresse({ onglet: 'histoire' })
      return
    }
    let vers: IdOnglet = 'histoire'
    let vueVers: Vue = 'carte'
    if (d.sorte === 'savoir') {
      vers = d.onglets[0]
      vueVers = vers === onglet ? vue : vueParDefaut(vers)
    } else if (d.sorte === 'monde') {
      vueVers = onglet === 'histoire' ? vue : 'frise'
    } else if (d.sorte === 'pays') {
      // A country opens as after a tap on the map: its timeline, at the year
      // of the colony found, in Géographie if we are there, else in History.
      if (d.annee !== undefined) annee = Math.min(FIN, Math.max(DEBUT, d.annee))
      const ici: IdOnglet = onglet === 'geographie' ? 'geographie' : 'histoire'
      montrerPays(d.iso)
      if (ici !== onglet || idOuvert) {
        garderPays = true
        location.hash = ecrireAdresse({ onglet: ici })
      }
      isoOuvert = d.iso
      return
    } else if (d.sorte === 'fiche') {
      // My fiche stays in a theme tab whose timeline shows it.
      const dansLeTheme = marquesTheme.some((m) => m.id === d.id)
      if (onglet === 'histoire' || (ongletDe(onglet).theme && dansLeTheme)) vers = onglet
      vueVers = vers === onglet ? vue : 'carte'
    }
    const adresse = ecrireAdresse({ onglet: vers, vue: vueVers, fiche: d.id })
    if (location.hash === adresse) {
      // Already open: only bring it into view.
      if (vueVers === 'frise') focusFrise = { id: d.id, demande: Date.now() }
      else montrerResultat(d.id)
      return
    }
    resultatAMontrer = d.id
    location.hash = adresse
  }

  /** Brings a search result into view on the map: its year and its place. */
  function montrerResultat(id: string) {
    if (depot.parId.has(id) || itemsParTheme.get(themeCourant?.id ?? '')?.has(id)) {
      return montrer(id, true)
    }
    const allerSur = (lieu: Partial<VueCarte>) => {
      if (lieu.annee !== undefined) annee = Math.min(FIN, Math.max(DEBUT, lieu.annee))
      if (lieu.zone || lieu.coords)
        cible = { coords: lieu.coords, zone: lieu.zone, demande: Date.now() }
    }
    const item = periodeParId.get(id) ?? evenementParId.get(id)
    if (item) return allerSur(surLaCarte(item, frise))
    const notion = graphe.parId.get(id)
    const entite = notion?.wikidata ? territoires?.entites[notion.wikidata] : undefined
    if (entite) {
      const lieu = lieuDeLEntite(entite, FIN)
      if (lieu) allerSur(lieu)
    }
  }

  // --- Editing my notions (notes/, interface/Editeur.svelte) ----------------

  /** The notion being edited (null: none). */
  let edition: Edition | null = $state(null)
  /** The "Mes notions" panel. */
  let mesNotions = $state(false)
  /** While a place is chosen on the map: what to do with the point tapped. */
  let choixLieu: ((coords: [number, number]) => void) | null = $state(null)

  function nouvelleNotion(titre = '') {
    edition = {
      depart: {
        titre,
        debut: annee === FIN ? undefined : annee,
        themes: themeCourant ? [themeCourant.id] : [],
      },
    }
  }

  /** Changes one of my fiches. */
  function modifier(id: string) {
    mesNotions = false
    edition = { id }
  }

  /** Completes an app notion: a fiche of mine with its id, filled with what the app knows. */
  function completer(id: string) {
    if (depot.parId.has(id)) return modifier(id)
    const n = graphe.parId.get(id)
    if (!n) return
    const savoir = trouverSavoir(id)
    const item = savoir?.item
    const coords = item ? coordsDe(item) : evenementParId.get(id)?.coords
    const lieu = item?.lieu?.nom ?? item?.naissance?.lieu
    edition = {
      depart: {
        id,
        titre: n.titre,
        type: n.type,
        debut: n.debut,
        fin: n.fin,
        approx: !!n.approx,
        lieux: coords ? [{ nom: lieu ?? '', coords }] : [],
        themes: savoir ? [savoir.theme.id] : [],
        importance: item ? IMPORTANCE_NIVEAUX[item.niveau] : 3,
      },
    }
  }

  function apresEnregistrement(id: string, masque: boolean) {
    edition = null
    if (masque) {
      if (idOuvert === id) fermerFiche()
      mesNotions = true
      return
    }
    if (idOuvert === id) montrer(id, true)
    else ouvrirFiche(id)
  }

  function apresSuppression() {
    edition = null
    if (idOuvert && !depot.parId.has(idOuvert) && !graphe.parId.has(idOuvert)) fermerFiche()
    mesNotions = true
  }

  /** Places the editor can suggest: capitals of today and of history, birthplaces. */
  function lieuxConnus(): LieuConnu[] {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a local list, not state
    const lieux = new Map<string, LieuConnu>()
    const ajouter = (nom: string | undefined, coords: [number, number] | undefined) => {
      if (nom && coords && !lieux.has(nom)) lieux.set(nom, { nom, coords })
    }
    for (const p of monde?.pays ?? []) ajouter(p.capitale.nom, p.capitale.coords)
    for (const e of Object.values(territoires?.entites ?? {})) {
      for (const c of e.capitales) ajouter(c.nom, c.coords)
    }
    for (const p of friseChargee?.periodes ?? []) {
      for (const c of p.capitales ?? []) ajouter(c.nom, c.coords)
    }
    for (const t of listeThemes) {
      for (const i of t.items) {
        ajouter(i.lieu?.nom, i.lieu?.coords)
        ajouter(i.naissance?.lieu, i.naissance?.coords)
      }
    }
    return [...lieux.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  }

  /** Moves the map onto today's country: its whole shape, or its capital. */
  function montrerPays(iso: string) {
    const pays = paysParIso.get(iso)
    if (!pays) return
    const forme = formesPays.find((f) => f.properties?.iso === iso)
    const zone = forme?.geometry ? cadreAutour(forme.geometry, pays.capitale.coords) : undefined
    cible = { zone, coords: zone ? undefined : pays.capitale.coords, demande: Date.now() }
  }

  function choisirOnglet(id: IdOnglet) {
    if (id === onglet) return
    location.hash = ecrireAdresse({ onglet: id })
  }

  source
    .chargerInstantanes()
    .then((liste) => (instantanes = liste))
    .catch(() => (erreur = true))

  // Stores every snapshot's borders for offline use, in the background.
  const horsLigne = preparerHorsLigne(() =>
    instantanes.map((i) => new URL(source.url(i), document.baseURI).href),
  )

  // New versions of the app: applied at launch, or offered in the ☰ menu.
  const miseAJour = suivreMisesAJour()

  const credits = [
    `Frontières : <a href="${source.credit.lien}" target="_blank" rel="noreferrer">${source.credit.nom}</a> (${source.credit.licence})`,
    'Fond, pays actuels et fleuves : <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> (domaine public)',
    'Territoires : <a href="https://www.wikidata.org/" target="_blank" rel="noreferrer">Wikidata</a> (CC0) et <a href="https://fr.wikipedia.org/" target="_blank" rel="noreferrer">Wikipédia</a> (CC BY-SA 4.0)',
    '<a href="https://maplibre.org/" target="_blank" rel="noreferrer">MapLibre</a>',
  ]
</script>

<div
  class="app"
  class:avec-panneau={(!!edition && !choixLieu) ||
    mesNotions ||
    !!ficheOuverte ||
    !!savoirOuvert ||
    !!notionOuverte ||
    !!paysAffiche ||
    !!territoire}
>
  <Carte
    {frontieres}
    {capitales}
    villes={mondeActuel ? villesDuPays : []}
    fleuves={fleuvesAffiches}
    noms={nomsGeo}
    sansCapitales={onglet === 'geographie' && modeGeo === 'fleuves' && !quizEnCours}
    capitaleSelection={capitaleChoisie && {
      nom: capitaleChoisie.nom,
      coords: capitaleChoisie.coords,
      territoire: '',
    }}
    {credits}
    {reperes}
    ficheOuverte={ficheChoisie?.id}
    {cible}
    quiz={onglet === 'geographie' ? jeu.carte : undefined}
    onselection={choisirTerritoire}
    onpointage={choixLieu
      ? (position) => {
          choixLieu?.(position)
          choixLieu = null
        }
      : undefined}
    onfiche={(id) => ouvrirFiche(id, true)}
  />

  <h1 class="visuellement-cache">Encyclopédie</h1>
  <Menu
    {onglet}
    enLigne={connexion.enLigne}
    {horsLigne}
    {miseAJour}
    onchoisir={choisirOnglet}
    actions={[
      {
        nom: 'Mes notions',
        description: synchro.resume,
        onclick: () => {
          edition = null
          mesNotions = true
        },
      },
    ]}
  >
    {#if vues.length > 1}<BasculeVue {vue} onchoisir={choisirVue} />{/if}
    <Recherche index={indexDeRecherche} onchoisir={allerA} creer />
  </Menu>

  {#if vue === 'frise' && ongletDe(onglet).theme}
    {#if themeCourant && friseTheme}
      {#key onglet}
        <Frise
          donnees={friseThemeAvecMiennes!}
          bind:annee
          marques={marquesTheme}
          selection={idOuvert || undefined}
          focus={focusFrise}
          etendue={themeCourant.etendue}
          etendueTelephone={[1450, FIN]}
          titre="Frise : {themeCourant.nom}"
          importantsDabord
          onouvrir={(id) => ouvrirFiche(id, true)}
        />
      {/key}
    {:else}
      <p class="erreur">Chargement de la frise…</p>
    {/if}
  {:else if vue === 'frise'}
    {#if frise}
      <Frise
        donnees={frise}
        bind:annee
        {marques}
        selection={idOuvert || undefined}
        focus={focusFrise}
        onouvrir={(id) => ouvrirFiche(id, true)}
      />
    {:else}
      <p class="erreur">Chargement de la frise…</p>
    {/if}
  {/if}

  {#if erreur}
    <p class="erreur">Impossible de charger la liste des frontières.</p>
  {/if}

  {#if onglet === 'geographie'}
    {#if !territoire && !paysAffiche}
      <Geographie
        {jeu}
        questions={(sorte) => questionsGeo[sorte]}
        mode={modeGeo}
        liste={listeFleuves}
        onmode={(m) => (modeGeo = m)}
        onliste={choisirFleuves}
      />
    {/if}
  {:else if vue === 'carte'}
    <CurseurDate bind:annee {instantanes} {actuel} {nombreDeFiches} />
  {/if}

  {#if edition}
    <div class="edition" class:cachee={!!choixLieu}>
      {#key edition}
        <Editeur
          edition={$state.snapshot(edition)}
          bibliotheque={depot}
          {graphe}
          reference={idsReference}
          index={indexDeRecherche}
          {lieuxConnus}
          carteVisible={onglet === 'geographie' || vue === 'carte'}
          onplacer={(rappel) => (choixLieu = rappel)}
          onenregistre={apresEnregistrement}
          onsupprime={apresSuppression}
          onfermer={() => (edition = null)}
        />
      {/key}
    </div>
    {#if choixLieu}
      <div class="bandeau-lieu" role="status">
        Touchez la carte pour placer le lieu
        <button type="button" onclick={() => (choixLieu = null)}>Annuler</button>
      </div>
    {/if}
  {:else if mesNotions}
    <MesNotions
      bibliotheque={depot}
      {synchro}
      onouvrir={(id) => ouvrirFiche(id)}
      onmodifier={modifier}
      oncreer={() => {
        mesNotions = false
        nouvelleNotion()
      }}
      onfermer={() => (mesNotions = false)}
    />
  {:else if ficheOuverte}
    <PanneauFiche
      fiche={ficheOuverte}
      {depot}
      {graphe}
      {frise}
      savoir={trouverSavoir(ficheOuverte.id)}
      onmodifier={() => modifier(ficheOuverte.id)}
      notesSur={notesSur.get(ficheOuverte.id)}
      onmodifiernote={modifier}
      annee={anneeAffichee}
      onouvrir={(id) => ouvrirFiche(id)}
      onfermer={fermerFiche}
    />
  {:else if savoirOuvert}
    <PanneauSavoir
      item={savoirOuvert.item}
      theme={savoirOuvert.theme}
      {graphe}
      {vue}
      histoire={histoireSavoir}
      resume={resumes[savoirOuvert.theme.id]?.[savoirOuvert.item.id]}
      oncompleter={() => completer(savoirOuvert.item.id)}
      notes={notesOuvertes}
      notesSur={notesSur.get(savoirOuvert.item.id)}
      onmodifiernote={modifier}
      {depot}
      onouvrir={(id) => ouvrirFiche(id)}
      onvoircarte={voirSurLaCarte}
      onvoirfrise={voirSurLaFrise}
      onfermer={fermerFiche}
    />
  {:else if paysAffiche}
    <PanneauPays
      pays={paysAffiche}
      villes={villesDuPays}
      frise={friseDuPays}
      monde={frise}
      fiches={fichesDuPays}
      annee={anneeAffichee}
      {ici}
      {graphe}
      onouvrir={(id) => ouvrirFiche(id)}
      onvoir={voirAnnee}
      onfermer={fermerPays}
    />
  {:else if notionOuverte}
    <PanneauEpoque
      notion={notionOuverte}
      periode={periodeParId.get(notionOuverte.id)}
      evenement={evenementParId.get(notionOuverte.id)}
      entite={notionOuverte.wikidata ? territoires?.entites[notionOuverte.wikidata] : undefined}
      oncompleter={() => completer(notionOuverte.id)}
      notes={notesOuvertes}
      notesSur={notesSur.get(notionOuverte.id)}
      onmodifiernote={modifier}
      {depot}
      {frise}
      {graphe}
      fiches={fichesPropres}
      annee={anneeAffichee}
      vue={ongletDe(onglet).theme ? 'carte' : vue}
      onouvrir={(id) => ouvrirFiche(id)}
      onvoircarte={voirSurLaCarte}
      onvoirfrise={voirSurLaFrise}
      onfermer={fermerFiche}
    />
  {:else if territoire}
    <PanneauTerritoire
      {territoire}
      entite={entiteChoisie}
      capitale={capitaleChoisie}
      annee={anneeAffichee}
      sources={territoires?.sources}
      noms={territoires?.noms}
      onfermer={() => (territoire = null)}
    />
  {/if}
</div>

<style>
  .edition.cachee {
    display: none;
  }
  .bandeau-lieu {
    position: absolute;
    z-index: 6;
    top: calc(max(0.75rem, env(safe-area-inset-top)) + 3.2rem);
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0.5rem 0.6rem 0.5rem 1rem;
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 999px;
    box-shadow: var(--ombre);
    font-size: 0.9rem;
    white-space: nowrap;
  }
  .bandeau-lieu button {
    padding: 0.3rem 0.7rem;
    color: var(--accent);
    background: none;
    border: 1px solid var(--bordure);
    border-radius: 999px;
    font: inherit;
    cursor: pointer;
  }
  .app {
    --largeur-panneau: 25rem;
    position: absolute;
    inset: 0;
  }

  /* Wide screens: the open fiche takes the right side; the rest moves aside. */
  @media (min-width: 900px) {
    /* section.frise: the world timeline, not the country timeline (ol.frise) in its panel. */
    .avec-panneau :global(section.frise) {
      right: calc(var(--largeur-panneau) + 1.5rem);
    }
    .avec-panneau :global(.curseur) {
      left: calc((100% - var(--largeur-panneau) - 1rem) / 2);
      width: min(44rem, calc(100% - var(--largeur-panneau) - 3rem));
    }
    .avec-panneau :global(.maplibregl-ctrl-top-right),
    .avec-panneau :global(.maplibregl-ctrl-bottom-right) {
      right: calc(var(--largeur-panneau) + 1rem);
    }
  }

  .erreur {
    position: absolute;
    top: 5rem;
    left: 1rem;
    padding: 0.6rem 0.9rem;
    border-radius: 10px;
    background: var(--surface);
    color: var(--accent);
  }
</style>
