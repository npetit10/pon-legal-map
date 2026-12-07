import CountyDetail from './CountyDetail.tsx'
import { MIN_POPULATION } from './scale.ts'
import type { County } from './types.ts'

type Props = {
  ranked: County[] | null
  rankedError: string | null
  selectedFips: string | null
  onSelect: (fips: string | null) => void
  showOffices: boolean
  onShowOffices: (show: boolean) => void
}

function Sidebar({ ranked, rankedError, selectedFips, onSelect, showOffices, onShowOffices }: Props) {
  return (
    <aside className="sidebar">
      <header>
        <h1>Pon</h1>
        <p className="subtitle">Haitian Legal Services Access Map</p>
        <p>
          Where recognized immigration legal help is scarcest for communities of Haitian ancestry,
          by county.
        </p>
        <label className="toggle">
          <input type="checkbox" checked={showOffices} onChange={(e) => onShowOffices(e.target.checked)} />
          Show offices on the map
        </label>
      </header>

      {selectedFips ? (
        <CountyDetail key={selectedFips} fips={selectedFips} onClose={() => onSelect(null)} />
      ) : (
        <section>
          <h2>Least-served counties</h2>
          <p className="note">
            Counties with at least {MIN_POPULATION} people of Haitian ancestry, fewest organizations
            per person first. Click one to see its offices.
          </p>
          {rankedError && <p className="error">Could not load the list: {rankedError}</p>}
          {!ranked && !rankedError && <p>Loading...</p>}
          <ol className="ranked">
            {ranked?.map((c) => (
              <li key={c.county_fips}>
                <button type="button" onClick={() => onSelect(c.county_fips)}>
                  <span className="name">{c.name}</span>
                  <span className="figures">
                    {(c.haitian_ancestry ?? 0).toLocaleString()} people ·{' '}
                    {c.organizations === 0
                      ? 'no organizations'
                      : `${c.organizations} organization${c.organizations === 1 ? '' : 's'}`}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <details className="about">
        <summary>About this map</summary>
        <p>
          <strong>What is counted.</strong> Organizations recognized by the U.S. Department of
          Justice (EOIR Recognition and Accreditation program) whose recognition has not expired or
          is pending renewal, placed in the county of each of their offices. Each organization is
          counted once per county.
        </p>
        <p>
          <strong>What is not.</strong> Private attorneys, pro bono programs and organizations
          outside the program are not counted, and an office may serve people well beyond its
          county. Some offices could only be placed by ZIP code or city and are marked approximate.
        </p>
        <p>
          <strong>Population.</strong> People reporting Haitian ancestry in the Census Bureau's
          2020-2024 American Community Survey, which includes U.S.-born descendants. Estimates for
          small counties are imprecise, so counties under {MIN_POPULATION} people are not rated.
        </p>
        <p>
          This map lists organizations only. It is not legal advice, and it says nothing about any
          individual's situation.
        </p>
      </details>
    </aside>
  )
}

export default Sidebar
