# Pon: Haitian Legal Services Access Map

*Pon* is Haitian Creole for "bridge."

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
3. **Load the data** through an SSH tunnel:
   ```sh
   ssh -N -L 15432:127.0.0.1:5432 you@raspberrypi.local   # leave running
   DATABASE_URL=postgresql://legalgap:PASSWORD@127.0.0.1:15432/legalgap python load_db.py
   ```
   Reload it the same way whenever the roster changes. The site shows the new
   numbers within 10 minutes.
4. **Go public.** On the Pi:
   ```sh
   curl -fsSL https://tailscale.com/install.sh | sh
   sudo tailscale up                    # sign in via the link it prints
   sudo tailscale funnel --bg 8080      # first time: approve Funnel via the link; prints the URL
   ```
   Funnel stays on across reboots. `sudo tailscale funnel reset` takes the site
   offline again.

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
