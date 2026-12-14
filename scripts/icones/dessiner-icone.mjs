// Draws the app's icon: a globe of the real continents (Natural Earth, from
// donnees/fond/terres.geojson), seen from above Europe and Africa like the map
// at launch, circled by a golden ring, as on an armillary sphere: time.
//
// Writes two SVG files, then `sh scripts/generer-icones.sh` makes the PNGs:
// - scripts/icones/icone-pleine.svg: full square, for iPhone and Android, which
//   round the corners themselves;
// - public/favicon.svg: a rounded square with margins, for Mac and browser tabs.
//
// Run from the project root: node scripts/icones/dessiner-icone.mjs

import { readFileSync, writeFileSync } from 'node:fs'

const TAILLE = 1024
const CENTRE = 512
const RAYON = 300
// Point of the Earth seen at the centre: [longitude, latitude].
const VUE = [18, 28]
// Points closer than this on the icon (in pixels) are merged.
const PAS = 2.2

// --- Orthographic projection -------------------------------------------------

const rad = (d) => (d * Math.PI) / 180
const [l0, p0] = VUE.map(rad)

/** A point of the Earth in 3D, the viewer looking down the z axis. */
function enEspace([lon, lat]) {
  const l = rad(lon) - l0
  const p = rad(lat)
  const x = Math.cos(p) * Math.sin(l)
  const y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)
  const z = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l)
  return [x, y, z]
}

const aEcran = ([x, y]) => [CENTRE + x * RAYON, CENTRE - y * RAYON]

/** Keeps the visible half of a ring (z >= 0); the cut follows the globe's edge. */
function partieVisible(anneau) {
  const points = anneau.map(enEspace)
  const sortie = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    if (a[2] >= 0) sortie.push({ p: a })
    if (a[2] >= 0 !== b[2] >= 0) {
      const t = a[2] / (a[2] - b[2])
      const x = a[0] + t * (b[0] - a[0])
      const y = a[1] + t * (b[1] - a[1])
      const n = Math.hypot(x, y) || 1
      sortie.push({ p: [x / n, y / n, 0], bord: true })
    }
  }
  // Two edge points in a row: walk along the edge between them (shorter way).
  const complet = []
  for (let i = 0; i < sortie.length; i++) {
    const a = sortie[i]
    const b = sortie[(i + 1) % sortie.length]
    complet.push(a.p)
    if (a.bord && b.bord) {
      const da = Math.atan2(a.p[1], a.p[0])
      let ecart = Math.atan2(b.p[1], b.p[0]) - da
      if (ecart > Math.PI) ecart -= 2 * Math.PI
      if (ecart < -Math.PI) ecart += 2 * Math.PI
      const n = Math.ceil(Math.abs(ecart) / 0.03)
      for (let k = 1; k < n; k++) {
        const t = da + (ecart * k) / n
        complet.push([Math.cos(t), Math.sin(t), 0])
      }
    }
  }
  return complet
}

/** SVG path of projected rings, with points closer than PAS merged. */
function chemin(anneaux, ferme = true) {
  let d = ''
  for (const anneau of anneaux) {
    const pts = []
    for (const p of anneau.map(aEcran)) {
      const dernier = pts.at(-1)
      if (!dernier || Math.hypot(p[0] - dernier[0], p[1] - dernier[1]) >= PAS) pts.push(p)
    }
    if (pts.length < (ferme ? 3 : 2)) continue
    d += 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + (ferme ? 'Z' : '')
  }
  return d
}

// --- The continents ------------------------------------------------------------

const terres = JSON.parse(readFileSync('donnees/fond/terres.geojson', 'utf8'))
const anneaux = []
for (const f of terres.features) {
  const g = f.geometry
  const polygones = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
  for (const poly of polygones) {
    const visible = partieVisible(poly[0])
    // Too small to be seen on an icon: left out.
    const xs = visible.map((p) => p[0])
    const ys = visible.map((p) => p[1])
    if (visible.length < 3) continue
    const taille = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
    if (taille * RAYON * RAYON < 30) continue
    anneaux.push(visible)
  }
}
const continents = chemin(anneaux)

// --- Graticule: a meridian every 30°, a parallel every 30° ----------------------

const lignes = []
const visibles = (points) => {
  // Splits a line where it passes behind the globe.
  const morceaux = [[]]
  for (const p of points.map(enEspace)) {
    if (p[2] > 0.02) morceaux.at(-1).push(p)
    else if (morceaux.at(-1).length) morceaux.push([])
  }
  return morceaux.filter((m) => m.length > 1)
}
for (let lon = -180; lon < 180; lon += 30) {
  const pts = []
  for (let lat = -80; lat <= 80; lat += 2) pts.push([lon, lat])
  lignes.push(...visibles(pts))
}
for (let lat = -60; lat <= 60; lat += 30) {
  const pts = []
  for (let lon = -180; lon <= 180; lon += 2) pts.push([lon, lat])
  lignes.push(...visibles(pts))
}
const graticule = chemin(lignes, false)

// --- The golden ring -------------------------------------------------------------

// An ellipse around the globe, tilted: its back half is drawn behind the globe,
// its front half over it. Ticks mark it like a dial.
const ANNEAU = { rx: 412, ry: 108, angle: -22 }
function arc(debut, fin) {
  const pts = []
  for (let t = debut; t <= fin + 1e-9; t += Math.PI / 90) {
    pts.push([CENTRE + ANNEAU.rx * Math.cos(t), CENTRE + ANNEAU.ry * Math.sin(t)])
  }
  return 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')
}
function graduations(debut, fin) {
  let d = ''
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * 2 * Math.PI
    if (t < debut || t > fin) continue
    const long = i % 4 === 0 ? 20 : 10
    const [c, s] = [Math.cos(t), Math.sin(t)]
    // Normal of the ellipse at this point.
    const nx = c / ANNEAU.rx
    const ny = s / ANNEAU.ry
    const n = Math.hypot(nx, ny)
    const x = CENTRE + ANNEAU.rx * c
    const y = CENTRE + ANNEAU.ry * s
    const dx = (nx / n) * long * 0.5
    const dy = (ny / n) * long * 0.5
    d += `M${(x - dx).toFixed(1)} ${(y - dy).toFixed(1)}L${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`
  }
  return d
}
const rotation = `rotate(${ANNEAU.angle} ${CENTRE} ${CENTRE})`
const derriere = arc(Math.PI, 2 * Math.PI)
const devant = arc(0, Math.PI)

// --- The drawing -----------------------------------------------------------------

function dessin({ arrondi }) {
  // Rounded square for Mac (824 px out of 1024, as macOS icons), or full square.
  const fond = arrondi
    ? `<rect x="100" y="112" width="824" height="824" rx="185" fill="#000" fill-opacity="0.35" filter="url(#flou)"/>
  <rect x="100" y="100" width="824" height="824" rx="185" fill="url(#encre)"/>
  <rect x="100.5" y="100.5" width="823" height="823" rx="184.5" fill="none" stroke="#ffffff" stroke-opacity="0.08"/>`
    : `<rect width="${TAILLE}" height="${TAILLE}" fill="url(#encre)"/>`
  // Inside the rounded square, everything is a little smaller.
  const echelle = arrondi ? `translate(512 512) scale(0.8) translate(-512 -512)` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TAILLE} ${TAILLE}">
  <!-- Generated by scripts/icones/dessiner-icone.mjs. Continents: Natural Earth (public domain). -->
  <defs>
    <linearGradient id="encre" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#34566d"/>
      <stop offset="1" stop-color="#1c3142"/>
    </linearGradient>
    <radialGradient id="mer" cx="0.38" cy="0.34" r="0.75">
      <stop offset="0" stop-color="#eef1ec"/>
      <stop offset="0.6" stop-color="#cbd8d8"/>
      <stop offset="1" stop-color="#9fb5bb"/>
    </radialGradient>
    <linearGradient id="terre" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#e3cf9f"/>
      <stop offset="1" stop-color="#c9a466"/>
    </linearGradient>
    <radialGradient id="ombre" cx="0.36" cy="0.32" r="0.78">
      <stop offset="0.55" stop-color="#0d1f2b" stop-opacity="0"/>
      <stop offset="1" stop-color="#0d1f2b" stop-opacity="0.42"/>
    </radialGradient>
    <radialGradient id="reflet" cx="0.34" cy="0.28" r="0.32">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="or" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3d99a"/>
      <stop offset="0.5" stop-color="#d9ad5c"/>
      <stop offset="1" stop-color="#a77a33"/>
    </linearGradient>
    <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.6" stop-color="#9cc3d6" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#9cc3d6" stop-opacity="0"/>
    </radialGradient>
    <filter id="flou" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="14"/></filter>
    <clipPath id="globe"><circle cx="${CENTRE}" cy="${CENTRE}" r="${RAYON}"/></clipPath>
  </defs>
  ${fond}
  <g transform="${echelle}">
    <circle cx="${CENTRE}" cy="${CENTRE}" r="${RAYON + 70}" fill="url(#halo)"/>
    <g transform="${rotation}" fill="none" stroke="url(#or)" stroke-linecap="round">
      <path d="${derriere}" stroke-width="15" stroke-opacity="0.75"/>
      <path d="${graduations(Math.PI, 2 * Math.PI)}" stroke-width="4" stroke-opacity="0.75"/>
    </g>
    <circle cx="${CENTRE}" cy="${CENTRE}" r="${RAYON}" fill="url(#mer)"/>
    <g clip-path="url(#globe)">
      <path d="${graticule}" fill="none" stroke="#2f4a5e" stroke-opacity="0.16" stroke-width="2.2"/>
      <path d="${continents}" fill="url(#terre)" stroke="#8c6a38" stroke-width="2.4" stroke-linejoin="round" fill-rule="nonzero"/>
      <circle cx="${CENTRE}" cy="${CENTRE}" r="${RAYON}" fill="url(#ombre)"/>
      <circle cx="${CENTRE}" cy="${CENTRE}" r="${RAYON}" fill="url(#reflet)"/>
    </g>
    <circle cx="${CENTRE}" cy="${CENTRE}" r="${RAYON - 1.5}" fill="none" stroke="#0d1f2b" stroke-opacity="0.35" stroke-width="3"/>
    <g transform="${rotation}" fill="none" stroke="url(#or)" stroke-linecap="round">
      <path d="${devant}" stroke-width="16"/>
      <path d="${graduations(0, Math.PI)}" stroke-width="4"/>
    </g>
  </g>
</svg>
`
}

writeFileSync('scripts/icones/icone-pleine.svg', dessin({ arrondi: false }))
writeFileSync('public/favicon.svg', dessin({ arrondi: true }))
console.log('Icônes dessinées : scripts/icones/icone-pleine.svg et public/favicon.svg')
