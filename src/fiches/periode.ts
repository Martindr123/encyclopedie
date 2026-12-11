import type { Fiche } from './modele'
import { formaterAnnee } from '../temps/dates'

/** "325", "vers 1503 – 1519", "330 – 1453", "500 – 300 av. J.-C." */
export function formaterPeriode(
  fiche: Pick<Fiche, 'debut' | 'fin' | 'approx'>,
): string | undefined {
  const { debut, fin, approx } = fiche
  if (debut === undefined) return undefined
  const prefixe = approx ? 'vers ' : ''
  if (fin === undefined || fin === debut) return prefixe + formaterAnnee(debut)
  if (debut < 0 && fin < 0) return `${prefixe}${-debut} – ${formaterAnnee(fin)}`
  return `${prefixe}${formaterAnnee(debut)} – ${formaterAnnee(fin)}`
}
