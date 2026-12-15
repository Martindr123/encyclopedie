// Frames a shape on the globe in the part of the screen the panels leave
// free (above the bottom sheet on a phone, left of the side panel).
//
// MapLibre's fitBounds does this by shifting the view, which works when the
// globe is larger than the screen. A big country (Canada, Russia) in a small
// free space would need a zoom below the minimum: MapLibre then keeps the
// zoom at the minimum but still shifts the centre, and the country ends up on
// the far side of the globe. Below a floor zoom, the shape is centred at that
// floor instead: the globe still covers the screen there, so the shift moves
// the shape into the free space instead of turning it to the edge of the disc.

import type { LngLatBoundsLike, Map } from 'maplibre-gl'
import { LngLatBounds } from 'maplibre-gl'

/** Below this zoom the globe is smaller than the screen. */
export const zoomPlancher = (largeur: number) => (largeur < 900 ? 2.3 : 1.9)

export function cadrer(
  carte: Map,
  cadre: LngLatBoundsLike,
  marges: { top: number; bottom: number; left: number; right: number },
  options: { maxZoom: number; duration: number },
) {
  const camera = carte.cameraForBounds(cadre, { padding: marges, maxZoom: options.maxZoom })
  const plancher = Math.max(zoomPlancher(carte.getContainer().clientWidth), carte.getMinZoom())
  if (camera?.zoom !== undefined && camera.zoom >= plancher) {
    carte.fitBounds(cadre, { padding: marges, ...options })
    return
  }
  carte.flyTo({
    center: LngLatBounds.convert(cadre).getCenter(),
    zoom: plancher,
    offset: [(marges.left - marges.right) / 2, (marges.top - marges.bottom) / 2],
    duration: options.duration,
  })
}
