from pathlib import Path

import pdfplumber

SRC = Path(
    "data/raw/recognized_org_and_accredited_rep_roster_by_state_and_city_002.pdf"
)
DST = Path("data/processed/roster.txt")

DST.parent.mkdir(parents=True, exist_ok=True)

with pdfplumber.open(SRC) as pdf, DST.open("w", encoding="utf-8") as out:
    for i, page in enumerate(pdf.pages, 1):
        text = page.extract_text(layout=True) or ""
        out.write(text + "\n")
        if i % 25 == 0:
            print(f"  ...{i} pages")

print(f"Done: {DST}")
