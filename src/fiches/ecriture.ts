// The other way round from lecture.ts: a fiche, as edited in the app, becomes
// the text of its Markdown file. The header keeps the order of the brief
// (id, titre, type, dates, places…) and short lists stay on one line
// (themes: [art, politique]), so the file reads well in Obsidian. Keys the app
// does not know (added by hand or by Obsidian) are kept as they were.

import { Document, isScalar, isSeq, parse, visit } from 'yaml'
import { TYPES_RELATIONS } from '../notions/relations'
import { lireFiche } from './lecture'
import type { Fiche } from './modele'

/** The header keys the app reads and writes itself. */
const CLES_CONNUES = new Set<string>([
  'id',
  'titre',
  'type',
  'debut',
  'fin',
  'approx',
  'date',
  'vecu',
  'lieux',
  'themes',
  'regions',
  'importance',
  'liens',
  ...TYPES_RELATIONS,
  'images',
  'sources',
  'redaction',
  'masque',
])

const ENTETE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/

/** A fiche to edit, with the header keys the app does not know. */
export interface FicheAEditer {
  fiche: Fiche
  autres: Record<string, unknown>
}

/** Reads a fiche's file for editing. */
export function ouvrirTexte(id: string, texte: string): FicheAEditer | undefined {
  const { fiche } = lireFiche(`${id}.md`, texte)
  if (!fiche) return undefined
  let entete: Record<string, unknown> = {}
  try {
    entete = (parse(texte.match(ENTETE)?.[1] ?? '') ?? {}) as Record<string, unknown>
  } catch {
    // lireFiche has already said what is wrong.
  }
  const autres = Object.fromEntries(Object.entries(entete).filter(([k]) => !CLES_CONNUES.has(k)))
  return { fiche, autres }
}

/** The text of a fiche's Markdown file. */
export function ecrireFiche(f: Fiche, autres: Record<string, unknown> = {}): string {
  const si = <T>(garder: boolean, valeur: T) => (garder ? valeur : undefined)
  const entete: Record<string, unknown> = {
    id: f.id,
    titre: f.titre,
    type: f.type,
    debut: f.debut,
    fin: si(f.debut !== undefined || f.fin !== undefined, f.fin ?? f.debut),
    approx: si(f.approx, true),
    date: f.date,
    vecu: f.vecu,
    lieux: si(
      f.lieux.length > 0,
      f.lieux.map((l) => (l.coords ? { nom: l.nom, coords: l.coords } : { nom: l.nom })),
    ),
    themes: si(f.themes.length > 0, f.themes),
    regions: si(f.regions.length > 0, f.regions),
    importance: f.importance,
    liens: si(f.liens.length > 0, f.liens),
  }
  for (const type of TYPES_RELATIONS) {
    const vers = f.relations.filter((r) => r.type === type).map((r) => r.vers)
    if (vers.length) entete[type] = vers
  }
  entete.images = si(
    f.images.length > 0,
    f.images.map((i) => ({
      fichier: i.fichier,
      ...(i.legende && { legende: i.legende }),
      source: i.source,
      licence: i.licence,
    })),
  )
  entete.sources = si(f.sources.length > 0, f.sources)
  entete.redaction = f.redaction
  entete.masque = si(f.masque, true)
  for (const [cle, valeur] of Object.entries(autres)) {
    if (!CLES_CONNUES.has(cle)) entete[cle] = valeur
  }
  const propre = Object.fromEntries(Object.entries(entete).filter(([, v]) => v !== undefined))

  const doc = new Document(propre)
  // Lists of plain values on one line: [art, politique], [29.72, 40.43].
  visit(doc, {
    Seq(_, noeud) {
      if (isSeq(noeud) && noeud.items.every((i) => isScalar(i))) {
        const court = noeud.items.every((i) => String((i as { value: unknown }).value).length < 40)
        if (court) noeud.flow = true
      }
    },
  })
  const yaml = doc.toString({ lineWidth: 0, flowCollectionPadding: false })
  const corps = f.corps.trim()
  return `---\n${yaml}---\n${corps ? `\n${corps}\n` : ''}`
}
