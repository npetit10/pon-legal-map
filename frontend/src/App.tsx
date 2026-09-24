import { useEffect, useState } from 'react'
import { useApi } from './api.ts'
import CountyMap from './CountyMap.tsx'
import Legend from './Legend.tsx'
import { MIN_POPULATION } from './scale.ts'
import Sidebar from './Sidebar.tsx'
import type { County, CountyCollection } from './types.ts'

function App() {
  const counties = useApi<CountyCollection>('/counties.geojson')
  const ranked = useApi<County[]>(`/counties?sort=desert&min_ancestry=${MIN_POPULATION}&limit=30`)
  // The selected county lives in the address (?county=12099) so it can be shared.
  const [selectedFips, setSelectedFips] = useState<string | null>(() => {
    const fips = new URLSearchParams(window.location.search).get('county')
    return fips && /^\d{5}$/.test(fips) ? fips : null
  })
  const [showOffices, setShowOffices] = useState(true)

  useEffect(() => {
    const url = new URL(window.location.href)
    if (selectedFips) url.searchParams.set('county', selectedFips)
    else url.searchParams.delete('county')
    window.history.replaceState(null, '', url)
  }, [selectedFips])

  return (
    <div className="app">
      <Sidebar
        ranked={ranked.data}
        rankedError={ranked.error}
        selectedFips={selectedFips}
        onSelect={setSelectedFips}
        showOffices={showOffices}
        onShowOffices={setShowOffices}
      />
      <main className="map-pane">
        {counties.data ? (
          <CountyMap
            counties={counties.data}
            selectedFips={selectedFips}
            showOffices={showOffices}
            onSelect={setSelectedFips}
          />
        ) : (
          <p className="status">{counties.error ?? 'Loading map...'}</p>
        )}
        <Legend />
      </main>
    </div>
  )
}

export default App
