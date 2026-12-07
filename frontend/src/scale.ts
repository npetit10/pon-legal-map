import type { ExpressionSpecification } from 'maplibre-gl'
import type { County, Measure } from './types.ts'

/** Counties with fewer people of Haitian ancestry than this are not rated. */
export const MIN_POPULATION = 500
export const NEUTRAL_COLOR = '#e2e8f0'

/** Colors for organizations per 10,000 people of Haitian ancestry, worst first.
 *  The labels are translated in i18n.tsx (classes). */
export const CLASS_COLORS = ['#800026', '#e31a1c', '#fc4e2a', '#fd8d3c', '#fed976', '#ffffcc'] as const

// Where classes 2 to 5 begin. Class 1 is everything below the first edge.
const EDGES = [2, 5, 15, 40]

/** The count and rate fields a measure reads. */
export const FIELDS = {
  county: { count: 'organizations', rate: 'organizations_per_10k' },
  nearby: { count: 'nearby_organizations', rate: 'nearby_per_10k' },
} as const satisfies Record<Measure, { count: keyof County; rate: keyof County }>

/** MapLibre expression: a county's fill color from its properties. */
export function fillColor(measure: Measure) {
  const { count, rate } = FIELDS[measure]
  return [
    'case',
    // Too few people for a rate to mean much.
    ['<', ['coalesce', ['get', 'haitian_ancestry'], 0], MIN_POPULATION],
    NEUTRAL_COLOR,
    // Zero is its own class: no help at all, not just a low rate.
    ['==', ['get', count], 0],
    CLASS_COLORS[0],
    [
      'step',
      ['coalesce', ['get', rate], 0],
      CLASS_COLORS[1],
      ...EDGES.flatMap((edge, i) => [edge, CLASS_COLORS[i + 2]]),
    ],
  ] as ExpressionSpecification
}
