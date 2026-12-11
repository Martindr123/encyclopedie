// Checks the real fiches of contenu/. Run alone with: npm run verifier-fiches
import { expect, it } from 'vitest'
import { depotContenu } from './depot'

it('every fiche in contenu/ is valid and every link leads somewhere', () => {
  const depot = depotContenu()
  expect(depot.fiches.length).toBeGreaterThan(0)
  expect(depot.erreurs, depot.erreurs.join('\n')).toEqual([])
})
