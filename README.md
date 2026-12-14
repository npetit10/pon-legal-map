# Pon: Haitian Legal Services Access Map

*Pon* is Haitian Creole for "bridge."

Shows where Haitian communities in the US have the least access to recognized
immigration legal help. It compares the DOJ roster of recognized organizations
with Census counts of people of Haitian ancestry, county by county.

The site is in English, Haitian Creole and French. It counts organizations in
each county and, as a second view, within 50 miles of it.

The data covers organizations only. It contains no individuals and no
information about any person's immigration status.

**Live site:** https://pon.taild341f3.ts.net

## Key features

- **County access ranking.** Ranks every county by recognized organizations per
  10,000 people of Haitian ancestry, so places with a large community and few
  or no organizations rise to the top.
- **Two ways to measure access.** Counts organizations inside each county and,
  as a second view, within 50 miles of it.
- **Interactive map.** A MapLibre GL choropleth with a ranked sidebar, county
  details and office locations.
- **Three languages.** English, Haitian Creole and French, chosen from the URL,
  the reader's last choice or the browser's language.
- **One-command data refresh.** `refresh.py` pulls the newest DOJ roster,
  geocodes only new addresses and refuses to load a roster that parses badly.
- **Self-hosted and monitored.** Runs on a Raspberry Pi with nightly backups and
  health checks every 5 minutes.

## Example usage

With the stack running locally, the API answers on `/api/`:

```sh
# The 10 counties with the least in-county access, among counties with at
# least 1,000 people of Haitian ancestry
curl "http://127.0.0.1:8080/api/counties?sort=desert&min_ancestry=1000&limit=10"

# One county by its FIPS code (Miami-Dade County, FL)
curl "http://127.0.0.1:8080/api/counties/12086"
```

## My role

Solo project. I designed and built the data pipeline, database, API, frontend
and deployment, and I run the live site.

## How it works

- **Data pipeline (Python).** Downloads the DOJ roster PDF, extracts its text
  with pdfplumber, and parses it with a line classifier into organizations and
  offices. Offices are geocoded with the Census Geocoder and joined to Census
  American Community Survey counts and county boundaries.
- **Database (PostgreSQL + PostGIS).** Works out which county each office is
  in and which counties lie within 50 miles of it. Views compute organizations
  per 10,000 people of Haitian ancestry.
- **API (FastAPI).** Serves rankings, county details and GeoJSON for the map.
- **Frontend (React, TypeScript, MapLibre GL).** A county map with a ranked
  list, office details and three languages.
- **Hosting (Docker Compose).** Runs on a Raspberry Pi behind nginx, made
  public with Tailscale Funnel, with nightly backups and health checks.

## Running it

Requires Docker.

```sh
cp .env.example .env          # then choose a password
docker compose up -d --build  # db, api, web
```

The database starts empty, so load it once from the host (see below). Then
open http://127.0.0.1:8080.

## Data pipeline

The pipeline runs on the host, not in a container. To refresh everything with
the latest roster from EOIR, run one command:

```sh
pip install -r requirements-etl.txt
python refresh.py                             # into DATABASE_URL from .env
python refresh.py --host you@server          # into the server, over SSH
```

It downloads the roster, rebuilds every file, geocodes only new addresses and
loads the database. It stops before loading if the roster parses with problems
or has far fewer organizations than last time. With `--host` it opens the SSH
tunnel itself and clears nginx's cache, so the site shows the new data at once.
Add `--pdf FILE` to use a roster you already have, or `--census` to download
the Census files again.

The steps it runs, which also work one at a time:

```sh
pip install -r requirements-etl.txt
python extract.py      # newest roster PDF in data/raw/ -> data/processed/roster.txt
python parse.py        # labels lines (classify.py) -> organizations.csv, offices.csv
python geocode.py      # Census Geocoder, cached in geocodes.csv
python acs.py          # Haitian ancestry / Haiti-born counts per county (ACS 5-year)
python boundaries.py   # county shapes (Census 20m cartographic boundaries)
python load_db.py      # schema (sql/schema.sql) + all of the above into Postgres,
                       # plus which counties each office is within 50 miles of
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
| `GET /counties?sort=desert\|nearby\|population&min_ancestry=&limit=` | Counties ranked by organizations per 10k people of Haitian ancestry, in the county (`desert`) or within 50 miles (`nearby`) |
| `GET /counties/{fips}` | One county, its offices, and the 10 closest offices outside it within 50 miles |
| `GET /counties.geojson` | Every county's boundary with its access numbers |
| `GET /offices.geojson` | Every office of a currently recognized organization |
| `GET /about` | Roster date, Census period and when the data was loaded |
| `GET /health` | Database check, never cached |

"Within 50 miles" counts an organization when one of its offices is within 50
miles, in a straight line, of any part of the county. Offices inside the county
always count.

An office flagged `approximate_location` had no street-level geocode match, so
it was placed by its zip code or city.

## Deploying

Production is the same compose stack on one Linux machine
([docker-compose.prod.yml](docker-compose.prod.yml) adds restart policies). It
runs on x86 and ARM, including a Raspberry Pi with 64-bit Ubuntu. The site
listens only on the machine's `127.0.0.1:8080`, and nginx caches API responses
for 10 minutes.

### Raspberry Pi (or any home machine)

[Tailscale Funnel](https://tailscale.com/kb/1223/funnel) makes it public at
`https://<machine>.<tailnet>.ts.net`, with HTTPS included. It needs no domain
and no router port forwarding, and it doesn't expose your home IP address.

1. **Prepare the Pi.** In a terminal on it:
   ```sh
   sudo apt install -y openssh-server
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER        # then log out and back in
   mkdir -p ~/legalgap && nano ~/legalgap/.env
   ```
   Use `.env.example` as the template for `.env`, with a long random
   `POSTGRES_PASSWORD` (`openssl rand -hex 24`).
2. **Deploy** from your computer. Run this again after every change you commit;
   the first build on a Pi takes several minutes.
   ```sh
   ./deploy.sh you@raspberrypi.local
   ```
3. **Load the data** from your computer:
   ```sh
   python refresh.py --host you@raspberrypi.local
   ```
   Run it again whenever EOIR publishes a new roster.
4. **Go public.** On the Pi:
   ```sh
   curl -fsSL https://tailscale.com/install.sh | sh
   sudo tailscale up                    # sign in via the link it prints
   sudo tailscale funnel --bg 8080      # first time: approve Funnel via the link; prints the URL
   ```
   Funnel stays on across reboots. `sudo tailscale funnel reset` takes the site
   offline again.

### Backups and monitoring

On the server, install the cron jobs once (run it again after changing them):

```sh
ssh you@raspberrypi.local legalgap/ops/install-cron.sh
```

- **Backups.** A database dump goes to `~/legalgap-backups` every night at
  3:30, and the newest 14 are kept. Copy them off the SD card now and then with
  `./ops/pull-backups.sh you@raspberrypi.local`, which saves them in `backups/`.
  To restore one, run this on the server:
  `gunzip -c FILE | docker compose exec -T db psql -U legalgap -d legalgap`.
  Everything in the database can also be rebuilt with `refresh.py`.
- **Alerts.** Every 5 minutes, `ops/healthcheck.sh` checks the site, the API
  and the database. To get an email when something breaks, create a free check
  at [healthchecks.io](https://healthchecks.io) with a 5-minute period, and put
  its ping URL in the server's `.env` as `HEALTHCHECK_URL=`. You then hear about
  a failing check and also about the pings stopping, which is what happens when
  the whole Pi is down. The log is `~/legalgap-backups/health.log`.

### VPS with your own domain

Point an A record at the server and follow the same steps. In step 1, also run
`ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable`, and add
`DOMAIN=your.domain` and `COMPOSE_PROFILES=https` to `.env`. Skip step 4. Caddy
then serves HTTPS on ports 80/443 with automatic certificates
([Caddyfile](Caddyfile)).

## Frontend development

```sh
uvicorn main:app --reload     # API on :8000
cd frontend && npm install && npm run dev
```

The Vite dev server forwards `/api` to the API.

Interface text lives in [frontend/src/messages.ts](frontend/src/messages.ts),
one block per language. TypeScript reports any string that is missing from a
language. The page picks its language from `?lang=en|ht|fr`, then the reader's
last choice, then the browser's language.

## License

[MIT](LICENSE). The roster is published by the U.S. Department of Justice and
the population and boundary data by the U.S. Census Bureau.
