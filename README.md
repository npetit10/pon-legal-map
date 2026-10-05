# Haitian Legal Services Access Map

Shows where Haitian communities in the US have the least access to recognized
immigration legal help. It compares the DOJ roster of recognized organizations
with Census counts of people of Haitian ancestry, county by county.

The data covers organizations only. It contains no individuals and no
information about any person's immigration status.

## Running it

Requires Docker.

```sh
cp .env.example .env          # then choose a password
docker compose up -d --build  # db, api, web
```

The database starts empty, so load it once from the host (see below). Then
open http://127.0.0.1:8080.

## Data pipeline

The pipeline runs on the host, not in a container:

```sh
pip install -r requirements-etl.txt
python extract.py      # roster PDF in data/raw/ -> data/processed/roster.txt
python parse.py        # labels lines (classify.py) -> organizations.csv, offices.csv
python geocode.py      # Census Geocoder, cached in geocodes.csv
python acs.py          # Haitian ancestry / Haiti-born counts per county (ACS 5-year)
python boundaries.py   # county shapes (Census 20m cartographic boundaries)
python load_db.py      # schema (sql/schema.sql) + all of the above into Postgres
```

`load_db.py` uses `DATABASE_URL` from `.env`, which points at the database port
that compose publishes on 127.0.0.1:5432.

## Tests

```sh
python -m pytest
```

The tests cover the roster parser ([classify.py](classify.py),
[parse.py](parse.py)) using lines copied from the PDF. If
`data/processed/roster.txt` exists, they also check that the full roster parses
with no problems.

## API

FastAPI ([main.py](main.py)). In compose, the web container serves it under `/api/`.

| Endpoint | Returns |
|---|---|
| `GET /counties?sort=desert\|population&min_ancestry=&limit=` | Counties ranked by organizations per 10k people of Haitian ancestry |
| `GET /counties/{fips}` | One county plus its offices |
| `GET /counties.geojson` | Every county's boundary with its access numbers |
| `GET /offices.geojson` | Every office of a currently recognized organization |
| `GET /health` | Database check |

An office flagged `approximate_location` had no street-level geocode match, so
it was placed by its zip code or city.

## Frontend development

```sh
uvicorn main:app --reload     # API on :8000
cd frontend && npm install && npm run dev
```

The Vite dev server forwards `/api` to the API.
