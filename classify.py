import re

DATE = r"\d{2}/\d{2}/\d{2}"

# The status column wraps onto a second line, leaving fragments like "only)".
CONTINUATION = re.compile(r"\(Pending Renewal\)|\(DHS only\)|\(Pending|\(DHS|Renewal\)|only\)")
# Column headings, repeated at the top of every section.
HEADER = re.compile(r"^(Recognized|Organization)\s{2,}.*\b(Date|Status|Accredited Representative)\b")


def classify(line, in_reps=False, prev="BLANK"):
    if not line.strip():
        return "BLANK"
    indent = len(line) - len(line.lstrip())
    text = line.strip()

    if HEADER.match(text):
        return "HEADER"
    if not CONTINUATION.sub("", text).strip():
        return "STATUS_CONT"

    # Part 2 of the PDF lists representatives per organization, not addresses.
    if in_reps:
        if re.search(DATE, line):
            return "ORG_REP_ROW" if indent <= 20 else "REP_ROW"
        if indent > 20:
            return "REP_CONT"
        return "ORG_NAME_CONT"

    if indent > 20 and text.isupper():
        return "STATE"
    if indent > 20:
        return "CITY"
    if re.search(DATE, line):
        return "ORG_WITH_DATES"
    # An office label ends a record header: "Principal Office", "Foo Extension
    # Office". The wording varies (lowercase, the typo "Offie", a bare "...
    # Extension"), and some start with a street ("1308 E. Olive Ave Extension
    # Office"), so match loosely but only where a record can start, which is
    # never right after an address line. That position check also rejects
    # street lines such as "c/o ... Service Office".
    if (
        re.search(r"\b(office|offie|extension)$", text, re.IGNORECASE)
        and prev not in ("OFFICE_TYPE", "ADDRESS")
        and not text.lower().startswith("c/o")
    ):
        return "OFFICE_TYPE"
    if re.match(r"^\(\d{3}\)", text):
        return "PHONE"
    if re.match(r"mailing address", text, re.IGNORECASE):
        return "MAILING"
    # The source mangled some zips: a lost leading zero ("NJ 8611") or a ZIP+4
    # with the hyphen stripped ("MI 482102416").
    if re.search(r",\s*[A-Z]{2}\s+\d{4,9}\b", text):
        return "CITY_STATE_ZIP"
    if prev in ("OFFICE_TYPE", "ADDRESS") or re.match(r"\d+\S*\s+\w", text):
        return "ADDRESS"
    # A name on its own line, without dates, heads an extension-office record.
    if prev in ("PHONE", "CITY_STATE_ZIP", "CITY", "HEADER", "STATE"):
        return "ORG_NAME"
    if prev in ("ORG_WITH_DATES", "ORG_NAME", "ORG_NAME_CONT", "STATUS_CONT"):
        return "ORG_NAME_CONT"
    return "OTHER"


def label_lines(lines):
    in_reps = False
    seen_state = False
    prev = "BLANK"
    for line in lines:
        label = classify(line, in_reps, prev)
        if label == "STATE":
            seen_state = True
        elif label != "BLANK" and not seen_state:
            label = "PREAMBLE"
        if label == "HEADER" and "Accredited Representative" in line:
            in_reps = True
        if label != "BLANK":
            prev = label
        yield label, line


if __name__ == "__main__":
    with open("data/processed/roster.txt", encoding="utf-8") as f:
        for label, line in label_lines(f):
            print(f"{label:15} | {line.rstrip()[:70]}")
