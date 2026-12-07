import { useState } from 'react'
import { useI18n } from './i18n.ts'
import { CLASS_COLORS, MIN_POPULATION, NEUTRAL_COLOR } from './scale.ts'
import type { Measure } from './types.ts'

function Legend({ measure }: { measure: Measure }) {
  const { t, num } = useI18n()
  // Open on wide screens; collapsed on phones, where it would cover the map.
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 801px)').matches)

  return (
    <div className="legend">
      <button type="button" className="legend-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {t.legend} {open ? '▾' : '▸'}
      </button>
      {open && (
        <>
          <h3>{t.legendTitle(measure === 'nearby')}</h3>
          <ul>
            {CLASS_COLORS.map((color, i) => (
              <li key={color}>
                <span className="swatch" style={{ background: color }} />
                {t.classes[i]}
              </li>
            ))}
            <li>
              <span className="swatch" style={{ background: NEUTRAL_COLOR }} />
              {t.legendNotRated(num(MIN_POPULATION))}
            </li>
          </ul>
          <p className="legend-offices">
            <span className="dot" /> {t.office}
            <span className="dot approximate" /> {t.approximate}
          </p>
        </>
      )}
    </div>
  )
}

export default Legend
