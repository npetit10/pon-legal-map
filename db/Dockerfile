# postgis/postgis is published for x86 only; this runs on ARM too (Raspberry Pi).
FROM postgres:17
RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql-17-postgis-3 \
    && rm -rf /var/lib/apt/lists/*
