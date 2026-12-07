import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
// Vite bundles the worker with the shared code it imports and gives back its URL.
// Without this, MapLibre looks for maplibre-gl-worker.mjs next to itself, and
// that file doesn't exist once the app is bundled.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef } from 'react'
import { useI18n } from './i18n.ts'
import { officeType } from './messages.ts'
import { fillColor, MIN_POPULATION } from './scale.ts'
import type { County, CountyCollection, Measure, OfficeProperties } from './types.ts'

type I18n = ReturnType<typeof useI18n>

type Props = {
  counties: CountyCollection
  selectedFips: string | null
  measure: Measure
  showOffices: boolean
  onSelect: (fips: string | null) => void
}

maplibregl.setWorkerUrl(workerUrl)

const OFFICE_COLOR = '#1e3a8a'
const APPROXIMATE_COLOR = '#94a3b8'

/** A filter that matches one county (or none, for null). */
function only(fips: string | null) {
  return ['==', ['get', 'county_fips'], fips ?? ''] as maplibregl.FilterSpecification
}

/** A div with a bold first line and a plain second line, built without innerHTML. */
function textBlock(title: string, ...lines: string[]) {
  const node = document.createElement('div')
  const heading = document.createElement('strong')
  heading.textContent = title
  node.append(heading)
  for (const line of lines) {
    const row = document.createElement('div')
    row.textContent = line
    node.append(row)
  }
  return node
}

function countyTip(county: County, { t, num }: I18n) {
  const people = county.haitian_ancestry ?? 0
  const detail = people < MIN_POPULATION ? t.tipFewer(num(MIN_POPULATION)) : t.tipPeople(num(people))
  const help = t.tipOrgs(county.organizations, num(county.organizations))
  const nearby = t.tipNearby(num(county.nearby_organizations))
  return textBlock(county.name, detail, help, nearby)
}

function officeTip(office: OfficeProperties, { t }: I18n) {
  const place = [office.street, `${office.city}, ${office.state} ${office.zip}`].filter(Boolean).join(', ')
  const lines = [officeType(office.office_type, t), place, office.phone ?? ''].filter(Boolean)
  if (office.approximate_location) lines.push(t.approximate)
  return textBlock(office.organization, ...lines)
}

/** [[west, south], [east, north]] for a county, or null if it can't be framed sensibly. */
function boundsOf(fips: string, counties: CountyCollection): maplibregl.LngLatBoundsLike | null {
  const geometry = counties.features.find((f) => f.properties.county_fips === fips)?.geometry
  if (geometry?.type !== 'MultiPolygon') return null
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity
  for (const polygon of geometry.coordinates) {
    for (const ring of polygon) {
      for (const [lng, lat] of ring) {
        west = Math.min(west, lng)
        east = Math.max(east, lng)
        south = Math.min(south, lat)
        north = Math.max(north, lat)
      }
    }
  }
  // Counties crossing the antimeridian (the Aleutians) would frame half the globe.
  return east - west > 90 ? null : [[west, south], [east, north]]
}

function CountyMap({ counties, selectedFips, measure, showOffices, onSelect }: Props) {
  const i18n = useI18n()
  // React owns this div; MapLibre owns what's drawn inside it.
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  // Handlers created once below read the latest props through this ref.
  const latest = useRef({ selectedFips, measure, showOffices, onSelect, i18n })
  useEffect(() => {
    latest.current = { selectedFips, measure, showOffices, onSelect, i18n }
  })

  useEffect(() => {
    const map = new maplibregl.Map({
      container: container.current!,
      // Fit the continental US to whatever size the map is: [[west, south], [east, north]].
      bounds: [[-125, 24], [-66, 50]],
      fitBoundsOptions: { padding: 12 },
      minZoom: 2,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: {
        compact: true,
        customAttribution:
          'DOJ EOIR roster · U.S. Census Bureau (ACS, county boundaries)',
      },
      style: {
        version: 8,
        sources: {
          counties: { type: 'geojson', data: counties },
          // A URL, so MapLibre fetches it in the background without blocking.
          offices: { type: 'geojson', data: `${window.location.origin}/api/offices.geojson` },
        },
        // Drawn in order, first at the bottom.
        layers: [
          { id: 'background', type: 'background', paint: { 'background-color': '#f8fafc' } },
          { id: 'county-fill', type: 'fill', source: 'counties', paint: { 'fill-color': fillColor(latest.current.measure) } },
          {
            id: 'county-lines',
            type: 'line',
            source: 'counties',
            paint: { 'line-color': '#64748b', 'line-opacity': 0.35, 'line-width': 0.4 },
          },
          {
            id: 'county-hover',
            type: 'line',
            source: 'counties',
            filter: only(null),
            paint: { 'line-color': '#0f172a', 'line-width': 1.5 },
          },
          {
            id: 'county-selected',
            type: 'line',
            source: 'counties',
            filter: only(latest.current.selectedFips),
            paint: { 'line-color': '#0f172a', 'line-width': 3 },
          },
          {
            id: 'offices',
            type: 'circle',
            source: 'offices',
            layout: { visibility: latest.current.showOffices ? 'visible' : 'none' },
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 2.5, 8, 6],
              'circle-color': ['case', ['get', 'approximate_location'], APPROXIMATE_COLOR, OFFICE_COLOR],
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 1,
            },
          },
        ],
      },
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

    const hoverTip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14 })
    const officePopup = new maplibregl.Popup({ maxWidth: '280px', offset: 8 })

    map.on('mousemove', 'county-fill', (e) => {
      const county = e.features?.[0]?.properties as County | undefined
      if (!county) return
      map.getCanvas().style.cursor = 'pointer'
      map.setFilter('county-hover', only(county.county_fips))
      hoverTip.setLngLat(e.lngLat).setDOMContent(countyTip(county, latest.current.i18n)).addTo(map)
    })
    map.on('mouseleave', 'county-fill', () => {
      map.getCanvas().style.cursor = ''
      map.setFilter('county-hover', only(null))
      hoverTip.remove()
    })
    map.on('click', 'county-fill', (e) => {
      // An office dot sits on top of a county; clicking it shouldn't also select the county.
      if (map.queryRenderedFeatures(e.point, { layers: ['offices'] }).length > 0) return
      const county = e.features?.[0]?.properties as County | undefined
      if (county) latest.current.onSelect(county.county_fips)
    })
    map.on('click', 'offices', (e) => {
      const office = e.features?.[0]?.properties as OfficeProperties | undefined
      if (office) officePopup.setLngLat(e.lngLat).setDOMContent(officeTip(office, latest.current.i18n)).addTo(map)
    })
    map.on('mouseenter', 'offices', () => hoverTip.remove())

    // Runs when the component leaves the page, and between StrictMode's two runs.
    return () => {
      hoverTip.remove()
      officePopup.remove()
      map.remove()
      mapRef.current = null
    }
  }, [counties])

  // Outline the selected county and frame it.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const apply = () => {
      map.setFilter('county-selected', only(selectedFips))
      const bounds = selectedFips ? boundsOf(selectedFips, counties) : null
      if (bounds) map.fitBounds(bounds, { padding: 60, maxZoom: 7, duration: 700 })
    }
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [selectedFips, counties])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const apply = () => map.setPaintProperty('county-fill', 'fill-color', fillColor(measure))
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [measure, counties])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const apply = () => map.setLayoutProperty('offices', 'visibility', showOffices ? 'visible' : 'none')
    if (map.isStyleLoaded()) apply()
    else map.once('load', apply)
  }, [showOffices, counties])

  return <div ref={container} className="map" />
}

export default CountyMap
