import { useState } from 'react'
import { CLASSES, MIN_POPULATION, NEUTRAL_COLOR } from './scale.ts'

function Legend() {
  // Open on wide screens; collapsed on phones, where it would cover the map.
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 801px)').matches)

  return (
    <div className="legend">
      <button type="button" className="legend-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        Legend {open ? '▾' : '▸'}
      </button>
      {open && (
        <>
          <h3>Recognized organizations per 10,000 people of Haitian ancestry</h3>
          <ul>
            {CLASSES.map((c) => (
              <li key={c.label}>
                <span className="swatch" style={{ background: c.color }} />
                {c.label}
              </li>
            ))}
            <li>
              <span className="swatch" style={{ background: NEUTRAL_COLOR }} />
              Under {MIN_POPULATION} people (not rated)
            </li>
          </ul>
          <p className="legend-offices">
            <span className="dot" /> Office
            <span className="dot approximate" /> Approximate location
          </p>
        </>
      )}
    </div>
  )
}

export default Legend
