// Map look: an old atlas, kept quiet. Muted territory colours on paper-coloured
// land, a soft sea, thin borders. Nothing is fetched from the network: no tiles,
// no fonts (territory names are shown on click, not written on the map).

import type { FeatureCollection } from 'geojson'
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl'

export type Theme = 'clair' | 'sombre'

interface Palette {
  espace: string
  mer: string
  terre: string
  cote: string
  lac: string
  /** Rivers: a blue line on a light edge, to stand out on every territory colour. */
  fleuve: string
  bordFleuve: string
  frontiere: string
  selection: string
  teintes: string[]
}

// 12 hues, same order in both themes, so a state keeps its colour when switching.
const PALETTES: Record<Theme, Palette> = {
  clair: {
    espace: '#e9e4d8',
    mer: '#c9d6d8',
    terre: '#f2ecdf',
    cote: '#9fb3b6',
    lac: '#c9d6d8',
    fleuve: '#3f7ea6',
    bordFleuve: '#f4f1e8',
    frontiere: '#5e5240',
    selection: '#2b2418',
    teintes: [
      '#d4a85f', // ochre
      '#c0868f', // rose
      '#8fae86', // sage
      '#7f9fbe', // slate blue
      '#cc8a5a', // terracotta
      '#a796c2', // lavender
      '#93b9a6', // celadon
      '#d8bb78', // sand
      '#a9805f', // umber
      '#7fadab', // teal grey
      '#b7ab6c', // olive
      '#cf938b', // clay
    ],
  },
  sombre: {
    espace: '#121417',
    mer: '#1a2731',
    terre: '#2b2d2f',
    cote: '#46606f',
    lac: '#1a2731',
    fleuve: '#79b3d8',
    bordFleuve: '#1d2326',
    frontiere: '#f1e6cf',
    selection: '#fff6e4',
    teintes: [
      '#d0a257',
      '#c27f8b',
      '#86ad7d',
      '#7698c0',
      '#cd8250',
      '#a490c8',
      '#89b9a5',
      '#d6b86c',
      '#ad7d58',
      '#70aeac',
      '#b8ad62',
      '#d08b82',
    ],
  },
}

/** Colours of answered quiz dots, by points won (shared with the quiz panel). */
export const COULEURS_QUIZ = { 3: '#5c9a58', 2: '#e0b43c', 1: '#e08a3a', 0: '#c4473a' } as const

export function couleurEspace(theme: Theme): string {
  return PALETTES[theme].espace
}

export function couleurFleuve(theme: Theme): string {
  return PALETTES[theme].fleuve
}

/** Width of a river by its rank (1: the greatest) and the zoom. */
const largeurFleuve = (plus: number): ExpressionSpecification =>
  [
    'interpolate',
    ['linear'],
    ['zoom'],
    1,
    ['+', plus, ['match', ['get', 'rang'], 1, 1.4, 2, 1, 0.7]],
    5,
    ['+', plus, ['match', ['get', 'rang'], 1, 2.6, 2, 2, 1.5]],
    8,
    ['+', plus, ['match', ['get', 'rang'], 1, 4, 2, 3.2, 2.4]],
  ] as ExpressionSpecification

const teinte: ExpressionSpecification = ['get', 'teinte']

export function creerStyle(
  theme: Theme,
  fond: { terres: FeatureCollection; lacs: FeatureCollection },
): StyleSpecification {
  const p = PALETTES[theme]
  const couleurTerritoire: ExpressionSpecification = [
    'match',
    teinte,
    ...p.teintes.flatMap((c, i) => [i, c]),
    p.teintes[0],
  ] as ExpressionSpecification

  return {
    version: 8,
    projection: { type: 'globe' },
    sky: {
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 4, 0.2, 6, 0],
      'sky-color': p.espace,
      'horizon-color': p.mer,
      'fog-color': p.espace,
    },
    sources: {
      terres: { type: 'geojson', data: fond.terres },
      lacs: { type: 'geojson', data: fond.lacs },
      frontieres: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        generateId: true,
      },
      capitales: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      quiz: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      fleuves: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'mer', type: 'background', paint: { 'background-color': p.mer } },
      { id: 'terres', type: 'fill', source: 'terres', paint: { 'fill-color': p.terre } },
      {
        id: 'territoires',
        type: 'fill',
        source: 'frontieres',
        filter: ['!=', ['get', 'nom'], null],
        paint: {
          'fill-color': couleurTerritoire,
          'fill-opacity': [
            'case',
            ['boolean', ['feature-state', 'selection'], false],
            theme === 'clair' ? 0.85 : 0.8,
            ['boolean', ['feature-state', 'survol'], false],
            theme === 'clair' ? 0.72 : 0.62,
            theme === 'clair' ? 0.55 : 0.42,
          ],
          'fill-opacity-transition': { duration: 150 },
        },
      },
      // Countries game: the countries answered, coloured by points won (set by the map).
      {
        id: 'quiz-pays',
        type: 'fill',
        source: 'frontieres',
        paint: { 'fill-color': 'rgba(0, 0, 0, 0)', 'fill-opacity': 0.85 },
      },
      { id: 'lacs', type: 'fill', source: 'lacs', paint: { 'fill-color': p.lac } },
      {
        id: 'cotes',
        type: 'line',
        source: 'terres',
        paint: {
          'line-color': p.cote,
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.2],
        },
      },
      // Borders known precisely (2 and 3) are solid; approximate ones (1) are dotted.
      {
        id: 'frontieres-precises',
        type: 'line',
        source: 'frontieres',
        filter: ['all', ['!=', ['get', 'nom'], null], ['>=', ['get', 'precision'], 2]],
        paint: {
          'line-color': p.frontiere,
          'line-opacity': 0.45,
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 6, 1.1],
        },
      },
      {
        id: 'frontieres-approximatives',
        type: 'line',
        source: 'frontieres',
        filter: ['all', ['!=', ['get', 'nom'], null], ['<', ['get', 'precision'], 2]],
        paint: {
          'line-color': p.frontiere,
          'line-opacity': 0.35,
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 6, 1.1],
          'line-dasharray': [2, 2],
        },
      },
      // Rivers (Geography tab): a light edge, then the blue line, wider for the
      // greatest. Their colour changes during the rivers game (set by the map).
      {
        id: 'fleuves-bord',
        type: 'line',
        source: 'fleuves',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': p.bordFleuve,
          'line-opacity': 0.75,
          'line-width': largeurFleuve(2),
        },
      },
      {
        id: 'fleuves',
        type: 'line',
        source: 'fleuves',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': p.fleuve, 'line-width': largeurFleuve(0) },
      },
      // Capitals: small dots without names, quiet at world scale.
      {
        id: 'capitales',
        type: 'circle',
        source: 'capitales',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.8, 4, 3, 7, 4.5],
          'circle-color': p.selection,
          'circle-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 4, 0.85],
          'circle-stroke-color': p.terre,
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 4, 1.2],
          'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 4, 0.9],
        },
      },
      {
        id: 'selection',
        type: 'line',
        source: 'frontieres',
        paint: {
          'line-color': p.selection,
          'line-width': 2,
          'line-opacity': ['case', ['boolean', ['feature-state', 'selection'], false], 0.9, 0],
        },
      },
      // Capitals quiz: dots to tap, coloured once answered (Seterra's colours:
      // first try, second, third, missed).
      {
        id: 'quiz',
        type: 'circle',
        source: 'quiz',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 4, 4, 5.5, 7, 7.5],
          'circle-color': [
            'match',
            ['to-string', ['get', 'etat']],
            '3',
            COULEURS_QUIZ[3],
            '2',
            COULEURS_QUIZ[2],
            '1',
            COULEURS_QUIZ[1],
            '0',
            COULEURS_QUIZ[0],
            p.selection,
          ],
          'circle-stroke-color': p.terre,
          'circle-stroke-width': 1.5,
        },
      },
    ],
  }
}
