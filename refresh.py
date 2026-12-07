"""Refresh the data in one command: download the latest roster, rebuild, load.

    python refresh.py                          # load into DATABASE_URL from .env
    python refresh.py --host user@server       # load into the server, over SSH
    python refresh.py --pdf path/to/roster.pdf # use a PDF you already have

Steps: download the roster PDF from EOIR, extract.py, parse, geocode.py (only
new addresses go to the Census geocoder), acs.py and boundaries.py (only if
their files are missing, or with --census), then load_db.py.

It stops before loading if the roster parses with problems or has far fewer
organizations than the last run, so a bad PDF never reaches the live site.
"""

import argparse
import csv
import os
import re
import socket
import subprocess
import sys
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

import httpx
import pdfplumber

RAW = Path("data/raw")
PROCESSED = Path("data/processed")
ROSTER_PAGE = "https://www.justice.gov/eoir/recognition-accreditation-roster-reports"
# The link text of the roster that lists offices with their addresses.
ROSTER_LINK = re.compile(r"listed by state", re.IGNORECASE)
ROSTER_DATE = re.compile(r"Report Last Updated on:\s*(\d{2})/(\d{2})/(\d{2})")
# justice.gov refuses requests without a browser-like User-Agent.
HEADERS = {"User-Agent": "Mozilla/5.0 (roster refresh script)"}
TUNNEL_PORT = 15432
# Stop if the organization count falls below this share of the previous run.
MIN_SHARE = 0.8


class Links(HTMLParser):
    """Collects (href, text) for every link on a page."""

    def __init__(self):
        super().__init__()
        self.links, self._href, self._text = [], None, []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self._href, self._text = dict(attrs).get("href"), []

    def handle_data(self, data):
        if self._href is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self._href is not None:
            self.links.append((self._href, " ".join("".join(self._text).split())))
            self._href = None


def download_roster():
    """Download the current roster to data/raw/roster_YYYY-MM-DD.pdf and return its path."""
    with httpx.Client(headers=HEADERS, follow_redirects=True, timeout=120) as client:
        page = client.get(ROSTER_PAGE)
        page.raise_for_status()
        parser = Links()
        parser.feed(page.text)
        hrefs = [href for href, text in parser.links if ROSTER_LINK.search(text)]
        if not hrefs:
            sys.exit(f"No 'Listed by State' link on {ROSTER_PAGE}; the page has changed.")
        url = urljoin(ROSTER_PAGE, hrefs[0])
        print(f"Downloading {url}")
        pdf = client.get(url)
        pdf.raise_for_status()

    RAW.mkdir(parents=True, exist_ok=True)
    tmp = RAW / "roster_download.pdf"
    tmp.write_bytes(pdf.content)
    with pdfplumber.open(tmp) as doc:
        match = ROSTER_DATE.search(doc.pages[0].extract_text() or "")
    if not match:
        sys.exit(f"{tmp} has no 'Report Last Updated' date; is it the right file?")
    month, day, year = match.groups()
    dst = RAW / f"roster_20{year}-{month}-{day}.pdf"
    tmp.replace(dst)
    print(f"Roster last updated 20{year}-{month}-{day}: {dst}")
    return dst


def run(*args):
    print(f"\n$ python {' '.join(args)}")
    subprocess.run([sys.executable, *args], check=True)


def count_rows(path):
    if not path.exists():
        return 0
    with path.open(encoding="utf-8", newline="") as f:
        return sum(1 for _ in csv.DictReader(f))


def parse_roster(force):
    from parse import SRC, parse, summarize, write_csvs

    before = count_rows(PROCESSED / "organizations.csv")
    print("\n$ parse")
    with SRC.open(encoding="utf-8") as f:
        orgs, offices, problems = parse(f)
    summarize(orgs, offices, problems)
    if not force:
        if problems:
            sys.exit("Stopped: the roster parsed with problems (above). Fix the parser, or rerun with --force.")
        if before and len(orgs) < before * MIN_SHARE:
            sys.exit(
                f"Stopped: {len(orgs)} organizations, down from {before}. If that's real, rerun with --force."
            )
    write_csvs(orgs, offices)


def remote_database_url(host):
    """Read the server's database credentials from its .env, for use through the tunnel."""
    out = subprocess.run(
        ["ssh", host, 'cd legalgap && . ./.env && printf "%s\\n%s\\n%s\\n" "$POSTGRES_USER" "$POSTGRES_PASSWORD" "$POSTGRES_DB"'],
        check=True, capture_output=True, text=True,
    ).stdout.splitlines()  # fmt: skip
    user, password, db = out
    return f"postgresql://{user}:{password}@127.0.0.1:{TUNNEL_PORT}/{db}"


def wait_for_port(port, proc, seconds=20):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            sys.exit("The SSH tunnel closed. Is the port already in use?")
        try:
            socket.create_connection(("127.0.0.1", port), timeout=1).close()
            return
        except OSError:
            time.sleep(0.5)
    sys.exit("The SSH tunnel didn't open in time.")


def load_remote(host):
    env = {**os.environ, "DATABASE_URL": remote_database_url(host)}
    tunnel = subprocess.Popen(
        ["ssh", "-N", "-o", "ExitOnForwardFailure=yes", "-L", f"{TUNNEL_PORT}:127.0.0.1:5432", host]
    )
    try:
        wait_for_port(TUNNEL_PORT, tunnel)
        print(f"\n$ python load_db.py  (into {host})")
        subprocess.run([sys.executable, "load_db.py"], check=True, env=env)
    finally:
        tunnel.terminate()
        tunnel.wait()
    # Drop nginx's cached API answers so the site shows the new data right away.
    subprocess.run(
        ["ssh", host, "cd legalgap && docker compose exec -T web sh -c 'rm -rf /var/cache/nginx/api/*'"],
        check=False,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--pdf", type=Path, help="use this roster PDF instead of downloading one")
    parser.add_argument("--host", help="load into this server (user@host) through an SSH tunnel")
    parser.add_argument("--census", action="store_true", help="download the Census files again")
    parser.add_argument("--force", action="store_true", help="load even if the parse looks wrong")
    args = parser.parse_args()

    pdf = args.pdf or download_roster()
    run("extract.py", str(pdf))
    parse_roster(args.force)
    run("geocode.py")
    if args.census or not (PROCESSED / "county_population.csv").exists():
        run("acs.py")
    if args.census or not (PROCESSED / "county_boundaries.csv").exists():
        run("boundaries.py")

    if args.host:
        load_remote(args.host)
    else:
        run("load_db.py")
    print("\nDone.")


if __name__ == "__main__":
    main()
