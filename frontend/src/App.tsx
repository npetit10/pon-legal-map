import { lazy, Suspense, useEffect, useState } from 'react'
import { useApi } from './api.ts'
import { useI18n } from './i18n.ts'
import Legend from './Legend.tsx'
import { MIN_POPULATION } from './scale.ts'
import Sidebar from './Sidebar.tsx'
import type { County, CountyCollection, DatasetInfo, Measure } from './types.ts'

// The map library is most of the download, so it loads separately and the
// sidebar can show up first.
const CountyMap = lazy(() => import('./CountyMap.tsx'))

const SORT: Record<Measure, string> = { county: 'desert', nearby: 'nearby' }

function App() {
  const { t } = useI18n()
  const params = new URLSearchParams(window.location.search)
  // The selected county and measure live in the address (?county=12099&within=50)
  // so a view can be shared.
  const [selectedFips, setSelectedFips] = useState<string | null>(() => {
    const fips = params.get('county')
    return fips && /^\d{5}$/.test(fips) ? fips : null
  })
  const [measure, setMeasure] = useState<Measure>(() => (params.get('within') === '50' ? 'nearby' : 'county'))
  const [showOffices, setShowOffices] = useState(true)

  const counties = useApi<CountyCollection>('/counties.geojson')
  const ranked = useApi<County[]>(`/counties?sort=${SORT[measure]}&min_ancestry=${MIN_POPULATION}&limit=30`)
  const info = useApi<DatasetInfo>('/about')

  useEffect(() => {
    const url = new URL(window.location.href)
    if (selectedFips) url.searchParams.set('county', selectedFips)
    else url.searchParams.delete('county')
    if (measure === 'nearby') url.searchParams.set('within', '50')
    else url.searchParams.delete('within')
    window.history.replaceState(null, '', url)
  }, [selectedFips, measure])

  const loading = <p className="status">{t.loadingMap}</p>

  return (
    <div className="app">
      <Sidebar
        info={info.data}
        ranked={ranked.data}
        rankedError={ranked.error}
        selectedFips={selectedFips}
        onSelect={setSelectedFips}
        measure={measure}
        onMeasure={setMeasure}
        showOffices={showOffices}
        onShowOffices={setShowOffices}
      />
      <main className="map-pane">
        {counties.data ? (
          <Suspense fallback={loading}>
            <CountyMap
              counties={counties.data}
              selectedFips={selectedFips}
              measure={measure}
              showOffices={showOffices}
              onSelect={setSelectedFips}
            />
          </Suspense>
        ) : counties.error ? (
          <p className="status">{counties.error}</p>
        ) : (
          loading
        )}
        <Legend measure={measure} />
      </main>
    </div>
  )
}

export default App
