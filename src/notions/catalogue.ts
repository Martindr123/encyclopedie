// The app's catalogue: every notion it knows (states, countries, periods,
// events, the people, works and movements of the theme tabs, the public
// fiches), in one light public file, catalogue.json, written at build time.
//
// It lets other tools find a notion's id without running the app: the
// encyclopedie-mcp server reads it so that Claude links a new notion to the
// right state, artist or period ("etats: [tunisie]"), or completes an
// existing one (same id), instead of creating a duplicate.

import { LIBELLES_TYPES, TYPES, type FicheIndex } from '../fiches/modele'
import type { DonneesFrise } from '../frise/modele'
import type { DonneesMonde } from '../monde/monde'
import { ONGLETS, GROUPES } from '../onglets/onglets'
import type { DonneesTerritoires } from '../territoires/territoires'
import { IMPORTANCE_NIVEAUX, coordsDe, roleDe, type DonneesTheme } from '../themes/modele'
import { notionsDeReference } from './notions'
import { RELATIONS } from './relations'

export interface EntreeCatalogue {
  id: string
  titre: string
  type: string
  debut?: number
  fin?: number
  approx?: boolean
  /** Where it lives in the app: the tab ids (histoire, geographie, peinture…). */
  onglets: string[]
  /** "Peintre", "Capitale : Tunis", "Œuvre de Claude Monet"… */
  detail?: string
  /** [longitude, latitude] */
  coords?: [number, number]
  wikidata?: string
  /**
   * 1 to 5, as in a fiche, when the app gives the notion one (the level of a
   * period, an event, a person or a work). A fiche of the same id must carry
   * one: the encyclopedie-mcp server takes this one when Claude gives none.
   */
  importance?: number
}

export interface Catalogue {
  /** When it was written (ISO). */
  genere: string
  vocabulaire: {
    types: Record<string, string>
    relations: Record<string, { libelle: string; inverse: string }>
    /** The tabs, and the themes a fiche can carry to appear in them. */
    onglets: { id: string; nom: string; groupe?: string; theme: boolean }[]
    themes: string[]
  }
  notions: EntreeCatalogue[]
}

const arrondi = (c?: [number, number]): [number, number] | undefined =>
  c && [Math.round(c[0] * 1000) / 1000, Math.round(c[1] * 1000) / 1000]

export function construireCatalogue(d: {
  territoires?: DonneesTerritoires
  monde?: DonneesMonde
  frise?: DonneesFrise
  themes: DonneesTheme[]
  fiches: FicheIndex[]
}): Catalogue {
  const notions = notionsDeReference(d.territoires, d.monde, d.frise, d.themes)
  const parId = new Map<string, EntreeCatalogue>()

  for (const n of notions) {
    parId.set(n.id, {
      id: n.id,
      titre: n.titre,
      type: n.type,
      ...(n.debut !== undefined && { debut: n.debut }),
      ...(n.fin !== undefined && { fin: n.fin }),
      ...(n.approx && { approx: true }),
      onglets: [],
      ...(n.wikidata && { wikidata: n.wikidata }),
    })
  }
  const parQ = new Map<string, EntreeCatalogue>()
  for (const e of parId.values()) if (e.wikidata && !parQ.has(e.wikidata)) parQ.set(e.wikidata, e)
  const ajouterOnglet = (id: string, onglet: string) => {
    const e = parId.get(id)
    if (e && !e.onglets.includes(onglet)) e.onglets.push(onglet)
  }

  const donnerImportance = (id: string, niveau: 1 | 2 | 3) => {
    const e = parId.get(id)
    if (e) e.importance = Math.max(e.importance ?? 0, IMPORTANCE_NIVEAUX[niveau])
  }
  for (const p of d.frise?.periodes ?? []) {
    ajouterOnglet(p.id, 'histoire')
    donnerImportance(p.id, p.niveau)
  }
  for (const ev of d.frise?.evenements ?? []) {
    ajouterOnglet(ev.id, 'histoire')
    donnerImportance(ev.id, ev.niveau)
    const e = parId.get(ev.id)
    if (e && ev.coords) e.coords ??= arrondi(ev.coords)
  }
  for (const [q, ent] of Object.entries(d.territoires?.entites ?? {})) {
    const e = parQ.get(q)
    if (!e) continue
    ajouterOnglet(e.id, 'histoire')
    const capitale = ent.capitales.find((c) => c.principale) ?? ent.capitales[0]
    if (capitale) {
      e.detail ??= `Capitale : ${capitale.nom}`
      e.coords ??= arrondi(capitale.coords)
    }
  }
  for (const p of d.monde?.pays ?? []) {
    const e = p.wikidata ? parQ.get(p.wikidata) : undefined
    if (!e) continue
    ajouterOnglet(e.id, 'geographie')
    e.detail = `Pays actuel, capitale : ${p.capitale.nom}`
    e.coords = arrondi(p.capitale.coords)
  }
  for (const theme of d.themes) {
    const parItem = new Map(theme.items.map((i) => [i.id, i]))
    for (const i of theme.items) {
      ajouterOnglet(i.id, theme.id)
      donnerImportance(i.id, i.niveau)
      const e = parId.get(i.id)
      if (!e) continue
      const auteur = i.auteur && parItem.get(i.auteur)
      e.detail ??= auteur ? `Œuvre de ${auteur.nom}` : roleDe(i, theme)
      e.coords ??= arrondi(coordsDe(i))
    }
  }

  // The public fiches of contenu/: a fiche of the same id completes a notion.
  for (const f of d.fiches) {
    const deja = parId.get(f.id)
    const coords = arrondi(f.lieux.find((l) => l.coords)?.coords)
    if (deja) {
      deja.coords ??= coords
      deja.importance = f.importance
      continue
    }
    parId.set(f.id, {
      id: f.id,
      titre: f.titre,
      type: f.type,
      ...(f.debut !== undefined && { debut: f.debut }),
      ...(f.fin !== undefined && { fin: f.fin }),
      ...(f.approx && { approx: true }),
      onglets: ['histoire'],
      detail: 'Fiche publique',
      ...(coords && { coords }),
      importance: f.importance,
    })
  }

  return {
    genere: new Date().toISOString(),
    vocabulaire: {
      types: Object.fromEntries(TYPES.map((t) => [t, LIBELLES_TYPES[t]])),
      relations: Object.fromEntries(
        Object.entries(RELATIONS).map(([cle, r]) => [
          cle,
          { libelle: r.libelle, inverse: r.inverse },
        ]),
      ),
      onglets: ONGLETS.map((o) => ({
        id: o.id,
        nom: o.groupe ? `${GROUPES[o.groupe].nom} › ${o.nom}` : o.nom,
        ...(o.groupe && { groupe: o.groupe }),
        theme: !!o.theme,
      })),
      themes: [
        'histoire',
        'politique',
        'art',
        ...ONGLETS.filter((o) => o.theme).map((o) => o.id),
        'theologie',
        'sciences',
        'voyage',
      ],
    },
    notions: [...parId.values()],
  }
}
