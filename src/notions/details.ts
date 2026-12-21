// What the app shows of each of its own notions (a writer, a work, a state, a
// period): its role, "L'essentiel", the introduction of its Wikipedia article,
// its works, its places, its capitals and rulers. Written at build time, one
// small public file per notion (notions/<id>.json), next to catalogue.json.
//
// The encyclopedie-mcp server reads it when Claude opens a notion, so that
// Claude completes what the app already says instead of repeating it, and
// starts from a sourced text (Wikipedia) rather than from memory alone.

import { formaterAnnee } from '../temps/dates'
import type { DonneesReference } from './donneesReference'
import { notionsDeReference } from './notions'
import type { Relation } from './relations'

export interface DetailNotion {
  id: string
  titre: string
  /** "Évêque et Père de l'Église". */
  role?: string
  /** "L'essentiel": what to remember, in a few sentences. */
  essentiel?: string[]
  /** The introduction of its French Wikipedia article. */
  wikipedia?: { texte: string; article?: string; licence: string }
  /** Its article, when there is no introduction stored. */
  article?: string
  /** "Les Confessions (vers 397)", with the id when the work is a notion. */
  oeuvres?: { titre: string; quand: string; id?: string }[]
  naissance?: string
  mort?: string
  lieu?: string
  capitales?: string[]
  souverains?: string[]
  /** Its typed links (author, state, succession…). */
  relations?: Relation[]
  /** How the app's own texts were written ("with the help of Claude, to review"). */
  redaction?: string
}

/** Wikipedia introductions of the theme tabs: tab id -> notion id -> text. */
export type ResumesThemes = Record<string, Record<string, string>>

const etape = (e?: { annee?: number; lieu?: string }) =>
  e && [e.lieu, e.annee !== undefined ? formaterAnnee(e.annee) : ''].filter(Boolean).join(', ')

const quand = (debut?: number, fin?: number | null, approx?: boolean) =>
  debut === undefined
    ? ''
    : `${approx ? 'vers ' : ''}${formaterAnnee(debut)}${fin != null && fin !== debut ? `–${formaterAnnee(fin)}` : ''}`

export function construireDetails(d: DonneesReference, resumes: ResumesThemes): DetailNotion[] {
  const notions = notionsDeReference(d.territoires, d.monde, d.frise, d.themes)
  const parId = new Map<string, DetailNotion>()
  const parQ = new Map<string, DetailNotion>()
  for (const n of notions) {
    const detail: DetailNotion = {
      id: n.id,
      titre: n.titre,
      ...(n.relations.length && { relations: n.relations }),
    }
    parId.set(n.id, detail)
    if (n.wikidata && !parQ.has(n.wikidata)) parQ.set(n.wikidata, detail)
  }
  const licence = d.territoires.sources.wikipedia.licence

  // The states of the border maps: Wikipedia introduction and capitals.
  for (const [q, e] of Object.entries(d.territoires.entites)) {
    const detail = parQ.get(q)
    if (!detail) continue
    if (e.resume) detail.wikipedia ??= { texte: e.resume, article: e.article, licence }
    else if (e.article) detail.article ??= e.article
    if (e.capitales.length) detail.capitales ??= e.capitales.map((c) => c.nom)
  }

  // The world timeline: periods and events.
  for (const p of d.frise.periodes) {
    const detail = parId.get(p.id)
    if (!detail) continue
    if (p.essentiel.length) detail.essentiel ??= p.essentiel
    if (p.article && !detail.wikipedia) detail.article ??= p.article
    if (p.capitales?.length) {
      detail.capitales ??= p.capitales.map((c) =>
        [c.nom, quand(c.debut, c.fin)].filter(Boolean).join(' '),
      )
    }
    if (p.souverains?.length) {
      detail.souverains ??= p.souverains.map((s) => `${s.nom} (${quand(s.debut, s.fin)})`)
    }
  }
  for (const ev of d.frise.evenements) {
    const detail = parId.get(ev.id)
    if (!detail) continue
    if (ev.resume) detail.essentiel ??= [ev.resume]
    if (ev.article && !detail.wikipedia) detail.article ??= ev.article
  }

  // The theme tabs: role, "L'essentiel", works, places, Wikipedia introduction.
  for (const theme of d.themes) {
    const textes = resumes[theme.id] ?? {}
    for (const i of theme.items) {
      const detail = parId.get(i.id)
      if (!detail) continue
      if (i.role) detail.role ??= i.role
      const essentiel = i.essentiel ?? (i.resume ? [i.resume] : [])
      if (essentiel.length) detail.essentiel ??= essentiel
      if (textes[i.id]) detail.wikipedia ??= { texte: textes[i.id], article: i.article, licence }
      else if (i.article) detail.article ??= i.article
      if (i.oeuvres?.length) {
        detail.oeuvres ??= i.oeuvres.map((o) => ({
          titre: o.titre,
          quand: quand(o.annee, o.fin, o.approx),
          ...(o.id && { id: o.id }),
        }))
      }
      const naissance = etape(i.naissance)
      const mort = etape(i.mort)
      if (naissance) detail.naissance ??= naissance
      if (mort) detail.mort ??= mort
      if (i.lieu) detail.lieu ??= i.lieu.nom
      const redaction = (theme.sources as { redaction?: string }).redaction
      if (redaction) detail.redaction ??= redaction
    }
  }
  // An article was found after a period gave its link: keep only one.
  for (const detail of parId.values()) if (detail.wikipedia) delete detail.article
  return [...parId.values()]
}

/** The file of a notion's details, from the app's root. */
export const cheminDetail = (id: string) => `notions/${encodeURIComponent(id)}.json`
