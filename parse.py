"""Assemble organizations and offices from the labeled roster (part 1 of the PDF).

Walks the lines classify.py labeled while carrying the current state, city and
organization, and writes organizations.csv and offices.csv to data/processed/.
Part 2 (the per-organization representative listing) is not read here.
"""

import csv
import re
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path

from classify import label_lines

SRC = Path("data/processed/roster.txt")
OUT = Path("data/processed")

# "Name    10/10/08  06/08/26* Active": recognized, expiration, "*" = pending renewal.
ORG_LINE = re.compile(
    r"^(?P<name>.*?)\s+(?P<recognized>\d{2}/\d{2}/\d{2})\s+"
    r"(?P<expires>\d{2}/\d{2}/\d{2})(?P<pending>\*)?\s*(?P<status>.*)$"
)
STATE_ZIP = re.compile(r",\s*(?P<state>[A-Z]{2})\s+(?P<zip>\d{4,9})\b")


def to_date(text):
    return datetime.strptime(text, "%m/%d/%y").date().isoformat()


def clean(text):
    return " ".join(text.split())


def normalize_zip(digits):
    # The source dropped some leading zeros ("8611") and some ZIP+4 hyphens
    # ("482102416"). Keep the 5-digit zip.
    return digits.zfill(5) if len(digits) <= 5 else digits.zfill(9)[:5]


def split_city_line(text, section_city):
    """Split "1819 Gull Road Kalamazoo, MI 49048" into street, city, state, zip.

    Some records put the street and city on one line, then repeat "City, ST ZIP"
    on the next. The section heading tells us where the city starts.
    """
    m = STATE_ZIP.search(text)
    head = text[: m.start()].strip()
    city_len = len(section_city or "")
    if (
        city_len
        and head.lower().endswith(section_city.lower())
        and (len(head) == city_len or not head[-city_len - 1].isalnum())
    ):
        city, street = head[len(head) - city_len :], head[: len(head) - city_len]
    else:
        street, _, city = head.rpartition(",")
    return street.strip(" ,"), city.strip(), m["state"], normalize_zip(m["zip"])


def register(org, orgs, latest, problems):
    """Add an organization line to orgs and remember its key on the line itself.

    Organizations are keyed by (name, recognized date), because different
    organizations share a name ("Catholic Social Services"). A repeat of the
    same key is the same organization listed under another city. A line with no
    dates is another office of the most recent organization with that name.
    """
    name = clean(" ".join(org["parts"]))
    if org["dated"]:
        key = (name, org["recognized"])
        known = orgs.get(key)
        if known is None:
            orgs[key] = {
                "name": name,
                "recognized_date": org["recognized"],
                "expiration_date": org["expires"],
                "status": org["status"],
                "pending_renewal": org["pending"],
            }
        elif known["expiration_date"] != org["expires"]:
            problems.append(f"conflicting expiration dates for {name}")
    else:
        # A continuation record's wrapped lines may belong to the office label,
        # not the name, so use the longest prefix that is a known organization.
        parts = org["parts"]
        for n in range(len(parts), 0, -1):
            if clean(" ".join(parts[:n])) in latest:
                name = clean(" ".join(parts[:n]))
                org["label_prefix"] = parts[n:]
                break
        key = latest.get(name) or (name, None)
        if key not in orgs:
            problems.append(f"office under an organization with no dates: {name}")
            orgs[key] = {
                "name": name,
                "recognized_date": None,
                "expiration_date": None,
                "status": None,
                "pending_renewal": False,
            }
    latest[name] = key
    org["key"] = key


def open_office(org, label, state, city, orgs, latest, offices, problems):
    if "key" not in org:
        register(org, orgs, latest, problems)
    label = clean(" ".join([*org.pop("label_prefix", []), label or ""])) or None
    office = {
        "org": org["key"],
        "office_type": label,
        "street": [],
        "city": None,
        "state": None,
        "zip": None,
        "phone": None,
        "mailing_address": None,
        "section_state": state,
        "section_city": city,
    }
    offices.append(office)
    return office


def parse(lines):
    orgs = {}
    latest = {}
    offices = []
    problems = []
    state = city = org = office = None

    for label, line in label_lines(lines):
        text = clean(line)
        if label == "HEADER" and "Accredited Representative" in text:
            break  # part 2 (representatives) starts here

        if label in ("ORG_WITH_DATES", "ORG_NAME") and org and "key" not in org:
            problems.append(f"organization line with no office: {clean(' '.join(org['parts']))}")

        if label == "STATE":
            state = text
        elif label == "CITY":
            city = text
        elif label == "ORG_WITH_DATES":
            m = ORG_LINE.match(text)
            if m is None:
                problems.append(f"unparsed organization line: {text}")
                org = {"parts": [text], "dated": False}
                continue
            try:
                recognized, expires = to_date(m["recognized"]), to_date(m["expires"])
            except ValueError:
                problems.append(f"bad date in: {text}")
                recognized = expires = None
            org = {
                "parts": [m["name"]],
                "dated": True,
                "recognized": recognized,
                "expires": expires,
                "status": m["status"].strip() or None,
                "pending": m["pending"] is not None,
            }
        elif label == "ORG_NAME":
            org = {"parts": [text], "dated": False}
        elif label == "ORG_NAME_CONT" and org is not None:
            # The name wrapped; other columns may share this line, so take the first.
            org["parts"].append(re.split(r"\s{2,}", line.strip())[0])
        elif label == "OFFICE_TYPE":
            if org is None:
                problems.append(f"office label before any organization: {text}")
                continue
            office = open_office(
                org, text, state, city, orgs, latest, offices, problems
            )
        elif label in ("ADDRESS", "MAILING", "CITY_STATE_ZIP", "PHONE"):
            if org is not None and "key" not in org:
                # No office label was recognized after this organization line, so
                # the last wrapped line was the label ("World Relief Wisconsin -
                # Fox Valley").
                office_label = org["parts"].pop() if len(org["parts"]) > 1 else None
                if office_label is None:
                    problems.append(f"address with no office label: {text}")
                office = open_office(
                    org, office_label, state, city, orgs, latest, offices, problems
                )
            if office is None:
                continue
            if label == "ADDRESS":
                office["street"].append(text)
            elif label == "MAILING":
                office["mailing_address"] = text.split(":", 1)[-1].strip()
            elif label == "CITY_STATE_ZIP":
                street, city_name, st, zip_code = split_city_line(text, city)
                if street:
                    office["street"].append(street)
                office["city"], office["state"], office["zip"] = city_name, st, zip_code
            else:
                office["phone"] = text

    for office in offices:
        office["street"] = ", ".join(office["street"]) or None
    return orgs, offices, problems


def write_csvs(orgs, offices):
    org_ids = {}
    with (OUT / "organizations.csv").open("w", encoding="utf-8", newline="") as f:
        fields = ["id", "name", "recognized_date", "expiration_date", "status"]
        writer = csv.DictWriter(f, fieldnames=fields + ["pending_renewal"])
        writer.writeheader()
        for i, (key, org) in enumerate(orgs.items(), 1):
            org_ids[key] = i
            writer.writerow({"id": i, **org})

    fields = [
        "id", "org_id", "office_type", "street", "city", "state", "zip", "phone",
        "mailing_address", "section_state", "section_city",
    ]  # fmt: skip
    with (OUT / "offices.csv").open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader()
        for i, office in enumerate(offices, 1):
            row = {**office, "id": i, "org_id": org_ids[office["org"]]}
            writer.writerow({k: row[k] for k in fields})


def summarize(orgs, offices, problems):
    print(f"organizations: {len(orgs)}")
    print(f"offices:       {len(offices)}")
    print(f"problems:      {len(problems)}")
    for p in problems[:10]:
        print(f"  - {p}")

    for col in ("street", "city", "state", "zip", "phone"):
        missing = sum(1 for o in offices if not o[col])
        print(f"offices with no {col}: {missing}")

    today = date.today().isoformat()
    valid = [o for o in orgs.values() if (o["expiration_date"] or "") >= today]
    print(f"organizations not expired as of {today}: {len(valid)}")

    abbrevs = defaultdict(set)
    for o in offices:
        abbrevs[o["section_state"]].add(o["state"])
    odd = {k: v for k, v in abbrevs.items() if len(v) != 1}
    print(f"section headings with more than one state abbreviation: {odd or 'none'}")


if __name__ == "__main__":
    with SRC.open(encoding="utf-8") as f:
        orgs, offices, problems = parse(f)
    write_csvs(orgs, offices)
    summarize(orgs, offices, problems)
