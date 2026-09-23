-- Everything here is derived from the roster PDF and Census data, so the load
-- script drops and recreates it on every run.

CREATE EXTENSION IF NOT EXISTS postgis;

DROP VIEW IF EXISTS county_access;
DROP VIEW IF EXISTS current_offices;
DROP TABLE IF EXISTS offices;
DROP TABLE IF EXISTS organizations;
DROP TABLE IF EXISTS county_population;
DROP TABLE IF EXISTS county_boundaries;

CREATE TABLE organizations (
    id              integer PRIMARY KEY,
    name            text    NOT NULL,
    recognized_date date,
    expiration_date date,
    status          text,
    pending_renewal boolean NOT NULL DEFAULT false,
    -- Different organizations share a name, so the name alone isn't unique.
    UNIQUE (name, recognized_date)
);

-- The thing with a location is an office, not an organization.
CREATE TABLE offices (
    id              integer PRIMARY KEY,
    org_id          integer NOT NULL REFERENCES organizations (id),
    office_type     text,
    street          text,
    city            text,
    state           char(2) NOT NULL,
    zip             char(5) NOT NULL,
    phone           text,
    mailing_address text,
    -- Filled in from the geocoding cache. geocode_match says how precise it is:
    -- "Exact" and "Non_Exact" are street matches; "ZipCentroid" and "CityMatch"
    -- are approximate (the county is right for most, not all, addresses).
    geom            geometry(Point, 4326),
    county_fips     char(5),
    geocode_match   text
);

CREATE INDEX offices_org_id_idx ON offices (org_id);
CREATE INDEX offices_geom_idx ON offices USING GIST (geom);
CREATE INDEX offices_county_fips_idx ON offices (county_fips);

-- ACS 5-year estimates. Two measures because they answer different questions:
-- ancestry includes US-born descendants, "born" is the foreign-born from Haiti.
CREATE TABLE county_population (
    county_fips      char(5) PRIMARY KEY,
    name             text    NOT NULL,
    haitian_ancestry integer,
    haitian_born     integer
);

-- County shapes from the Census cartographic boundary files (NAD83, converted to
-- WGS84 on load so they line up with the office points).
CREATE TABLE county_boundaries (
    county_fips char(5) PRIMARY KEY,
    geom        geometry(MultiPolygon, 4326) NOT NULL
);

CREATE INDEX county_boundaries_geom_idx ON county_boundaries USING GIST (geom);

-- The one place that decides what counts as available help. A recognition is
-- "current" if it hasn't expired, or if a renewal is pending (recognition
-- continues while a timely renewal is under review).
CREATE VIEW current_offices AS
SELECT o.*,
       g.name AS organization,
       g.expiration_date,
       g.pending_renewal
FROM offices o
JOIN organizations g ON g.id = o.org_id
WHERE g.expiration_date >= current_date OR g.pending_renewal;

-- One row per county: how much recognized legal help exists relative to need.
CREATE VIEW county_access AS
WITH providers AS (
    SELECT county_fips,
           count(DISTINCT org_id) AS organizations,
           count(*)               AS offices
    FROM current_offices
    WHERE county_fips IS NOT NULL
    GROUP BY county_fips
)
SELECT p.county_fips,
       p.name,
       p.haitian_ancestry,
       p.haitian_born,
       coalesce(v.organizations, 0) AS organizations,
       coalesce(v.offices, 0)       AS offices,
       round(coalesce(v.organizations, 0) * 10000.0 / nullif(p.haitian_ancestry, 0), 2)
                                    AS organizations_per_10k
FROM county_population p
LEFT JOIN providers v USING (county_fips);
