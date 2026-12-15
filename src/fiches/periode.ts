import type { Fiche } from './modele'
import { formaterAnnee } from '../temps/dates'

const JOUR = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "15 décembre 2026", "du 15 au 22 décembre 2026", "du 28 décembre 2026 au 3 janvier 2027". */
export function formaterJour(date: string): string {
  const [a, b] = date.split('/').map((d) => new Date(`${d}T00:00:00Z`))
  if (!b || b.getTime() === a.getTime()) return JOUR.format(a)
  const [ja, jb] = [JOUR.formatToParts(a), JOUR.formatToParts(b)]
  const part = (p: Intl.DateTimeFormatPart[], t: string) => p.find((x) => x.type === t)?.value
  if (part(ja, 'year') !== part(jb, 'year')) return `du ${JOUR.format(a)} au ${JOUR.format(b)}`
  if (part(ja, 'month') !== part(jb, 'month')) {
    return `du ${part(ja, 'day')} ${part(ja, 'month')} au ${JOUR.format(b)}`
  }
  return `du ${part(ja, 'day')} au ${JOUR.format(b)}`
}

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
