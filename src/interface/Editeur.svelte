<script lang="ts">
  // The editor of a notion: a new one, one of mine, or one of the app's that I
  // complete (a fiche with the same id: my text and links are added to the
  // app's). It writes the same Markdown file as in contenu/ and in the private
  // repository, kept on this device until the sync.
  import { COULEURS_TYPES } from '../fiches/couleurs'
  import { ecrireFiche, ouvrirTexte } from '../fiches/ecriture'
  import {
    LIBELLES_TYPES,
    LIBELLES_VECU,
    TYPES,
    VECUS,
    libelleTheme,
    mentionRelecture,
    type Fiche,
    type ImageFiche,
    type Lieu,
    type Vecu,
  } from '../fiches/modele'
  import type { Bibliotheque, NouveauMedia } from '../notes/bibliotheque.svelte'
  import {
    ecrireCoordonnees,
    lieuProche,
    lireCoordonnees,
    type Edition,
    type LieuConnu,
  } from '../notes/edition'
  import { alleger } from '../notes/images'
  import type { Graphe } from '../notions/notions'
  import { slug } from '../notions/notions'
  import { RELATIONS, TYPES_RELATIONS, type TypeRelation } from '../notions/relations'
  import { lireAnnee, type Entree } from '../recherche/recherche'
  import { formaterAnnee } from '../temps/dates'
  import ChoixNotion from './ChoixNotion.svelte'
  import Panneau from './Panneau.svelte'

  interface Props {
    edition: Edition
    bibliotheque: Bibliotheque
    graphe: Graphe
    /** Ids of the app's own notions (a fiche with one of them completes it). */
    reference: Set<string>
    index: () => Entree[]
    lieuxConnus: () => LieuConnu[]
    /** The map is on screen: a place can be tapped on it. */
    carteVisible: boolean
    onplacer: (rappel: (coords: [number, number]) => void) => void
    onenregistre: (id: string, masque: boolean) => void
    onsupprime: () => void
    onfermer: () => void
  }

  let {
    edition,
    bibliotheque,
    graphe,
    reference,
    index,
    lieuxConnus,
    carteVisible,
    onplacer,
    onenregistre,
    onsupprime,
    onfermer,
  }: Props = $props()

  const THEMES_USUELS = [
    'histoire',
    'art',
    'peinture',
    'sculpture',
    'architecture',
    'musique',
    'cinema',
    'litterature',
    'philosophie',
    'theologie',
    'sciences',
    'politique',
  ]
  /** "Voir aussi" (the plain links) next to the typed links. */
  type SorteLien = TypeRelation | 'liens'
  const LIBELLES_LIENS: Record<SorteLien, string> = {
    liens: 'Voir aussi',
    ...Object.fromEntries(TYPES_RELATIONS.map((t) => [t, RELATIONS[t].libelle])),
  } as Record<SorteLien, string>

  /** An image of the fiche; a new one waits to be saved with it. */
  type ImageEditee = ImageFiche & { nouvelle?: Blob; apercu?: string }

  const vide = (): Fiche => ({
    id: '',
    titre: '',
    type: 'concept',
    approx: false,
    lieux: [],
    themes: [],
    regions: [],
    importance: 3,
    liens: [],
    relations: [],
    images: [],
    sources: [],
    masque: false,
    corps: '',
  })

  // svelte-ignore state_referenced_locally
  const existante = !!edition.id
  // svelte-ignore state_referenced_locally
  let brouillon: Fiche = $state({
    ...vide(),
    ...edition.depart,
    id: edition.id ?? edition.depart?.id ?? '',
  })
  let images: ImageEditee[] = $state([])
  /** Who wrote it, when it was not reviewed yet (a fiche written by Claude). */
  let aRelire: string | undefined = $state()
  let autres: Record<string, unknown> = {}
  let pret = $state(!existante)
  let debut = $state('')
  let fin = $state('')
  let sources = $state('')
  let coordonnees: string[] = $state([])
  let erreur = $state('')
  let enCours = $state(false)
  let confirmerSuppression = $state(false)
  let modifie = $state(false)
  let sorteLien: SorteLien = $state('liens')
  let zoneTexte: HTMLTextAreaElement | undefined = $state()

  function remplir(f: Fiche) {
    brouillon = f
    aRelire = f.aRelire
    images = f.images.map((i) => ({ ...i }))
    debut = f.debut !== undefined ? formaterAnnee(f.debut) : ''
    fin = f.fin !== undefined && f.fin !== f.debut ? formaterAnnee(f.fin) : ''
    sources = f.sources.join('\n')
    coordonnees = f.lieux.map((l) => (l.coords ? ecrireCoordonnees(l.coords) : ''))
  }

  // svelte-ignore state_referenced_locally
  if (existante) {
    void bibliotheque.chargerTexte(edition.id!).then((texte) => {
      const ouverte = ouvrirTexte(edition.id!, texte)
      if (ouverte) {
        autres = ouverte.autres
        remplir(ouverte.fiche)
      }
      pret = true
    })
  } else {
    remplir(brouillon)
  }

  /** The id: kept for an existing fiche or an app notion, else from the title. */
  const idFinal = $derived(brouillon.id || slug(brouillon.titre))
  /** An app notion this fiche completes (same id). */
  const completee = $derived(reference.has(idFinal) ? graphe.parId.get(idFinal) : undefined)
  /** Another fiche of mine already has this id. */
  const prise = $derived(!existante && !brouillon.id && bibliotheque.parId.has(idFinal))

  const etiquette = $derived(
    existante ? 'Modifier' : completee ? 'Compléter une notion' : 'Nouvelle notion',
  )

  const liensAffiches = $derived([
    ...brouillon.liens.map((vers) => ({ sorte: 'liens' as SorteLien, vers })),
    ...brouillon.relations.map((r) => ({ sorte: r.type as SorteLien, vers: r.vers })),
  ])
  const titreDe = (id: string) => graphe.trouver(id)?.titre ?? bibliotheque.parId.get(id)?.titre

  let lieux: LieuConnu[] | undefined
  const connus = () => (lieux ??= lieuxConnus())
  let suggestions: LieuConnu[] = $state([])
  const idListe = `lieux-${Math.random().toString(36).slice(2)}`

  function nomDuLieu(i: number, nom: string) {
    brouillon.lieux[i].nom = nom
    const q = nom.trim().toLowerCase()
    suggestions =
      q.length < 2
        ? []
        : connus()
            .filter((l) => l.nom.toLowerCase().startsWith(q))
            .slice(0, 12)
    const exact = connus().find((l) => l.nom.toLowerCase() === q)
    if (exact && !brouillon.lieux[i].coords) placer(i, exact.coords, false)
  }

  function placer(i: number, coords: [number, number], nommer = true) {
    brouillon.lieux[i].coords = coords
    coordonnees[i] = ecrireCoordonnees(coords)
    if (nommer && !brouillon.lieux[i].nom.trim()) {
      brouillon.lieux[i].nom = lieuProche(coords, connus())?.nom ?? ''
    }
    modifie = true
  }

  function ecrireCoords(i: number, texte: string) {
    coordonnees[i] = texte
    const c = lireCoordonnees(texte)
    if (c) brouillon.lieux[i].coords = c
    else if (!texte.trim()) delete brouillon.lieux[i].coords
  }

  function ajouterLieu() {
    brouillon.lieux.push({ nom: '' })
    coordonnees.push('')
  }

  function enleverLieu(i: number) {
    brouillon.lieux.splice(i, 1)
    coordonnees.splice(i, 1)
  }

  let position = $state<number | undefined>()
  function maPosition(i: number) {
    position = i
    navigator.geolocation.getCurrentPosition(
      (p) => {
        placer(i, [p.coords.longitude, p.coords.latitude])
        position = undefined
      },
      () => {
        erreur = 'Position indisponible : autorisez la localisation, ou touchez la carte.'
        position = undefined
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  function basculerTheme(t: string) {
    brouillon.themes = brouillon.themes.includes(t)
      ? brouillon.themes.filter((x) => x !== t)
      : [...brouillon.themes, t]
  }

  function ajouterLien(vers: string) {
    if (sorteLien === 'liens') {
      if (!brouillon.liens.includes(vers)) brouillon.liens.push(vers)
    } else if (!brouillon.relations.some((r) => r.type === sorteLien && r.vers === vers)) {
      brouillon.relations.push({ type: sorteLien, vers })
    }
  }

  function enleverLien(sorte: SorteLien, vers: string) {
    if (sorte === 'liens') brouillon.liens = brouillon.liens.filter((l) => l !== vers)
    else
      brouillon.relations = brouillon.relations.filter(
        (r) => !(r.type === sorte && r.vers === vers),
      )
  }

  /** "Insérer un lien" in the text: [[id]] where the cursor is. */
  function insererLien(id: string) {
    const zone = zoneTexte
    const debutSel = zone?.selectionStart ?? brouillon.corps.length
    const finSel = zone?.selectionEnd ?? debutSel
    const lien = `[[${id}]]`
    brouillon.corps = brouillon.corps.slice(0, debutSel) + lien + brouillon.corps.slice(finSel)
    requestAnimationFrame(() => {
      zone?.focus()
      zone?.setSelectionRange(debutSel + lien.length, debutSel + lien.length)
    })
  }

  async function ajouterImages(e: Event) {
    const champ = e.currentTarget as HTMLInputElement
    for (const fichier of champ.files ?? []) {
      try {
        const nouvelle = await alleger(fichier)
        images.push({
          fichier: '',
          source: 'Photo personnelle',
          licence: 'Tous droits réservés',
          nouvelle,
          apercu: URL.createObjectURL(nouvelle),
        })
      } catch {
        erreur = `Image illisible : ${fichier.name}`
      }
    }
    champ.value = ''
    modifie = true
  }

  function fermer() {
    if (modifie && !confirm('Abandonner les modifications ?')) return
    onfermer()
  }

  async function enregistrer() {
    erreur = ''
    const titre = brouillon.titre.trim()
    if (!titre) return void (erreur = 'Donnez un titre à la notion.')
    let id = idFinal
    if (prise) {
      let n = 2
      while (bibliotheque.parId.has(`${idFinal}-${n}`)) n++
      id = `${idFinal}-${n}`
    }
    if (!id) return void (erreur = 'Le titre doit contenir au moins une lettre.')
    const d = debut.trim() ? lireAnnee(debut) : undefined
    const f = fin.trim() ? lireAnnee(fin) : d
    if (debut.trim() && d === undefined)
      return void (erreur = `Date de début illisible : « ${debut} ».`)
    if (fin.trim() && f === undefined) return void (erreur = `Date de fin illisible : « ${fin} ».`)
    if (d !== undefined && f !== undefined && f < d) {
      return void (erreur = 'La fin est avant le début.')
    }

    const medias: NouveauMedia[] = []
    const imagesFinales: ImageFiche[] = images.map((image, i) => {
      let fichier = image.fichier
      if (image.nouvelle) {
        fichier = `medias/${id}-${Date.now().toString(36)}${i}.jpg`
        medias.push({ chemin: fichier, donnees: image.nouvelle })
      }
      return {
        fichier,
        source: image.source.trim() || 'Photo personnelle',
        licence: image.licence.trim() || 'Tous droits réservés',
        ...(image.legende?.trim() && { legende: image.legende.trim() }),
      }
    })
    const lieuxFinaux: Lieu[] = brouillon.lieux
      .filter((l) => l.nom.trim() || l.coords)
      .map((l) => ({ nom: l.nom.trim() || 'Lieu', ...(l.coords && { coords: l.coords }) }))

    const fiche: Fiche = {
      ...$state.snapshot(brouillon),
      id,
      titre,
      debut: d,
      fin: f,
      lieux: lieuxFinaux,
      images: imagesFinales,
      sources: sources
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    }
    enCours = true
    try {
      await bibliotheque.enregistrer(id, ecrireFiche(fiche, autres), medias)
      modifie = false
      onenregistre(id, fiche.masque)
    } catch (e) {
      erreur = `Enregistrement impossible sur cet appareil (${(e as Error).message}).`
    } finally {
      enCours = false
    }
  }

  async function supprimer() {
    enCours = true
    try {
      await bibliotheque.supprimer(edition.id!)
      onsupprime()
    } finally {
      enCours = false
    }
  }
</script>

<Panneau
  {etiquette}
  couleur={COULEURS_TYPES[brouillon.type]}
  titre={brouillon.titre.trim() || 'Sans titre'}
  cle={edition.id ?? 'nouvelle'}
  onfermer={fermer}
>
  {#if !pret}
    <p class="aide">Ouverture…</p>
  {:else}
    <form
      class="editeur"
      oninput={() => (modifie = true)}
      onsubmit={(e) => {
        e.preventDefault()
        void enregistrer()
      }}
    >
      <label class="champ">
        <span class="libelle">Titre</span>
        <input class="titre" type="text" bind:value={brouillon.titre} required />
        {#if completee && !existante}
          <span class="aide">
            Complète « {completee.titre} » de l’app : votre texte et vos liens s’ajoutent aux siens.
          </span>
        {:else if prise}
          <span class="aide">
            Vous avez déjà une notion de ce nom : celle-ci aura son propre fichier.
          </span>
        {/if}
      </label>

      <div class="ligne">
        <label class="champ">
          <span class="libelle">Type</span>
          <select bind:value={brouillon.type}>
            {#each TYPES as t (t)}<option value={t}>{LIBELLES_TYPES[t]}</option>{/each}
          </select>
        </label>
        <div class="champ">
          <span class="libelle" id="libelle-importance">Importance</span>
          <div class="importance" role="radiogroup" aria-labelledby="libelle-importance">
            {#each [1, 2, 3, 4, 5] as const as n (n)}
              <button
                type="button"
                role="radio"
                aria-checked={brouillon.importance === n}
                aria-label="{n} sur 5"
                class:pleine={n <= brouillon.importance}
                onclick={() => {
                  brouillon.importance = n
                  modifie = true
                }}
              ></button>
            {/each}
          </div>
        </div>
      </div>

      <div class="ligne">
        <label class="champ">
          <span class="libelle">Début</span>
          <input type="text" bind:value={debut} placeholder="1789, 500 av. J.-C." />
        </label>
        <label class="champ">
          <span class="libelle">Fin</span>
          <input type="text" bind:value={fin} placeholder="même année" />
        </label>
      </div>
      <label class="case">
        <input type="checkbox" bind:checked={brouillon.approx} /> Dates approximatives
      </label>
      {#if brouillon.type !== 'voyage'}
        <label class="champ vecu">
          <span class="libelle">Pour moi</span>
          <select
            value={brouillon.vecu ?? ''}
            onchange={(e) => {
              const v = e.currentTarget.value as Vecu | ''
              brouillon.vecu = v || undefined
            }}
          >
            <option value="">—</option>
            {#each VECUS as v (v)}<option value={v}>{LIBELLES_VECU[v]}</option>{/each}
          </select>
        </label>
      {/if}
      <label class="champ vecu">
        <span class="libelle">
          {brouillon.type === 'voyage' ? 'Jour du voyage' : 'Le (facultatif)'}
        </span>
        <input
          type="date"
          value={brouillon.date?.split('/')[0] ?? ''}
          onchange={(e) => {
            const jour = e.currentTarget.value
            const fin = brouillon.date?.split('/')[1]
            brouillon.date = jour ? (fin && fin > jour ? `${jour}/${fin}` : jour) : undefined
          }}
        />
      </label>

      <fieldset>
        <legend>Lieux</legend>
        <datalist id={idListe}>
          {#each suggestions as s (s.nom)}<option value={s.nom}></option>{/each}
        </datalist>
        {#each brouillon.lieux as lieu, i (i)}
          <div class="lieu">
            <div class="ligne-lieu">
              <input
                type="text"
                list={idListe}
                value={lieu.nom}
                placeholder="Nom du lieu"
                oninput={(e) => nomDuLieu(i, e.currentTarget.value)}
              />
              <button
                type="button"
                class="enlever"
                aria-label="Enlever ce lieu"
                onclick={() => enleverLieu(i)}
              >
                ×
              </button>
            </div>
            <div class="ligne-lieu">
              <input
                class="coords"
                type="text"
                inputmode="decimal"
                value={coordonnees[i]}
                placeholder="latitude, longitude"
                oninput={(e) => ecrireCoords(i, e.currentTarget.value)}
              />
              {#if carteVisible}
                <button type="button" class="petit" onclick={() => onplacer((c) => placer(i, c))}>
                  Sur la carte
                </button>
              {/if}
              <button type="button" class="petit" onclick={() => maPosition(i)}>
                {position === i ? 'Localisation…' : 'Ma position'}
              </button>
            </div>
          </div>
        {/each}
        <button type="button" class="ajouter" onclick={ajouterLieu}>+ Ajouter un lieu</button>
      </fieldset>

      <fieldset>
        <legend>Thèmes</legend>
        <div class="puces">
          {#each [...new Set([...THEMES_USUELS, ...brouillon.themes])] as t (t)}
            <button
              type="button"
              class="puce"
              class:active={brouillon.themes.includes(t)}
              aria-pressed={brouillon.themes.includes(t)}
              onclick={() => {
                basculerTheme(t)
                modifie = true
              }}
            >
              {libelleTheme(t)}
            </button>
          {/each}
        </div>
      </fieldset>

      <fieldset>
        <legend>Liens</legend>
        {#if liensAffiches.length}
          <ul class="liens">
            {#each liensAffiches as l (l.sorte + l.vers)}
              <li>
                <span class="sorte">{LIBELLES_LIENS[l.sorte]}</span>
                <span class="cible" class:a-creer={!titreDe(l.vers)}>
                  {titreDe(l.vers) ?? `${l.vers} (à créer)`}
                </span>
                <button
                  type="button"
                  class="enlever"
                  aria-label="Enlever ce lien"
                  onclick={() => {
                    enleverLien(l.sorte, l.vers)
                    modifie = true
                  }}
                >
                  ×
                </button>
              </li>
            {/each}
          </ul>
        {/if}
        <div class="ligne-lien">
          <select bind:value={sorteLien} aria-label="Sorte de lien">
            {#each Object.entries(LIBELLES_LIENS) as [cle, libelle] (cle)}
              <option value={cle}>{libelle}</option>
            {/each}
          </select>
          <ChoixNotion
            {index}
            placeholder="Relier à…"
            exclure={[idFinal]}
            onchoisir={(id) => {
              ajouterLien(id)
              modifie = true
            }}
          />
        </div>
      </fieldset>

      <fieldset>
        <legend>Texte</legend>
        <textarea
          bind:this={zoneTexte}
          bind:value={brouillon.corps}
          rows="9"
          aria-label="Texte"
          placeholder="Ce que je sais, ce que j’en retiens. Markdown : **gras**, *italique*, ## titre."
        ></textarea>
        <div class="inserer">
          <span class="aide">Lien vers une notion dans le texte :</span>
          <ChoixNotion {index} placeholder="Insérer [[…]]" onchoisir={insererLien} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Images</legend>
        {#each images as image, i (i)}
          <div class="image">
            <img src={image.apercu ?? bibliotheque.urlMedia(image.fichier)} alt="" />
            <div class="champs-image">
              <input type="text" bind:value={image.legende} placeholder="Légende" />
              <input type="text" bind:value={image.source} placeholder="Source" />
              <input type="text" bind:value={image.licence} placeholder="Licence" />
            </div>
            <button
              type="button"
              class="enlever"
              aria-label="Enlever cette image"
              onclick={() => {
                images.splice(i, 1)
                modifie = true
              }}
            >
              ×
            </button>
          </div>
        {/each}
        <label class="ajouter">
          + Ajouter une image
          <input class="cache" type="file" accept="image/*" multiple onchange={ajouterImages} />
        </label>
      </fieldset>

      <details class="plus">
        <summary>Sources{sources.trim() ? ` (${sources.trim().split('\n').length})` : ''}</summary>
        <textarea
          bind:value={sources}
          rows="3"
          aria-label="Sources"
          placeholder="Une source par ligne (titre ou lien)"></textarea>
      </details>

      {#if aRelire}
        <label class="case masque">
          <input
            type="checkbox"
            checked={!!brouillon.aRelire}
            onchange={(e) => (brouillon.aRelire = e.currentTarget.checked ? aRelire : undefined)}
          />
          {mentionRelecture({ aRelire })} (décocher une fois relue)
        </label>
      {/if}

      {#if completee}
        <label class="case masque">
          <input type="checkbox" bind:checked={brouillon.masque} />
          Masquer « {completee.titre} » dans l’app (carte, frises, recherche)
        </label>
      {/if}

      {#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}

      <div class="boutons">
        {#if existante}
          {#if confirmerSuppression}
            <span class="confirmer">
              {bibliotheque.origine(edition.id!) === 'contenu'
                ? 'Elle sera cachée sur cet appareil.'
                : 'Supprimer cette notion ?'}
              <button type="button" class="danger" disabled={enCours} onclick={supprimer}>
                Supprimer
              </button>
              <button
                type="button"
                class="secondaire"
                onclick={() => (confirmerSuppression = false)}
              >
                Non
              </button>
            </span>
          {:else}
            <button type="button" class="secondaire" onclick={() => (confirmerSuppression = true)}>
              Supprimer
            </button>
          {/if}
        {/if}
        {#if !confirmerSuppression}
          <span class="espace"></span>
          <button type="button" class="secondaire" onclick={fermer}>Annuler</button>
          <button type="submit" class="principal" disabled={enCours}>
            {enCours ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        {/if}
      </div>
    </form>
  {/if}
</Panneau>

<style>
  .editeur {
    display: grid;
    gap: 0.9rem;
    padding-bottom: 0.5rem;
  }
  .champ {
    display: grid;
    gap: 0.25rem;
    min-width: 0;
  }
  .libelle,
  legend {
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--texte-doux);
  }
  .aide {
    font-size: 0.8rem;
    color: var(--texte-doux);
  }
  input[type='text'],
  select,
  textarea {
    box-sizing: border-box;
    width: 100%;
    padding: 0.45rem 0.6rem;
    color: var(--texte);
    background: var(--surface-forte);
    border: 1px solid var(--bordure);
    border-radius: 8px;
    font: inherit;
    font-size: 0.95rem;
  }
  input[type='text']:focus,
  select:focus,
  textarea:focus {
    outline: none;
    border-color: var(--accent);
  }
  input.titre {
    font-family: var(--police-titre);
    font-size: 1.3rem;
  }
  textarea {
    resize: vertical;
    line-height: 1.5;
    field-sizing: content;
    min-height: 8rem;
  }
  .ligne {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
    align-items: end;
  }
  .case {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.88rem;
    margin-top: -0.4rem;
  }
  .case.masque {
    margin-top: 0;
    padding: 0.6rem 0.7rem;
    border: 1px solid var(--bordure);
    border-radius: 10px;
  }
  .importance {
    display: flex;
    gap: 0.35rem;
    height: 2.15rem;
    align-items: center;
  }
  .importance button {
    width: 1.1rem;
    height: 1.1rem;
    padding: 0;
    border: 1.5px solid var(--accent);
    border-radius: 50%;
    background: transparent;
    cursor: pointer;
  }
  .importance button.pleine {
    background: var(--accent);
  }

  fieldset {
    display: grid;
    gap: 0.45rem;
    margin: 0;
    padding: 0;
    border: none;
    min-width: 0;
  }
  legend {
    padding: 0;
    margin-bottom: 0.3rem;
  }
  .lieu {
    display: grid;
    gap: 0.3rem;
    padding: 0.5rem;
    border: 1px solid var(--bordure);
    border-radius: 10px;
  }
  .ligne-lieu {
    display: flex;
    gap: 0.35rem;
    align-items: center;
  }
  .ligne-lieu .coords {
    flex: 1;
    min-width: 0;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .petit,
  .secondaire,
  .ajouter,
  .puce {
    padding: 0.35rem 0.65rem;
    color: var(--texte);
    background: transparent;
    border: 1px solid var(--bordure);
    border-radius: 999px;
    font: inherit;
    font-size: 0.8rem;
    white-space: nowrap;
    cursor: pointer;
  }
  .petit:hover,
  .secondaire:hover,
  .ajouter:hover,
  .puce:hover {
    border-color: var(--bordure-forte);
  }
  .ajouter {
    justify-self: start;
    color: var(--accent);
    border-style: dashed;
  }
  .enlever {
    flex: none;
    width: 1.8rem;
    height: 1.8rem;
    padding: 0;
    color: var(--texte-doux);
    background: none;
    border: none;
    border-radius: 50%;
    font-size: 1.2rem;
    line-height: 1;
    cursor: pointer;
  }
  .enlever:hover {
    background: var(--accent-doux);
    color: var(--texte);
  }
  .puces {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .puce.active {
    color: var(--surface-forte);
    background: var(--accent);
    border-color: var(--accent);
  }

  .liens {
    display: grid;
    gap: 0.2rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .liens li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.9rem;
  }
  .liens .sorte {
    flex: none;
    width: 6.5rem;
    font-size: 0.75rem;
    color: var(--texte-doux);
  }
  .liens .cible {
    flex: 1;
    min-width: 0;
  }
  .a-creer {
    color: var(--texte-doux);
    font-style: italic;
  }
  .ligne-lien {
    display: grid;
    grid-template-columns: 8rem minmax(0, 1fr);
    gap: 0.4rem;
  }
  .inserer {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0.5rem;
    align-items: center;
  }

  .image {
    display: grid;
    grid-template-columns: 4.5rem 1fr auto;
    gap: 0.5rem;
    align-items: start;
  }
  .image img {
    width: 4.5rem;
    height: 4.5rem;
    object-fit: cover;
    border-radius: 8px;
  }
  .champs-image {
    display: grid;
    gap: 0.25rem;
  }
  .champs-image input {
    padding: 0.3rem 0.5rem;
    font-size: 0.82rem;
  }
  .cache {
    display: none;
  }
  .plus summary {
    cursor: pointer;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--texte-doux);
    margin-bottom: 0.4rem;
  }

  .erreur {
    margin: 0;
    padding: 0.5rem 0.7rem;
    font-size: 0.88rem;
    color: #b3412e;
    background: rgb(179 65 46 / 0.1);
    border-radius: 8px;
  }
  .boutons {
    position: sticky;
    bottom: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    margin: 0 -0.25rem;
    padding: 0.7rem 0.25rem calc(0.4rem + env(safe-area-inset-bottom));
    background: linear-gradient(to bottom, transparent, var(--surface-forte) 30%);
  }
  .espace {
    flex: 1;
  }
  .principal {
    padding: 0.5rem 1.1rem;
    color: var(--surface-forte);
    background: var(--accent);
    border: none;
    border-radius: 999px;
    font: inherit;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
  }
  .principal:disabled {
    opacity: 0.6;
  }
  .danger {
    padding: 0.35rem 0.75rem;
    color: #fff;
    background: #b3412e;
    border: none;
    border-radius: 999px;
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }
  .confirmer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
  }
</style>
