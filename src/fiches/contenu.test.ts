// Checks the real fiches of contenu/. Run alone with: npm run verifier-fiches
import { expect, it } from 'vitest'
import { lireDossier } from './dossier'

const contenu = () =>
  lireDossier(
    import.meta.glob<string>('/contenu/*.md', { query: '?raw', import: 'default', eager: true }),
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
