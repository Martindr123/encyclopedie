// The capitals quiz as the app plays it: screens, timer, messages and what the
// map must show. The rules themselves are in quiz.ts.
//
// Usage in a component: `const jeu = creerJeu(() => pays)`, then `jeu.ecran`,
// `jeu.carte` (for the map), `jeu.commencer('Europe')`, `jeu.toucher(iso)`…

import type { QuizCarte } from '../carte/reperes'
import type { Continent, Pays } from '../monde/monde'
import {
  ESSAIS,
  aRevoir,
  enregistrerRecord,
  lireRecords,
  nouvellePartie,
  pourcentage,
  questionActuelle,
  repondre,
  terminee,
  type Partie,
  type Record_,
} from './quiz'

export type Ecran = 'choix' | 'jeu' | 'fin'

export interface Message {
  texte: string
  ton: 'juste' | 'faux' | 'rate'
}

/** Area to frame for a continent: [west, south, east, north]. */
export function cadreDe(points: [number, number][]): [number, number, number, number] {
  // Oceania crosses the 180th meridian: count western longitudes past 180.
  const traverse = points.some(([lon]) => lon > 150) && points.some(([lon]) => lon < -150)
  const lons = points.map(([lon]) => (traverse && lon < 0 ? lon + 360 : lon))
  const lats = points.map(([, lat]) => lat)
  const marge = 3
  return [
    Math.min(...lons) - marge,
    Math.max(-85, Math.min(...lats) - marge),
    Math.max(...lons) + marge,
    Math.min(85, Math.max(...lats) + marge),
  ]
}

export function creerJeu(lirePays: () => Pays[]) {
  let ecran: Ecran = $state('choix')
  let partie: Partie | undefined = $state()
  let message: Message | undefined = $state()
  let etiquette: QuizCarte['etiquette'] = $state()
  let debut = 0
  let secondes = $state(0)
  let minuterie: ReturnType<typeof setInterval> | undefined
  let records: Record<string, Record_> = $state(lireRecords())
  let nouveauRecord = $state(false)

  // Rebuilt whole when the list changes, never modified: a plain Map is enough.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const parIso = $derived(new Map(lirePays().map((p) => [p.iso, p])))

  function arreterMinuterie() {
    clearInterval(minuterie)
    minuterie = undefined
  }

  function commencer(continent: Continent | null, seulement?: string[]) {
    partie = nouvellePartie(lirePays(), continent, { seulement })
    message = undefined
    etiquette = undefined
    nouveauRecord = false
    ecran = 'jeu'
    debut = Date.now()
    secondes = 0
    arreterMinuterie()
    minuterie = setInterval(() => (secondes = Math.round((Date.now() - debut) / 1000)), 1000)
  }

  function toucher(iso: string) {
    if (!partie || ecran !== 'jeu') return
    const question = questionActuelle(partie)
    if (!question) return
    const { partie: suivante, verdict } = repondre(partie, iso)
    if (verdict.type === 'ignore') return
    partie = suivante

    if (verdict.type === 'juste') {
      const essai = ESSAIS + 1 - verdict.points
      message = {
        texte:
          essai === 1
            ? `Bravo ! +${verdict.points}`
            : `Trouvé au ${essai}e essai : +${verdict.points}`,
        ton: 'juste',
      }
      etiquette = { nom: question.capitale, coords: question.coords, ton: 'juste' }
    } else if (verdict.type === 'faux') {
      const touche = parIso.get(iso)
      message = {
        texte: `Non, ici c’est ${touche?.capitale.nom} (${touche?.nom}). Encore ${verdict.restants} essai${verdict.restants > 1 ? 's' : ''}.`,
        ton: 'faux',
      }
      if (touche)
        etiquette = { nom: touche.capitale.nom, coords: touche.capitale.coords, ton: 'faux' }
    } else {
      message = { texte: `C’était ici : ${question.capitale} (${question.pays}).`, ton: 'rate' }
      etiquette = { nom: question.capitale, coords: question.coords, ton: 'rate' }
    }

    if (terminee(partie)) finir()
  }

  function finir() {
    if (!partie) return
    arreterMinuterie()
    secondes = Math.round((Date.now() - debut) / 1000)
    // Only a full game counts as a record (not a replay of mistakes).
    const complete =
      partie.questions.length === nouvellePartie(lirePays(), partie.continent).questions.length
    if (complete) {
      nouveauRecord = enregistrerRecord(partie.continent, {
        pourcentage: pourcentage(partie),
        secondes,
      })
      records = lireRecords()
    }
    ecran = 'fin'
  }

  function quitter() {
    arreterMinuterie()
    partie = undefined
    message = undefined
    etiquette = undefined
    ecran = 'choix'
  }

  // What the map shows: every capital of the game, coloured once answered.
  const carte: QuizCarte | undefined = $derived.by(() => {
    if (!partie || ecran === 'choix') return undefined
    const p = partie
    return {
      points: p.questions.map((q) => ({
        iso: q.iso,
        nom: q.capitale,
        coords: q.coords,
        etat: p.resultats[q.iso] ?? 'attente',
      })),
      cadre: cadreDe(p.questions.map((q) => q.coords)),
      etiquette,
      onclic: toucher,
    }
  })

  return {
    get ecran() {
      return ecran
    },
    get partie() {
      return partie
    },
    get question() {
      return partie && questionActuelle(partie)
    },
    get message() {
      return message
    },
    get secondes() {
      return secondes
    },
    get records() {
      return records
    },
    get nouveauRecord() {
      return nouveauRecord
    },
    get carte() {
      return carte
    },
    get pourcentage() {
      return partie ? pourcentage(partie) : 100
    },
    get aRevoir() {
      return partie ? aRevoir(partie) : []
    },
    commencer,
    toucher,
    quitter,
  }
}
