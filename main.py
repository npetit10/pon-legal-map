"""API: where Haitian communities have the least access to recognized legal help.

Organizations only: no individuals, and no immigration status of any person.
"""

import os
from collections.abc import Iterator
from datetime import date, datetime
from typing import Annotated, Literal

import psycopg
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Path, Query, Response
from fastapi.middleware.gzip import GZipMiddleware
from psycopg.rows import dict_row
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="Pon: Haitian Legal Services Access Map")
# The map response is several MB of coordinates, which compress very well.
app.add_middleware(GZipMiddleware, minimum_size=1000)


def get_db() -> Iterator[psycopg.Connection]:
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as conn:
        yield conn


Db = Annotated[psycopg.Connection, Depends(get_db)]


class County(BaseModel):
    county_fips: str
    name: str
    haitian_ancestry: int | None
    haitian_born: int | None
    organizations: int
    offices: int
    organizations_per_10k: float | None
    # Organizations with an office within 50 miles of the county, including inside it.
    nearby_organizations: int
    nearby_per_10k: float | None


class Provider(BaseModel):
    organization: str
    office_type: str | None
    street: str | None
    city: str | None
    state: str
    zip: str
    phone: str | None
    expiration_date: date | None
    pending_renewal: bool
    # True when the office had no street-level match and was placed by zip or city.
    approximate_location: bool


class NearbyProvider(Provider):
    county_name: str | None
    # From the office to the nearest edge of the county.
    distance_miles: float


class CountyDetail(County):
    providers: list[Provider]
    # The closest offices outside the county, within 50 miles of it.
    nearby_providers: list[NearbyProvider]


class DatasetInfo(BaseModel):
    roster_updated: date | None
    acs_period: str
    loaded_at: datetime


# Whitelisted, because a column name can't be a query parameter.
ORDER = {
    # Least help per person first; among counties with none, the largest community first.
    "desert": "organizations_per_10k ASC NULLS LAST, haitian_ancestry DESC",
    # The same, counting organizations within 50 miles.
    "nearby": "nearby_per_10k ASC NULLS LAST, haitian_ancestry DESC",
    "population": "haitian_ancestry DESC NULLS LAST",
}


@app.get("/health")
def health(db: Db):
    db.execute("SELECT 1")
    return {"status": "ok"}


@app.get("/about", response_model=DatasetInfo)
def about(db: Db):
    """How current the loaded data is."""
    info = db.execute("SELECT * FROM dataset_info ORDER BY loaded_at DESC LIMIT 1").fetchone()
    if info is None:
        raise HTTPException(status_code=404, detail="No data has been loaded")
    return info


@app.get("/counties", response_model=list[County])
def list_counties(
    db: Db,
    sort: Literal["desert", "nearby", "population"] = "desert",
    min_ancestry: Annotated[int, Query(ge=0)] = 1,
    limit: Annotated[int, Query(ge=1, le=5000)] = 100,
):
    """Counties with at least min_ancestry people of Haitian ancestry, most underserved first."""
    return db.execute(
        f"""
        SELECT * FROM county_access
        WHERE haitian_ancestry >= %s
        ORDER BY {ORDER[sort]}
        LIMIT %s
        """,
        (min_ancestry, limit),
    ).fetchall()


@app.get("/counties.geojson")
def counties_geojson(db: Db):
    """Every county's boundary plus its access numbers, as GeoJSON for the map."""
    row = db.execute(
        """
        SELECT jsonb_build_object(
            'type', 'FeatureCollection',
            'features', coalesce(jsonb_agg(jsonb_build_object(
                'type', 'Feature',
                'id', a.county_fips,
                -- 4 decimal places is about 10 m, plenty for a national map.
                'geometry', ST_AsGeoJSON(b.geom, 4)::jsonb,
                'properties', to_jsonb(a)
            )), '[]'::jsonb)
        )::text AS collection
        FROM county_access a
        JOIN county_boundaries b USING (county_fips)
        """
    ).fetchone()
    # Postgres already built the JSON text, so send it as-is instead of parsing
    # it into Python objects and re-encoding it.
    return Response(content=row["collection"], media_type="application/geo+json")


@app.get("/offices.geojson")
def offices_geojson(db: Db):
    """Every office of a currently recognized organization, as GeoJSON points."""
    row = db.execute(
        """
        SELECT jsonb_build_object(
            'type', 'FeatureCollection',
            'features', coalesce(jsonb_agg(jsonb_build_object(
                'type', 'Feature',
                'geometry', ST_AsGeoJSON(geom, 5)::jsonb,
                'properties', jsonb_build_object(
                    'organization', organization,
                    'office_type', office_type,
                    'street', street,
                    'city', city,
                    'state', state,
                    'zip', zip,
                    'phone', phone,
                    'county_fips', county_fips,
                    'pending_renewal', pending_renewal,
                    'approximate_location',
                        coalesce(geocode_match IN ('ZipCentroid', 'CityMatch'), false)
                )
            )), '[]'::jsonb)
        )::text AS collection
        FROM current_offices
        WHERE geom IS NOT NULL
        """
    ).fetchone()
    return Response(content=row["collection"], media_type="application/geo+json")


@app.get("/counties/{fips}", response_model=CountyDetail)
def get_county(db: Db, fips: Annotated[str, Path(pattern=r"^\d{5}$")]):
    county = db.execute("SELECT * FROM county_access WHERE county_fips = %s", (fips,)).fetchone()
    if county is None:
        raise HTTPException(status_code=404, detail=f"No county with FIPS code {fips}")
    providers = db.execute(
        """
        SELECT organization, office_type, street, city, state, zip, phone,
               expiration_date, pending_renewal,
               coalesce(geocode_match IN ('ZipCentroid', 'CityMatch'), false) AS approximate_location
        FROM current_offices
        WHERE county_fips = %s
        ORDER BY organization, office_type
        """,
        (fips,),
    ).fetchall()
    nearby = db.execute(
        """
        SELECT o.organization, o.office_type, o.street, o.city, o.state, o.zip, o.phone,
               o.expiration_date, o.pending_renewal,
               coalesce(o.geocode_match IN ('ZipCentroid', 'CityMatch'), false) AS approximate_location,
               p.name AS county_name,
               round((r.distance_m / 1609.344)::numeric, 1) AS distance_miles
        FROM office_reach r
        JOIN current_offices o ON o.id = r.office_id
        LEFT JOIN county_population p ON p.county_fips = o.county_fips
        WHERE r.county_fips = %s AND o.county_fips IS DISTINCT FROM r.county_fips
        ORDER BY r.distance_m, o.organization
        LIMIT 10
        """,
        (fips,),
    ).fetchall()
    return {**county, "providers": providers, "nearby_providers": nearby}
