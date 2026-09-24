import type { ExpressionSpecification } from 'maplibre-gl'

/** Counties with fewer people of Haitian ancestry than this are not rated. */
export const MIN_POPULATION = 500
export const NEUTRAL_COLOR = '#e2e8f0'

/** Recognized organizations per 10,000 people of Haitian ancestry, worst first. */
export const CLASSES = [
  { color: '#800026', label: 'None' },
  { color: '#e31a1c', label: 'Under 2' },
  { color: '#fc4e2a', label: '2 to 5' },
  { color: '#fd8d3c', label: '5 to 15' },
  { color: '#fed976', label: '15 to 40' },
  { color: '#ffffcc', label: '40 or more' },
] as const

// Where classes 2 to 5 begin. Class 1 is everything below the first edge.
const EDGES = [2, 5, 15, 40]

/** MapLibre expression: a county's fill color from its properties. */
export const FILL_COLOR = [
  'case',
  // Too few people for a rate to mean much.
  ['<', ['coalesce', ['get', 'haitian_ancestry'], 0], MIN_POPULATION],
  NEUTRAL_COLOR,
  // Zero is its own class: no help at all, not just a low rate.
  ['==', ['get', 'organizations'], 0],
  CLASSES[0].color,
  [
    'step',
    ['coalesce', ['get', 'organizations_per_10k'], 0],
    CLASSES[1].color,
    ...EDGES.flatMap((edge, i) => [edge, CLASSES[i + 2].color]),
  ],
] as ExpressionSpecification
