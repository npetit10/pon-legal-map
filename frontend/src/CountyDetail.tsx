import { useApi } from './api.ts'
import { useI18n } from './i18n.ts'
import { officeType } from './messages.ts'
import { MIN_POPULATION } from './scale.ts'
import type { CountyWithProviders, NearbyProvider, Provider } from './types.ts'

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

function Office({ p, distance }: { p: Provider; distance?: string }) {
  const { t } = useI18n()
  return (
    <li>
      <strong>{p.organization}</strong>
      <div>
        {officeType(p.office_type, t)}
        {distance && <span className="distance"> · {distance}</span>}
      </div>
      <div>{address(p)}</div>
      {p.phone && (
        <div>
          <a href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>{p.phone}</a>
        </div>
      )}
      <div className="tags">
        {p.pending_renewal && <span className="tag">{t.renewalPending}</span>}
        {p.approximate_location && <span className="tag">{t.approximate}</span>}
      </div>
    </li>
  )
}

function CountyDetail({ fips, onClose }: { fips: string; onClose: () => void }) {
  const { t, num } = useI18n()
  const { data: county, error, loading } = useApi<CountyWithProviders>(`/counties/${fips}`)
  const rate = (value: number | null) => (value === null ? '—' : num(value, 1))
  const nearbyDistance = (p: NearbyProvider) =>
    [t.milesAway(num(p.distance_miles, 1)), p.county_name].filter(Boolean).join(' · ')

  return (
    <section className="detail">
      <button type="button" className="link" onClick={onClose}>
        {t.back}
      </button>
      {loading && <p>{t.loading}</p>}
      {error && (
        <p className="error">
          {t.countyError} {error}
        </p>
      )}
      {county && (
        <>
          <h2>{county.name}</h2>
          <dl className="stats">
            <Stat label={t.statAncestry} value={num(county.haitian_ancestry ?? 0)} />
            <Stat label={t.statBorn} value={num(county.haitian_born ?? 0)} />
            <Stat label={t.statOrgs} value={num(county.organizations)} />
            <Stat label={t.statPer10k} value={rate(county.organizations_per_10k)} />
            <Stat label={t.statNearby} value={num(county.nearby_organizations)} />
            <Stat label={t.statNearbyPer10k} value={rate(county.nearby_per_10k)} />
          </dl>
          {(county.haitian_ancestry ?? 0) < MIN_POPULATION && (
            <p className="note">{t.notRated(num(MIN_POPULATION))}</p>
          )}

          <h3>{t.officesHere}</h3>
          {county.providers.length === 0 ? (
            <p className="note">{t.noOffices}</p>
          ) : (
            <ul className="providers">
              {county.providers.map((p, i) => (
                <Office key={`${p.organization}-${i}`} p={p} />
              ))}
            </ul>
          )}

          <h3>{t.nearbyHeading}</h3>
          {county.nearby_providers.length === 0 ? (
            <p className="note">{t.noNearby}</p>
          ) : (
            <>
              <p className="note">{t.nearbyNote}</p>
              <ul className="providers">
                {county.nearby_providers.map((p, i) => (
                  <Office key={`${p.organization}-${i}`} p={p} distance={nearbyDistance(p)} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  )
}

export default CountyDetail
