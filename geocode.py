"""Geocode office addresses with the Census Geocoder.

Results are cached in data/processed/geocodes.csv, keyed by address, so
reloading the database never calls the service again for an address it has
already matched. Addresses that fail are retried on the next run.

Each address goes through progressively looser attempts. match_type records
which one worked, so approximate locations can be filtered out later.
"""

import csv
import io
import re
import zipfile
from pathlib import Path

import httpx

PROCESSED = Path("data/processed")
OFFICES = PROCESSED / "offices.csv"
CACHE = PROCESSED / "geocodes.csv"
BATCH_URL = "https://geocoding.geo.census.gov/geocoder/geographies/addressbatch"
POINT_URL = "https://geocoding.geo.census.gov/geocoder/geographies/coordinates"
GAZETTEER_URLS = [
    f"https://www2.census.gov/geo/docs/maps-data/data/gazetteer/{year}_Gazetteer/{year}_Gaz_zcta_national.zip"
    for year in (2024, 2023)
]
BENCHMARK = {"benchmark": "Public_AR_Current", "vintage": "Current_Current"}
FIELDS = ["street", "city", "state", "zip", "lon", "lat", "county_fips", "match_type"]


def read_addresses():
    with OFFICES.open(encoding="utf-8", newline="") as f:
        return sorted({(r["street"], r["city"], r["state"], r["zip"]) for r in csv.DictReader(f)})


def read_cache():
    if not CACHE.exists():
        return {}
    with CACHE.open(encoding="utf-8", newline="") as f:
        return {(r["street"], r["city"], r["state"], r["zip"]): r for r in csv.DictReader(f)}


def simplify(street):
    """Reduce "St. Michael's Mission, 5 South Naches Avenue, Suite 2" to the
    part the geocoder can use: the first comma-separated piece with a number."""
    for part in street.split(","):
        if re.match(r"\s*\d", part):
            return part.strip()
    return street.split(",")[0].strip()


def batch_geocode(addresses):
    """Geocode (street, city, state, zip) tuples. Returns {index: (lon, lat, county_fips, kind)}."""
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    for i, address in enumerate(addresses):
        writer.writerow([i, *address])
    response = httpx.post(
        BATCH_URL,
        data=BENCHMARK,
        files={"addressFile": ("addresses.csv", buffer.getvalue())},
        timeout=300,
    )
    response.raise_for_status()

    found = {}
    for row in csv.reader(io.StringIO(response.text)):
        # id, input, Match/No_Match/Tie, type, matched address, "lon,lat", tiger id,
        # side, state fips, county fips, tract, block
        if len(row) >= 10 and row[2] == "Match":
            lon, lat = row[5].split(",")
            found[int(row[0])] = (lon, lat, row[8] + row[9], row[3])
    return found


def zip_centroids():
    """ZIP code -> (lon, lat), from the Census ZCTA gazetteer."""
    for url in GAZETTEER_URLS:
        response = httpx.get(url, timeout=120, follow_redirects=True)
        if response.status_code == 200:
            break
    else:
        return {}
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        text = archive.read(archive.namelist()[0]).decode("utf-8")
    reader = csv.DictReader(io.StringIO(text), delimiter="\t")
    reader.fieldnames = [name.strip() for name in reader.fieldnames]
    return {r["GEOID"]: (r["INTPTLONG"].strip(), r["INTPTLAT"].strip()) for r in reader}


def county_at(client, lon, lat):
    response = client.get(
        POINT_URL, params={**BENCHMARK, "x": lon, "y": lat, "format": "json"}, timeout=60
    )
    response.raise_for_status()
    counties = response.json()["result"]["geographies"].get("Counties", [])
    return counties[0]["GEOID"] if counties else None


LEGACY_CT_COUNTIES = {f"09{n:03d}" for n in range(1, 16, 2)}


def connecticut_regions(cache):
    """Connecticut replaced its 8 counties with 9 planning regions, and the ACS
    data uses the regions. The batch geocoder still returns the old counties,
    but the single-point endpoint returns regions, so look those up again."""
    stale = [row for row in cache.values() if row["county_fips"] in LEGACY_CT_COUNTIES]
    with httpx.Client() as client:
        for row in stale:
            row["county_fips"] = county_at(client, row["lon"], row["lat"]) or row["county_fips"]
    if stale:
        print(f"connecticut: re-assigned {len(stale)} offices to planning regions")


def geocode_passes(todo, results):
    """Progressively looser address attempts. Each retries what the last one missed."""
    passes = [
        ("as written", lambda a: a),
        ("street only", lambda a: (simplify(a[0]), a[1], a[2], a[3])),
        ("street only, no zip", lambda a: (simplify(a[0]), a[1], a[2], "")),
    ]
    tried = {}
    for label, change in passes:
        pending = [a for a in todo if a not in results and change(a) != tried.get(a)]
        if not pending:
            continue
        found = batch_geocode([change(a) for a in pending])
        for i, (lon, lat, fips, kind) in found.items():
            results[pending[i]] = (lon, lat, fips, f"{kind}, {label}")
        for a in pending:
            tried[a] = change(a)
        print(f"{label}: matched {len(found)} of {len(pending)}")


def zip_fallback(todo, results):
    missing = [a for a in todo if a not in results]
    if not missing:
        return
    centroids = zip_centroids()
    matched = 0
    with httpx.Client() as client:
        for address in missing:
            point = centroids.get(address[3])
            if point is None:
                continue
            fips = county_at(client, *point)
            if fips:
                results[address] = (*point, fips, "ZipCentroid")
                matched += 1
    print(f"zip centroid: matched {matched} of {len(missing)}")


def city_fallback(addresses, cache, results):
    """P.O. boxes have no street location, so borrow one from another office in
    the same city that did geocode."""
    known = {}
    for address, row in cache.items():
        known.setdefault((address[1], address[2]), row)
    for address, (lon, lat, fips, kind) in results.items():
        known.setdefault((address[1], address[2]), dict(lon=lon, lat=lat, county_fips=fips))
    matched = 0
    for address in addresses:
        if address in cache or address in results:
            continue
        neighbor = known.get((address[1], address[2]))
        if neighbor:
            results[address] = (neighbor["lon"], neighbor["lat"], neighbor["county_fips"], "CityMatch")
            matched += 1
    print(f"same-city neighbor: matched {matched}")


def main():
    addresses = read_addresses()
    cache = read_cache()
    todo = [a for a in addresses if a not in cache]
    print(f"addresses: {len(addresses)}, cached: {len(addresses) - len(todo)}, to geocode: {len(todo)}")

    results = {}
    if todo:
        geocode_passes(todo, results)
        zip_fallback(todo, results)
    city_fallback(addresses, cache, results)

    for address, (lon, lat, fips, kind) in results.items():
        cache[address] = dict(zip(FIELDS, [*address, lon, lat, fips, kind]))
    connecticut_regions(cache)

    with CACHE.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(cache[a] for a in sorted(cache))

    missing = [a for a in addresses if a not in cache]
    print(f"geocoded: {len(addresses) - len(missing)} of {len(addresses)}; still missing: {len(missing)}")
    for a in missing[:10]:
        print("  no match:", a)


if __name__ == "__main__":
    main()
