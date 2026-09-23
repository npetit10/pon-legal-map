import { useEffect, useState } from 'react'

// Mirrors the County model in main.py.
type County = {
  county_fips: string
  name: string
  haitian_ancestry: number | null
  haitian_born: number | null
  organizations: number
  offices: number
  organizations_per_10k: number | null
}

function App() {
  const [counties, setCounties] = useState<County[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/counties?limit=10')
      .then((response) => {
        if (!response.ok) throw new Error(`API returned ${response.status}`)
        return response.json() as Promise<County[]>
      })
      .then(setCounties)
      .catch((err: Error) => setError(err.message))
  }, [])

  let content
  if (error) {
    content = <p>Could not load counties: {error}</p>
  } else if (counties === null) {
    content = <p>Loading...</p>
  } else {
    content = (
      <ul>
        {counties.map((county) => (
          <li key={county.county_fips}>
            {county.name}: {county.organizations} organizations for{' '}
            {county.haitian_ancestry?.toLocaleString()} people of Haitian ancestry
          </li>
        ))}
      </ul>
    )
  }

  return (
    <>
      <h1>Haitian Legal Services Access Map</h1>
      <h2>Least-served counties</h2>
      {content}
    </>
  )
}

export default App
