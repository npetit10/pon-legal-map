"""Create the schema and load everything in data/processed/ into Postgres.

Run order: extract.py, parse.py, geocode.py, acs.py, boundaries.py, then this.
"""

import csv
import os
import re
from pathlib import Path

import psycopg
from dotenv import load_dotenv

from acs import ACS_PERIOD
from parse import to_date

load_dotenv()

PROCESSED = Path("data/processed")
ROSTER = PROCESSED / "roster.txt"
ROSTER_DATE = re.compile(r"Report Last Updated on:\s*(\d{2}/\d{2}/\d{2})")
SCHEMA = Path("sql/schema.sql")

ORG_COLUMNS = [
    "id", "name", "recognized_date", "expiration_date", "status", "pending_renewal",
]  # fmt: skip
OFFICE_COLUMNS = [
    "id", "org_id", "office_type", "street", "city", "state", "zip", "phone",
    "mailing_address",
]  # fmt: skip
POPULATION_COLUMNS = ["county_fips", "name", "haitian_ancestry", "haitian_born"]
GEOCODE_COLUMNS = ["street", "city", "state", "zip", "lon", "lat", "county_fips", "match_type"]

# Geocodes are cached by address, so they are joined onto the freshly loaded offices.
APPLY_GEOCODES = """
UPDATE offices o
SET geom = ST_SetSRID(ST_MakePoint(g.lon, g.lat), 4326),
    county_fips = g.county_fips,
    geocode_match = g.match_type
FROM geocodes g
WHERE o.street = g.street AND o.city = g.city AND o.state = g.state AND o.zip = g.zip
"""


LOAD_BOUNDARIES = """
INSERT INTO county_boundaries (county_fips, geom)
SELECT county_fips,
       ST_Multi(ST_Transform(ST_SetSRID(ST_GeomFromGeoJSON(geojson), 4269), 4326))
FROM boundaries_raw
"""

# Every county with any part within 50 miles (80,467 m) of each office. The &&
# test is a cheap bounding-box filter in degrees that lets the spatial index
# skip far-away counties; 2.5 degrees is more than 50 miles everywhere in the US.
COMPUTE_REACH = """
INSERT INTO office_reach (office_id, county_fips, distance_m)
SELECT o.id, b.county_fips, ST_Distance(o.geom::geography, b.geom::geography)
FROM offices o
JOIN county_boundaries b
  ON b.geom && ST_Expand(o.geom, 2.5)
 AND ST_DWithin(o.geom::geography, b.geom::geography, 80467)
WHERE o.geom IS NOT NULL
"""


def roster_date(text):
    """The "Report Last Updated on" date from the roster's first page, as YYYY-MM-DD."""
    match = ROSTER_DATE.search(text)
    return to_date(match.group(1)) if match else None


def read_csv(filename):
    with (PROCESSED / filename).open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            # An empty CSV field means NULL.
            yield {key: value or None for key, value in row.items()}


def copy_rows(cur, table, columns, filename):
    with cur.copy(f"COPY {table} ({', '.join(columns)}) FROM STDIN") as copy:
        for row in read_csv(filename):
            copy.write_row([row[column] for column in columns])


def count(cur, query):
    cur.execute(query)
    return cur.fetchone()[0]


def main():
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn, conn.cursor() as cur:
        cur.execute(SCHEMA.read_text(encoding="utf-8"))
        copy_rows(cur, "organizations", ORG_COLUMNS, "organizations.csv")
        copy_rows(cur, "offices", OFFICE_COLUMNS, "offices.csv")
        copy_rows(cur, "county_population", POPULATION_COLUMNS, "county_population.csv")

        cur.execute(
            "CREATE TEMP TABLE geocodes (street text, city text, state char(2), "
            "zip char(5), lon double precision, lat double precision, "
            "county_fips char(5), match_type text) ON COMMIT DROP"
        )
        copy_rows(cur, "geocodes", GEOCODE_COLUMNS, "geocodes.csv")
        cur.execute(APPLY_GEOCODES)

        cur.execute(
            "CREATE TEMP TABLE boundaries_raw (county_fips char(5), geojson text) "
            "ON COMMIT DROP"
        )
        copy_rows(cur, "boundaries_raw", ["county_fips", "geojson"], "county_boundaries.csv")
        cur.execute(LOAD_BOUNDARIES)
        cur.execute(COMPUTE_REACH)

        updated = roster_date(ROSTER.read_text(encoding="utf-8")[:5000]) if ROSTER.exists() else None
        cur.execute(
            "INSERT INTO dataset_info (roster_updated, acs_period) VALUES (%s, %s)",
            (updated, ACS_PERIOD),
        )

        print("organizations:     ", count(cur, "SELECT count(*) FROM organizations"))
        print("offices:           ", count(cur, "SELECT count(*) FROM offices"))
        print("  with a county:   ", count(cur, "SELECT count(*) FROM offices WHERE county_fips IS NOT NULL"))
        print("counties:          ", count(cur, "SELECT count(*) FROM county_population"))
        print("  with a boundary: ", count(cur, "SELECT count(*) FROM county_boundaries"))
        print("office-county pairs within 50 mi:", count(cur, "SELECT count(*) FROM office_reach"))
        print("roster updated:    ", updated)
        print("postgis:           ", count(cur, "SELECT postgis_version()"))


if __name__ == "__main__":
    main()
