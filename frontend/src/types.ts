import type { FeatureCollection, Geometry } from 'geojson'

// These mirror the models in main.py.

export type County = {
  county_fips: string
  name: string
  haitian_ancestry: number | null
  haitian_born: number | null
  organizations: number
  offices: number
  organizations_per_10k: number | null
  nearby_organizations: number
  nearby_per_10k: number | null
}

export type Provider = {
  organization: string
  office_type: string | null
  street: string | null
  city: string | null
  state: string
  zip: string
  phone: string | null
  expiration_date: string | null
  pending_renewal: boolean
  approximate_location: boolean
}

export type NearbyProvider = Provider & { county_name: string | null; distance_miles: number }

export type CountyWithProviders = County & { providers: Provider[]; nearby_providers: NearbyProvider[] }

export type DatasetInfo = {
  roster_updated: string | null
  acs_period: string
  loaded_at: string
}

/** Which organizations count: those in the county, or those within 50 miles of it. */
export type Measure = 'county' | 'nearby'

// Properties of a feature in /counties.geojson are a County.
export type CountyCollection = FeatureCollection<Geometry, County>

// Properties of a feature in /offices.geojson.
export type OfficeProperties = {
  organization: string
  office_type: string | null
  street: string | null
  city: string | null
  state: string
  zip: string
  phone: string | null
  county_fips: string | null
  pending_renewal: boolean
  approximate_location: boolean
}
