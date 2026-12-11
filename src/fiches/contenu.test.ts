// Checks the real fiches of contenu/. Run alone with: npm run verifier-fiches
import { expect, it } from 'vitest'
import { depotContenu } from './depot'

it('every fiche in contenu/ is valid and every link leads somewhere', () => {
  const depot = depotContenu()
  expect(depot.fiches.length).toBeGreaterThan(0)
  expect(depot.erreurs, depot.erreurs.join('\n')).toEqual([])
})

it('every image listed in a fiche exists in contenu/', () => {
  const existantes = new Set(
    Object.keys(import.meta.glob('/contenu/medias/**/*', { query: '?url' })).map((c) =>
      c.replace('/contenu/', ''),
    ),
  )
  const manquantes = depotContenu().fiches.flatMap((f) =>
    f.images.filter((i) => !existantes.has(i.fichier)).map((i) => `${f.id} : ${i.fichier}`),
  )
  expect(manquantes, manquantes.join('\n')).toEqual([])
})
