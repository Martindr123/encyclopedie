// Checks the real fiches of contenu/. Run alone with: npm run verifier-fiches
import { expect, it } from 'vitest'
import { lireDonneesReference } from '../notions/donneesReference'
import { notionsDeReference } from '../notions/notions'
import { lireDossier } from './dossier'

// A fiche may link to a notion of the app (a state, a writer, a work…).
const json = import.meta.glob<unknown>('/donnees/**/*.json', { import: 'default', eager: true })
const r = lireDonneesReference((chemin) => json[`/${chemin}`])
const idsDeReference = new Set(
  notionsDeReference(r.territoires, r.monde, r.frise, r.themes).map((n) => n.id),
)

const contenu = () =>
  lireDossier(
    import.meta.glob<string>('/contenu/*.md', { query: '?raw', import: 'default', eager: true }),
    idsDeReference,
  )

it('every fiche in contenu/ is valid and every link leads somewhere', () => {
  const { fiches, erreurs } = contenu()
  expect(fiches.length).toBeGreaterThan(0)
  expect(erreurs, erreurs.join('\n')).toEqual([])
})

it('every image listed in a fiche exists in contenu/', () => {
  const existantes = new Set(
    Object.keys(import.meta.glob('/contenu/medias/**/*', { query: '?url' })).map((c) =>
      c.replace('/contenu/', ''),
    ),
  )
  const manquantes = contenu().fiches.flatMap((f) =>
    f.images.filter((i) => !existantes.has(i.fichier)).map((i) => `${f.id} : ${i.fichier}`),
  )
  expect(manquantes, manquantes.join('\n')).toEqual([])
})
