"""
Convert MASTER_FILE.xlsx into the compact JSON the static site loads.

Run this whenever the master spreadsheet changes (e.g. after add_books.py):

    python scripts/build_data.py
    python scripts/build_data.py /path/to/MASTER_FILE.xlsx

Why: the browser can't read Excel cheaply. Shipping a trimmed JSON file
(~100 KB instead of a 5.8 MB workbook) is what keeps the page loading fast.
Summaries and review text are dropped because no chart uses them yet.
"""

import json
import sys
from datetime import date
from pathlib import Path

import pandas as pd

DEFAULT_SOURCE = Path.home() / "Desktop/mac-and-cheese/data/MASTER_FILE.xlsx"
SHEET = "3_PRONG_CLEANED"
OUT = Path(__file__).resolve().parent.parent / "data" / "books.json"


def clean(value):
    """NaN/NaT -> None so json.dumps writes null instead of NaN (invalid JSON)."""
    if pd.isna(value):
        return None
    return value


def build(source: Path) -> dict:
    df = pd.read_excel(source, sheet_name=SHEET, dtype={"goodreads_ID": str})
    # Spaces in column names break attribute access in itertuples, so rename once here
    df = df.rename(columns={"Total Ratings": "total_ratings", "Total Reviews": "total_reviews"})

    df["year"] = pd.to_datetime(df["Publication Date"], errors="coerce").dt.year
    # Keep year-less rows: they still count toward the dataset total in the copy.
    # Charts that need a year filter them out client-side.
    no_year = int(df["year"].isna().sum())

    books = []
    for r in df.itertuples(index=False):
        books.append({
            "id": r.goodreads_ID,
            "title": r.title,
            "author": r.author,
            "year": int(r.year) if pd.notna(r.year) else None,
            "rating": round(float(r.Rating), 2) if pd.notna(r.Rating) else None,
            "ratings": int(r.total_ratings) if pd.notna(r.total_ratings) else 0,
            "reviews": int(r.total_reviews) if pd.notna(r.total_reviews) else 0,
            "genre": clean(r.main_genre),
            "code": int(r.structure_code),
            "format": clean(r.Format),
            "series": clean(r.series),
        })

    return {
        "meta": {
            "source": source.name,
            "sheet": SHEET,
            "built": date.today().isoformat(),
            "count": len(books),
            "no_year": no_year,
        },
        "books": books,
    }


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    if not source.exists():
        sys.exit(f"Can't find {source}. Pass the path to MASTER_FILE.xlsx as an argument.")

    data = build(source)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    # separators=(",", ":") strips whitespace; ensure_ascii=False keeps accents readable
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    kb = OUT.stat().st_size / 1024
    print(f"Wrote {data['meta']['count']} books to {OUT} ({kb:.0f} KB)")
    if data["meta"]["no_year"]:
        print(f"Note: {data['meta']['no_year']} rows have no parseable publication date (kept, year=null)")


if __name__ == "__main__":
    main()
