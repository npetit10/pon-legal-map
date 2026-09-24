import { useApi } from './api.ts'
import { MIN_POPULATION } from './scale.ts'
import type { CountyWithProviders, Provider } from './types.ts'

function address(p: Provider) {
  return [p.street, `${p.city}, ${p.state} ${p.zip}`].filter(Boolean).join(', ')
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function CountyDetail({ fips, onClose }: { fips: string; onClose: () => void }) {
  const { data: county, error, loading } = useApi<CountyWithProviders>(`/counties/${fips}`)

  return (
    <section className="detail">
      <button type="button" className="link" onClick={onClose}>
        ← All counties
      </button>
      {loading && <p>Loading...</p>}
      {error && <p className="error">Could not load this county: {error}</p>}
      {county && (
        <>
          <h2>{county.name}</h2>
          <dl className="stats">
            <Stat label="People of Haitian ancestry" value={(county.haitian_ancestry ?? 0).toLocaleString()} />
            <Stat label="Born in Haiti" value={(county.haitian_born ?? 0).toLocaleString()} />
            <Stat label="Recognized organizations" value={county.organizations.toString()} />
            <Stat
              label="Per 10,000 people"
              value={county.organizations_per_10k === null ? 'n/a' : county.organizations_per_10k.toFixed(1)}
            />
          </dl>
          {(county.haitian_ancestry ?? 0) < MIN_POPULATION && (
            <p className="note">
              Fewer than {MIN_POPULATION} people of Haitian ancestry live here, so this county is not
              rated on the map.
            </p>
          )}
          <h3>Offices in this county</h3>
          {county.providers.length === 0 ? (
            <p className="note">
              No organization with a current DOJ recognition lists an office here. Organizations in
              nearby counties may still serve this area.
            </p>
          ) : (
            <ul className="providers">
              {county.providers.map((p, i) => (
                <li key={`${p.organization}-${i}`}>
                  <strong>{p.organization}</strong>
                  <div>{p.office_type}</div>
                  <div>{address(p)}</div>
                  {p.phone && (
                    <div>
                      <a href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>{p.phone}</a>
                    </div>
                  )}
                  <div className="tags">
                    {p.pending_renewal && <span className="tag">Renewal pending</span>}
                    {p.approximate_location && <span className="tag">Approximate location</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

export default CountyDetail
