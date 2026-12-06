"""
Convert MASTER_FILE.xlsx into the compact JSON files the static site loads.

Run this whenever the master spreadsheet changes (e.g. after add_books.py):

    python scripts/build_data.py
    python scripts/build_data.py /path/to/MASTER_FILE.xlsx
    python scripts/build_data.py /path/to/MASTER_FILE.xlsx /path/to/covers_thumb

Writes:
    data/books.json   every 3-prong title (counts, bubble timeline, top-10 table), plus
                      meta.updated: when the data last changed (the charts' "Data last updated")
    data/words.json   slot words, Sankey links, title-generator lookup (needs nltk)
    data/covers.json  fantasy titles with a cover thumbnail, incl. summaries and
                      publishing status (pub / pub_conf / publisher, null if missing)
    assets/covers/    thumbnails copied from covers_thumb (only new/changed files)

Why: the browser can't read Excel cheaply, and the word analysis needs NLTK,
which doesn't run in a browser. Doing it once here keeps the page fast.
"""

import hashlib
import json
import re
import shutil
import sys
from collections import defaultdict
from datetime import date, datetime, timezone
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE = Path.home() / "Desktop/mac-and-cheese/data/MASTER_FILE.xlsx"
DEFAULT_THUMBS = Path.home() / "Desktop/mac-and-cheese/static/covers_thumb"
SHEET = "3_PRONG_CLEANED"
DATA_DIR = ROOT / "data"
COVERS_DIR = ROOT / "assets" / "covers"

# Same patterns as website.py, so counts match what the Streamlit app showed
LEADING_ARTICLES = re.compile(r"^(a|an|the)\s+", re.IGNORECASE)
PATTERN_OF = re.compile(r"^(.*?)\s+of\s+(.*?)\s+(?:and|&)\s+(.*?)$", re.IGNORECASE)
PATTERN_SO = re.compile(r"^(?:A|The)?\s*(.*?)\s+(?:So|This)\s+(.*?)\s+(?:and|&)\s+(.*?)$", re.IGNORECASE)
# Code 3E, the mirrored shape: "The Wolf and the Crown of Blood" -> wolf / crown / blood (reading order)
PATTERN_AND_THE = re.compile(r"^(.*?)\s+(?:and|&)\s+the\s+(.*?)\s+of\s+(?:the\s+)?(.*?)$", re.IGNORECASE)
# Any other 3-prong code (e.g. 3F "Dance in Shadow and Whisper"): "<word> <linking word>
# <word> and <word>". Only used for codes without their own pattern above.
PATTERN_ANY = re.compile(r"^(?:A|An|The)?\s*(.*?)\s+\w+\s+(.*?)\s+(?:and|&)\s+(.*?)$", re.IGNORECASE)

# Title pattern codes (see pipeline/titles.py on the Mac). The first character is the group:
# 3 = 3-prong, 4 = 4-prong (counted with 3-prong), 2 = 2-prong, 1 / X = other.
# Read from the first character rather than a fixed list, so a new code (3F, 3G...)
# added in the hub shows up in every chart without touching this script.
def is_three_prong(code) -> bool:
    return isinstance(code, str) and code[:1] in ("3", "4")
# Before 2026-12-05 the spreadsheet had numeric structure_code; read those too.
OLD_TO_NEW = {1: "3A", 2: "3B", 3: "3C", 4: "3D", 5: "4A", 14: "3E",
              9: "2A", 8: "2B", 7: "2C", 6: "2D", 11: "1A", 12: "1B", 10: "1C", 13: "X"}
# Goodreads "no cover" placeholder thumbnails (the grey goodreads logo). Covers whose file
# matches one of these, or whose file is shared by PLACEHOLDER_SHARED+ different books,
# are left off the bookshelf, because they say nothing about the book's look.
PLACEHOLDER_MD5 = {"6e887d9ca608aef990720cd2d3543d36"}
PLACEHOLDER_SHARED = 4
COVERS_FROM = 1977    # the bookshelf starts here; the lone 1964 cover sat far from the rest
SANKEY_MIN = 3        # pairs need at least this many titles to show in a Sankey
SANKEY_BOOKS = 15     # tooltip shows up to this many titles per link
SLOT_TOP = 10         # rows in each "top words" table


def clean(value):
    """NaN/NaT -> None so json.dumps writes null instead of NaN (invalid JSON)."""
    return None if pd.isna(value) else value


def read_json(name):
    """Existing data file, or None if it's missing or unreadable."""
    try:
        return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def without_stamps(books):
    """books.json minus the fields that change on every run, for comparing content."""
    if not isinstance(books, dict):
        return books
    meta = {k: v for k, v in books.get("meta", {}).items() if k not in ("built", "updated")}
    return {**books, "meta": meta}


def data_updated(books, words, covers):
    """When the site data last changed, as an ISO 8601 UTC timestamp.

    The charts show this as "Data last updated ...". It only moves when the content of
    books/words/covers.json actually changes, so re-running Publish with nothing new
    keeps the old time (and publish.py still sees "nothing to publish")."""
    old_books = read_json("books.json")
    previous = (old_books or {}).get("meta", {}).get("updated") if isinstance(old_books, dict) else None
    unchanged = (
        previous
        and without_stamps(old_books) == without_stamps(books)
        and (words is None or read_json("words.json") == words)
        and read_json("covers.json") == covers
    )
    if unchanged:
        return previous
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def write_json(name, payload):
    path = DATA_DIR / name
    # separators=(",", ":") strips whitespace; ensure_ascii=False keeps accents readable
    path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return path.stat().st_size / 1024


def load(source: Path) -> pd.DataFrame:
    df = pd.read_excel(source, sheet_name=SHEET, dtype={"goodreads_ID": str})
    # Spaces in column names break attribute access in itertuples, so rename once here
    df = df.rename(columns={"Total Ratings": "total_ratings", "Total Reviews": "total_reviews",
                            "series order": "series_order"})
    df["year"] = pd.to_datetime(df["Publication Date"], errors="coerce").dt.year
    df["code"] = df["pattern_code"] if "pattern_code" in df.columns else df["structure_code"]
    df["code"] = df["code"].map(to_code)
    return df


# Publisher fields from the backfill (publisher.py / add_books.py). Older spreadsheets
# don't have these columns yet, so every reader goes through pub_fields(), which
# returns nulls instead of failing.
PUB_STATUS = {"self", "trad", "indie", "unknown"}   # four groups (her call 2026-12-06)
PUB_CONFIDENCE = {"confirmed", "likely"}
# Her own calls from the hub. They count as confirmed (solid outline) and nothing overrides them.
MANUAL_CONFIDENCE = {"manual", "set by hand", "hand"}


def pub_fields(r) -> dict:
    """Row -> {'pub': 'self'|'trad'|'indie'|'unknown'|None, 'pub_conf': ..., 'publisher': ...}."""
    def text(name):
        v = getattr(r, name, None)
        return str(v).strip() if v is not None and not pd.isna(v) and str(v).strip() else None
    status = (text("pub_status") or "").lower()
    conf = (text("pub_confidence") or "").lower()
    if conf in MANUAL_CONFIDENCE:
        conf = "confirmed"
    return {
        "pub": status if status in PUB_STATUS else None,
        "pub_conf": conf if conf in PUB_CONFIDENCE else None,
        "publisher": text("publisher"),
    }


def to_code(value):
    """'3A' -> '3A'; old numbers (1, 1.0, '14') -> new codes; blanks -> None."""
    if pd.isna(value) or not str(value).strip():
        return None
    try:
        return OLD_TO_NEW.get(int(float(value)))
    except ValueError:
        return str(value).strip().upper()


# ---------------------------------------------------------------- books.json
def build_books(df: pd.DataFrame) -> dict:
    # Keep year-less rows: they still count toward the dataset total in the copy.
    books = [{
        "id": r.goodreads_ID,
        "title": r.title,
        "author": r.author,
        "year": int(r.year) if pd.notna(r.year) else None,
        "rating": round(float(r.Rating), 2) if pd.notna(r.Rating) else None,
        "ratings": int(r.total_ratings) if pd.notna(r.total_ratings) else 0,
        "reviews": int(r.total_reviews) if pd.notna(r.total_reviews) else 0,
        "genre": clean(r.main_genre),
        "code": r.code,
        "format": clean(r.Format),
        "series": clean(r.series),
        "pub": pub_fields(r)["pub"],
    } for r in df.itertuples(index=False)]

    return {
        "meta": {
            "source": SHEET,
            "built": date.today().isoformat(),
            "count": len(books),
            "no_year": int(df["year"].isna().sum()),
        },
        "books": books,
    }


# ---------------------------------------------------------------- words.json
def split_slots(title, code, clean_word):
    """'A Court of Thorns and Roses' -> ('court', 'thorn', 'rose'), or None."""
    t = title.split(":")[0].strip() if isinstance(title, str) else ""
    pattern = {"3A": PATTERN_OF, "3B": PATTERN_OF, "3C": PATTERN_SO, "3D": PATTERN_SO,
               "3E": PATTERN_AND_THE}.get(code)
    if pattern is None and isinstance(code, str) and code.startswith("3"):
        pattern = PATTERN_ANY                      # a newer 3-prong code
    m = pattern.match(t) if pattern else None     # 4A has four slots: left out of slot charts
    return tuple(clean_word(w) for w in m.groups()) if m else None


def build_words(df: pd.DataFrame):
    try:
        from nltk.corpus import stopwords
        from nltk.stem import WordNetLemmatizer
        stop = set(stopwords.words("english"))
        lemma = WordNetLemmatizer()
        lemma.lemmatize("test")   # fail early if the wordnet corpus is missing
    except Exception as e:  # noqa: BLE001
        print(f"Skipping words.json: NLTK isn't ready ({e}).\n"
              "  pip install nltk, then: python -m nltk.downloader wordnet stopwords")
        return None

    def clean_word(w):
        w = lemma.lemmatize(LEADING_ARTICLES.sub("", w.strip()).lower())
        return w if w and w not in stop else None

    df = df[df["code"].map(is_three_prong)].sort_values("total_ratings", ascending=False)

    pos_all = [defaultdict(int) for _ in range(3)]     # top-words tables (all genres)
    pos_fan = [defaultdict(int) for _ in range(3)]     # slot machine + generator (fantasy)
    pairs = [defaultdict(list), defaultdict(list)]     # Sankey 1->2, 2->3 (all genres)
    split = []                                         # every title's 3 words (all genres)
    lookup = []                                        # generator: existing titles

    for r in df.itertuples(index=False):
        slots = split_slots(r.title, r.code, clean_word)
        if not slots:
            continue
        fantasy = r.main_genre == "Fantasy"
        for i, w in enumerate(slots):
            if w:
                pos_all[i][w] += 1
                if fantasy:
                    pos_fan[i][w] += 1
        book = {"title": r.title, "author": r.author}
        for i in (0, 1):
            a, b = slots[i], slots[i + 1]
            if a and b:
                pairs[i][(a, b)].append(book)
        if all(slots):
            split.append(list(slots))
        if fantasy and all(slots):
            lookup.append([*slots, r.title, r.author,
                           int(r.year) if pd.notna(r.year) else None, r.goodreads_ID])

    ranked = lambda d: sorted(d.items(), key=lambda kv: (-kv[1], kv[0]))  # noqa: E731

    def sankey(pair_map):
        links = [
            {"source": a.title(), "target": b.title(), "value": len(books), "books": books[:SANKEY_BOOKS]}
            for (a, b), books in pair_map.items() if len(books) >= SANKEY_MIN
        ]
        return sorted(links, key=lambda l: -l["value"])

    # Semantics charts: every word with its slot 1/2/3 counts (all genres) + theme
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from themes import label_theme
    vocab = set().union(*pos_all)
    semantics = sorted(
        ([w.title(), label_theme(w), pos_all[0][w], pos_all[1][w], pos_all[2][w]] for w in vocab),
        key=lambda r: (-(r[2] + r[3] + r[4]), r[0]),
    )

    return {
        "semantics": semantics,   # [word, theme, slot1, slot2, slot3], most used first
        "top": [[[w.title(), c] for w, c in ranked(d)[:SLOT_TOP]] for d in pos_all],
        "slots": [[[w.title(), c] for w, c in ranked(d)] for d in pos_fan],
        "sankey": [sankey(pairs[0]), sankey(pairs[1])],   # all genres
        "split": split,   # [w1, w2, w3] for every 3-prong title (all genres): "used once" stats
        "titles": lookup,   # [w1, w2, w3, title, author, year, id], most-rated first
    }


# ---------------------------------------------------------------- covers.json
def build_covers(df: pd.DataFrame, thumbs: Path | None):
    """Fantasy 3-prong titles that have a thumbnail, keyed by thumbnail name."""
    COVERS_DIR.mkdir(parents=True, exist_ok=True)

    if thumbs and thumbs.exists():
        copied = 0
        for src in thumbs.glob("*.jpg"):
            dst = COVERS_DIR / src.name
            if not dst.exists() or dst.stat().st_size != src.stat().st_size:
                shutil.copy2(src, dst)
                copied += 1
        print(f"Covers: {copied} thumbnail(s) copied from {thumbs}")
    else:
        print(f"Covers: no thumbnail folder at {thumbs}, using what's already in assets/covers")

    by_id, md5_of = {}, {}
    for f in COVERS_DIR.glob("*.jpg"):
        by_id.setdefault(f.stem.split("_", 1)[0], f.stem)
        md5_of[f.stem] = hashlib.md5(f.read_bytes()).hexdigest()
    ids_per_md5 = defaultdict(set)
    for stem, h in md5_of.items():
        ids_per_md5[h].add(stem.split("_", 1)[0])
    placeholders = PLACEHOLDER_MD5 | {h for h, ids in ids_per_md5.items() if len(ids) >= PLACEHOLDER_SHARED}
    this_year = date.today().year
    skipped = {"placeholder": 0, "future": 0}

    fan = df[(df["main_genre"] == "Fantasy") & df["code"].map(is_three_prong)]
    covers = []
    for r in fan.itertuples(index=False):
        stem = by_id.get(str(r.goodreads_ID))
        if not stem or pd.isna(r.year):
            continue
        if md5_of[stem] in placeholders:   # Goodreads "no cover" image
            skipped["placeholder"] += 1
            continue
        if int(r.year) < COVERS_FROM:
            continue
        if int(r.year) > this_year:        # not out yet
            skipped["future"] += 1
            continue
        covers.append({
            "img": stem,
            "title": r.title,
            "author": r.author,
            "year": int(r.year),
            "series": clean(r.series),
            "order": clean(r.series_order),
            "summary": clean(r.Summary),
            "id": r.goodreads_ID,
            **pub_fields(r),   # null until MASTER_FILE has the publisher columns
        })
    covers.sort(key=lambda c: (c["year"], c["author"] or "", c["title"] or ""))
    print(f"Covers: left out {skipped['placeholder']} placeholder cover(s) and "
          f"{skipped['future']} book(s) dated after {this_year}")
    return covers


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SOURCE
    thumbs = Path(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_THUMBS
    if not source.exists():
        sys.exit(f"Can't find {source}. Pass the path to MASTER_FILE.xlsx as an argument.")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    df = load(source)

    # Build everything first, then stamp: the "last updated" time depends on whether
    # any of the three files changed (see data_updated).
    books = build_books(df)
    words = build_words(df)
    covers = build_covers(df, thumbs)
    books["meta"]["updated"] = data_updated(books, words, covers)

    kb = write_json("books.json", books)
    print(f"books.json: {books['meta']['count']} books ({kb:.0f} KB), data updated {books['meta']['updated']}")
    if books["meta"]["no_year"]:
        print(f"  note: {books['meta']['no_year']} rows have no parseable publication date (kept, year=null)")

    if words:
        kb = write_json("words.json", words)
        print(f"words.json: {len(words['split'])} parsed titles ({len(words['titles'])} fantasy), "
              f"{len(words['sankey'][0])}+{len(words['sankey'][1])} Sankey links ({kb:.0f} KB)")

    kb = write_json("covers.json", covers)
    print(f"covers.json: {len(covers)} covers ({kb:.0f} KB)")
    tagged = sum(1 for c in covers if c["pub"])
    print(f"  publishing status on {tagged} of {len(covers)} covers"
          + ("" if tagged else " (no pub_status column yet: outlines stay neutral)"))


if __name__ == "__main__":
    main()
