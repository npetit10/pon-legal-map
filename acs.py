"""Download Haitian population counts by county from the Census ACS 5-year data.

Writes data/processed/county_population.csv. Two measures are kept because they
answer different questions:
  haitian_ancestry  B04006_E101  people reporting Haitian ancestry (includes US-born)
  haitian_born      B05006_E147  foreign-born people born in Haiti

The Census API now requires a key, so this reads the bulk "table-based summary
files" instead, which need none. Those files are hundreds of MB but sorted by
GEO_ID, with the county rows near the start, so we stream the beginning and stop.
"""

import csv
from pathlib import Path

import httpx

OUT = Path("data/processed/county_population.csv")
# The ACS 5-year release to use, named by its last year. The site shows the period.
YEAR = 2024
ACS_PERIOD = f"{YEAR - 4}-{YEAR}"
ROOT = f"https://www2.census.gov/programs-surveys/acs/summary_file/{YEAR}/table-based-SF"
COUNTY = "0500000US"  # GEO_ID prefix for a county; the FIPS code follows it
FIELDS = ["county_fips", "name", "haitian_ancestry", "haitian_born"]


def stream_counties(url, columns):
    """Yield (county_fips, {column: text}) from a pipe-delimited Census file."""
    with httpx.stream("GET", url, timeout=120) as response:
        response.raise_for_status()
        response.encoding = "utf-8"
        lines = response.iter_lines()
        header = next(lines).split("|")
        geo = header.index("GEO_ID")
        positions = {column: header.index(column) for column in columns}
        for line in lines:
            fields = line.split("|")
            geo_id = fields[geo]
            if geo_id[:3] > "050":  # sorted by GEO_ID: the county block is over
                return
            if geo_id.startswith(COUNTY):
                yield geo_id[len(COUNTY):], {c: fields[p] for c, p in positions.items()}


def to_count(text):
    # Missing values are blank or a large negative sentinel.
    try:
        value = int(float(text))
    except ValueError:
        return None
    return value if value >= 0 else None


def main():
    names = dict(stream_counties(f"{ROOT}/documentation/Geos{YEAR}5YR.txt", ["NAME"]))
    ancestry = dict(stream_counties(f"{ROOT}/data/5YRData/acsdt5y{YEAR}-b04006.dat", ["B04006_E101"]))
    born = dict(stream_counties(f"{ROOT}/data/5YRData/acsdt5y{YEAR}-b05006.dat", ["B05006_E147"]))

    with OUT.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        for fips in sorted(names):
            writer.writerow(
                {
                    "county_fips": fips,
                    "name": names[fips]["NAME"],
                    "haitian_ancestry": to_count(ancestry.get(fips, {}).get("B04006_E101", "")),
                    "haitian_born": to_count(born.get(fips, {}).get("B05006_E147", "")),
                }
            )

    total_ancestry = sum(to_count(v["B04006_E101"]) or 0 for v in ancestry.values())
    total_born = sum(to_count(v["B05006_E147"]) or 0 for v in born.values())
    print(f"counties: {len(names)} (with ancestry data: {len(ancestry)}, birthplace data: {len(born)})")
    print(f"Haitian ancestry, all counties: {total_ancestry:,}")
    print(f"Born in Haiti, all counties:    {total_born:,}")


if __name__ == "__main__":
    main()
