"""Download county boundaries from the Census cartographic boundary files.

Writes data/processed/county_boundaries.csv: the county FIPS code and its shape
as GeoJSON text. The 20m file is generalized (coarse but small, 0.9 MB), which
suits a national map. The 5m file is sharper if we ever zoom to a metro area.
These files use the same county codes as the ACS data, including Connecticut's
planning regions.
"""

import csv
import io
import json
import zipfile
from pathlib import Path

import httpx
import shapefile  # pyshp

OUT = Path("data/processed/county_boundaries.csv")
URL = "https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_county_20m.zip"


def main():
    response = httpx.get(URL, timeout=120, follow_redirects=True)
    response.raise_for_status()
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        parts = {
            ext: io.BytesIO(archive.read(name))
            for name in archive.namelist()
            for ext in ("shp", "shx", "dbf")
            if name.endswith("." + ext)
        }
    reader = shapefile.Reader(**parts)

    count = 0
    with OUT.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["county_fips", "geojson"])
        for item in reader.iterShapeRecords():
            writer.writerow([item.record["GEOID"], json.dumps(item.shape.__geo_interface__)])
            count += 1
    print(f"county boundaries: {count}")


if __name__ == "__main__":
    main()
