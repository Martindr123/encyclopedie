// Turns the text of a Markdown file into a Fiche. Problems are reported, never
// thrown, so one broken file does not stop the whole app.

import { parse } from 'yaml'
import { TYPES_RELATIONS, idDeReference, type Relation } from '../notions/relations'
import {
  TYPES,
  VECUS,
  type Fiche,
  type ImageFiche,
  type Lieu,
  type TypeFiche,
  type Vecu,
} from './modele'

export interface Lecture {
  fiche?: Fiche
  erreurs: string[]
}

const ENTETE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/

function liste(valeur: unknown): string[] {
  return Array.isArray(valeur) ? valeur.filter((v) => typeof v === 'string') : []
}

function annee(valeur: unknown): number | undefined {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? Math.round(valeur) : undefined
}

/** "2026-12-15" or "2026-12-15/2026-12-22" (YAML may give a Date). */
function lireJour(valeur: unknown): string | undefined {
  const texte = valeur instanceof Date ? valeur.toISOString().slice(0, 10) : valeur
  if (typeof texte !== 'string') return undefined
  return /^\d{4}-\d{2}-\d{2}(\/\d{4}-\d{2}-\d{2})?$/.test(texte.trim()) ? texte.trim() : undefined
}

export function lireFiche(nomFichier: string, texte: string): Lecture {
  const erreurs: string[] = []
  const morceaux = texte.match(ENTETE)
  if (!morceaux) return { erreurs: [`${nomFichier} : en-tête YAML absent (--- … ---)`] }

  let entete: Record<string, unknown>
  try {
    entete = (parse(morceaux[1]) ?? {}) as Record<string, unknown>
  } catch (e) {
    return { erreurs: [`${nomFichier} : en-tête YAML illisible (${(e as Error).message})`] }
  }

  const idAttendu = nomFichier.replace(/\.md$/, '')
  const id = typeof entete.id === 'string' ? entete.id : idAttendu
  if (id !== idAttendu) erreurs.push(`${nomFichier} : l'id « ${id} » diffère du nom du fichier`)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
    erreurs.push(`${nomFichier} : l'id doit être en minuscules, avec des tirets`)
  }

  const titre = typeof entete.titre === 'string' ? entete.titre : id
  if (typeof entete.titre !== 'string') erreurs.push(`${nomFichier} : titre manquant`)

  const type = entete.type as TypeFiche
  if (!TYPES.includes(type)) {
    erreurs.push(`${nomFichier} : type « ${String(entete.type)} » inconnu (${TYPES.join(', ')})`)
  }

  const debut = annee(entete.debut)
  const fin = annee(entete.fin) ?? debut
  if (debut !== undefined && fin !== undefined && fin < debut) {
    erreurs.push(`${nomFichier} : fin (${fin}) avant début (${debut})`)
  }

  const lieux: Lieu[] = []
  for (const l of Array.isArray(entete.lieux) ? entete.lieux : []) {
    const nom = typeof l?.nom === 'string' ? l.nom : '?'
    const c = l?.coords
    if (c === undefined) {
      lieux.push({ nom })
    } else if (
      Array.isArray(c) &&
      c.length === 2 &&
      Math.abs(c[0]) <= 180 &&
      Math.abs(c[1]) <= 90
    ) {
      lieux.push({ nom, coords: [c[0], c[1]] })
    } else {
      erreurs.push(`${nomFichier} : coordonnées invalides pour « ${nom} » ([longitude, latitude])`)
    }
  }

  const images: ImageFiche[] = []
  for (const i of Array.isArray(entete.images) ? entete.images : []) {
    if (typeof i?.fichier !== 'string') continue
    if (typeof i.source !== 'string' || typeof i.licence !== 'string') {
      erreurs.push(`${nomFichier} : l'image ${i.fichier} doit avoir une source et une licence`)
      continue
    }
    images.push({
      fichier: i.fichier,
      source: i.source,
      licence: i.licence,
      legende: typeof i.legende === 'string' ? i.legende : undefined,
    })
  }

  const relations: Relation[] = TYPES_RELATIONS.flatMap((type) =>
    liste(entete[type]).map((v) => ({ type, vers: idDeReference(v) })),
  )

  const importance = Number(entete.importance)
  const importanceValide = [1, 2, 3, 4, 5].includes(importance)
  if (!importanceValide) erreurs.push(`${nomFichier} : importance attendue entre 1 et 5`)
  if (entete.vecu !== undefined && !VECUS.includes(entete.vecu as Vecu)) {
    erreurs.push(`${nomFichier} : vecu « ${String(entete.vecu)} » inconnu (${VECUS.join(', ')})`)
  }

  return {
    erreurs,
    fiche: {
      id,
      titre,
      type: TYPES.includes(type) ? type : 'concept',
      debut,
      fin,
      approx: entete.approx === true,
      ...(lireJour(entete.date) && { date: lireJour(entete.date) }),
      ...(VECUS.includes(entete.vecu as Vecu) && { vecu: entete.vecu as Vecu }),
      lieux,
      themes: liste(entete.themes),
      regions: liste(entete.regions),
      importance: (importanceValide ? importance : 3) as Fiche['importance'],
      liens: liste(entete.liens).map(idDeReference),
      relations,
      images,
      sources: liste(entete.sources),
      ...(lireRelecture(entete['a-relire']) && { aRelire: lireRelecture(entete['a-relire']) }),
      masque: entete.masque === true,
      corps: morceaux[2].trim(),
    },
  }
}

/** `a-relire: claude` (who wrote it), or `a-relire: true`. */
function lireRelecture(valeur: unknown): string | undefined {
  if (valeur === true) return 'oui'
  return typeof valeur === 'string' && valeur.trim() ? valeur.trim() : undefined
}
