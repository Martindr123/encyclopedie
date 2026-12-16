// The Geography games as the app plays them: screens, timer, messages and what
// the map must show. The rules themselves are in quiz.ts.
//
// Usage in a component: `const jeu = creerJeu((sorte) => questions)`, then
// `jeu.ecran`, `jeu.carte` (for the map), `jeu.commencer('pays', 'Europe')`,
// `jeu.toucher(id)`…

import type { EtatQuiz, QuizCarte } from '../carte/reperes'
import {
  ESSAIS,
  aRevoir,
  cleRecord,
  enregistrerRecord,
  lireRecords,
  nouvellePartie,
  pourcentage,
  questionActuelle,
  questionsDu,
  repondre,
  terminee,
  type Partie,
  type Question,
  type Record_,
  type SorteJeu,
} from './quiz'

export type Ecran = 'choix' | 'jeu' | 'fin'

export interface Message {
  texte: string
  ton: 'juste' | 'faux' | 'rate'
}

/** Area to frame: [west, south, east, north]. */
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

export interface OptionsJeu {
  /** All the questions of a game, every set together. */
  questions: (sorte: SorteJeu) => Question[]
  /** Countries too small to tap on the map: played as a dot (countries game). */
  petits?: () => Set<string>
  /** A frame for a game, when the questions' points are not enough (rivers). */
  cadre?: (sorte: SorteJeu, questions: Question[]) => [number, number, number, number] | undefined
}

/** "la Loire", "Paris (France)": a question as the messages name it. */
function nommer(sorte: SorteJeu, q: Question) {
  return sorte === 'capitales' && q.detail ? `${q.nom} (${q.detail})` : q.nom
}

export function creerJeu(options: OptionsJeu) {
  let ecran: Ecran = $state('choix')
  let partie: Partie | undefined = $state()
  let message: Message | undefined = $state()
  let etiquette: QuizCarte['etiquette'] = $state()
  let debut = 0
  let secondes = $state(0)
  let minuterie: ReturnType<typeof setInterval> | undefined
  let records: Record<string, Record_> = $state(lireRecords())
  let nouveauRecord = $state(false)

  function arreterMinuterie() {
    clearInterval(minuterie)
    minuterie = undefined
  }

  function commencer(sorte: SorteJeu, groupe: string | null, seulement?: string[]) {
    partie = nouvellePartie(sorte, options.questions(sorte), groupe, { seulement })
    message = undefined
    etiquette = undefined
    nouveauRecord = false
    ecran = 'jeu'
    debut = Date.now()
    secondes = 0
    arreterMinuterie()
    minuterie = setInterval(() => (secondes = Math.round((Date.now() - debut) / 1000)), 1000)
  }

  function toucher(id: string) {
    if (!partie || ecran !== 'jeu') return
    const question = questionActuelle(partie)
    if (!question) return
    const sorte = partie.sorte
    const { partie: suivante, verdict } = repondre(partie, id)
    if (verdict.type === 'ignore') return
    partie = suivante

    if (verdict.type === 'juste') {
      const essai = ESSAIS + 1 - verdict.points
      const debutMessage = essai === 1 ? 'Bravo !' : `Trouvé au ${essai}e essai :`
      // What to learn with it: the country of a capital, the capital of a country…
      message = {
        texte: `${debutMessage} ${question.nom}${question.detail ? ` · ${question.detail}` : ''} · +${verdict.points}`,
        ton: 'juste',
      }
      etiquette = { nom: nommer(sorte, question), coords: question.coords, ton: 'juste' }
    } else if (verdict.type === 'faux') {
      const touche = options.questions(sorte).find((q) => q.id === id)
      const restants = `Encore ${verdict.restants} essai${verdict.restants > 1 ? 's' : ''}.`
      message = {
        texte: touche ? `Non, ici : ${nommer(sorte, touche)}. ${restants}` : restants,
        ton: 'faux',
      }
      if (touche) etiquette = { nom: nommer(sorte, touche), coords: touche.coords, ton: 'faux' }
    } else {
      message = { texte: `C’était ici : ${nommer(sorte, question)}.`, ton: 'rate' }
      etiquette = { nom: nommer(sorte, question), coords: question.coords, ton: 'rate' }
    }

    if (terminee(partie)) finir()
  }

  function finir() {
    if (!partie) return
    arreterMinuterie()
    secondes = Math.round((Date.now() - debut) / 1000)
    // Only a full game counts as a record (not a replay of mistakes).
    const toutes = questionsDu(options.questions(partie.sorte), partie.groupe)
    if (partie.questions.length === toutes.length) {
      nouveauRecord = enregistrerRecord(cleRecord(partie.sorte, partie.groupe), {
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

  // What the map shows: the game's capitals, countries or rivers, coloured once
  // answered, and the names found so far.
  const carte: QuizCarte | undefined = $derived.by(() => {
    if (!partie || ecran === 'choix') return undefined
    const p = partie
    const etat = (id: string): EtatQuiz => p.resultats[id] ?? 'attente'
    const petits = options.petits?.()
    const enPoints =
      p.sorte === 'capitales'
        ? p.questions
        : p.sorte === 'pays'
          ? p.questions.filter((q) => petits?.has(q.id))
          : []
    return {
      sorte: p.sorte,
      points: enPoints.map((q) => ({ iso: q.id, nom: q.nom, coords: q.coords, etat: etat(q.id) })),
      etats: Object.fromEntries(p.questions.map((q) => [q.id, etat(q.id)])),
      cadre: options.cadre?.(p.sorte, p.questions) ?? cadreDe(p.questions.map((q) => q.coords)),
      etiquette,
      trouves: p.questions
        .filter((q) => (p.resultats[q.id] ?? 0) > 0)
        .map((q) => ({ id: q.id, nom: q.nom, coords: q.coords })),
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
