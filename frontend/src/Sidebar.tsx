import CountyDetail from './CountyDetail.tsx'
import { useI18n } from './i18n.ts'
import { LANGS } from './messages.ts'
import { FIELDS, MIN_POPULATION } from './scale.ts'
import type { County, DatasetInfo, Measure } from './types.ts'

// Official pages to check an organization or find free help.
const LINKS = {
  officialRoster: 'https://www.justice.gov/eoir/recognition-accreditation-roster-reports',
  proBono: 'https://www.justice.gov/eoir/list-pro-bono-legal-service-providers',
  scams: 'https://www.uscis.gov/scams-fraud-and-misconduct/avoid-scams/common-scams',
} as const

type Props = {
  info: DatasetInfo | null
  ranked: County[] | null
  rankedError: string | null
  selectedFips: string | null
  onSelect: (fips: string | null) => void
  measure: Measure
  onMeasure: (measure: Measure) => void
  showOffices: boolean
  onShowOffices: (show: boolean) => void
}

function Sidebar({
  info,
  ranked,
  rankedError,
  selectedFips,
  onSelect,
  measure,
  onMeasure,
  showOffices,
  onShowOffices,
}: Props) {
  const { lang, setLang, t, num, date } = useI18n()
  const min = num(MIN_POPULATION)
  const rosterDate = info?.roster_updated ? date(info.roster_updated) : null
  const count = (c: County) => {
    const n = c[FIELDS[measure].count]
    return measure === 'nearby' ? t.orgCountNearby(n, num(n)) : t.orgCount(n, num(n))
  }

  return (
    <aside className="sidebar">
      <header>
        <div className="title-row">
          <h1>Pon</h1>
          <nav className="langs" aria-label={t.language}>
            {LANGS.map((l) => (
              <button
                key={l.code}
                type="button"
                lang={l.code}
                aria-pressed={lang === l.code}
                onClick={() => setLang(l.code)}
              >
                {l.label}
              </button>
            ))}
          </nav>
        </div>
        <p className="subtitle">{t.subtitle}</p>
        <p>{t.tagline}</p>
        {info && rosterDate && <p className="note data-date">{t.dataAsOf(rosterDate, info.acs_period)}</p>}

        <div className="notice" role="note">
          <p>{t.notice}</p>
          <ul>
            {(Object.keys(LINKS) as (keyof typeof LINKS)[]).map((key) => (
              <li key={key}>
                <a href={LINKS[key]} target="_blank" rel="noreferrer">
                  {t[key]}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <fieldset className="measure">
          <legend>{t.measure}</legend>
          {(['county', 'nearby'] as const).map((m) => (
            <label key={m}>
              <input
                type="radio"
                name="measure"
                checked={measure === m}
                onChange={() => onMeasure(m)}
              />
              {m === 'county' ? t.inCounty : t.nearby}
            </label>
          ))}
        </fieldset>
        <label className="toggle">
          <input type="checkbox" checked={showOffices} onChange={(e) => onShowOffices(e.target.checked)} />
          {t.showOffices}
        </label>
      </header>

      {selectedFips ? (
        <CountyDetail key={selectedFips} fips={selectedFips} onClose={() => onSelect(null)} />
      ) : (
        <section>
          <h2>{t.leastServed}</h2>
          <p className="note">{t.rankedNote(min, measure === 'nearby')}</p>
          {rankedError && (
            <p className="error">
              {t.listError} {rankedError}
            </p>
          )}
          {!ranked && !rankedError && <p>{t.loading}</p>}
          <ol className="ranked">
            {ranked?.map((c) => (
              <li key={c.county_fips}>
                <button type="button" onClick={() => onSelect(c.county_fips)}>
                  <span className="name">{c.name}</span>
                  <span className="figures">
                    {t.people(num(c.haitian_ancestry ?? 0))} · {count(c)}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <details className="about">
        <summary>{t.aboutTitle}</summary>
        {t.about(min, info?.acs_period ?? '2020-2024', rosterDate).map(([lead, text]) => (
          <p key={text}>
            {lead && <strong>{lead}</strong>} {text}
          </p>
        ))}
      </details>
    </aside>
  )
}

export default Sidebar
