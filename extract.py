"""Turn the roster PDF into plain text: data/processed/roster.txt.

    python extract.py [roster.pdf]

With no argument, uses the newest PDF in data/raw/ (refresh.py names downloads
roster_YYYY-MM-DD.pdf, so the newest download sorts last).
"""

import sys
from pathlib import Path

import pdfplumber

RAW = Path("data/raw")
DST = Path("data/processed/roster.txt")


def newest_roster():
    downloads = sorted(RAW.glob("roster_*.pdf"))
    if downloads:
        return downloads[-1]
    return RAW / "recognized_org_and_accredited_rep_roster_by_state_and_city_002.pdf"


def main(src):
    DST.parent.mkdir(parents=True, exist_ok=True)
    with pdfplumber.open(src) as pdf, DST.open("w", encoding="utf-8") as out:
        for i, page in enumerate(pdf.pages, 1):
            text = page.extract_text(layout=True) or ""
            out.write(text + "\n")
            if i % 25 == 0:
                print(f"  ...{i} pages")
    print(f"Done: {src} -> {DST}")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else newest_roster())
