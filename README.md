# A Spin of This and That: Romantasy Roulette

Static rebuild of the Streamlit mac-and-cheese app. Plain HTML/CSS/JS + Plotly.js, hosted on GitHub Pages.

## Layout

```
index.html                 the whole story, one page
assets/css/style.css       theme (ported from static/romantasy.css)
assets/js/main.js          boot: loads data, fills stats + top-10 table, starts charts
assets/js/data.js          shared fetch of books.json, palette, helpers
assets/js/charts/*.js      one file per chart
assets/images/             images used in the narrative
data/books.json            generated, do not hand-edit
scripts/build_data.py      MASTER_FILE.xlsx -> data/books.json
```

## Updating the data

After `add_books.py` changes the master spreadsheet:

```bash
python scripts/build_data.py                      # defaults to ~/Desktop/mac-and-cheese/data/MASTER_FILE.xlsx
python scripts/build_data.py path/to/MASTER_FILE.xlsx
```

Commit the new `data/books.json` and Pages redeploys.

## Previewing locally

The page loads JSON with `fetch`, which browsers block on `file://`, so run a tiny server:

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Chart status

| Chart | Section | Status |
|---|---|---|
| Titles per year ("Is it waning?") | H4 | Ported (Plotly) |
| Top 10 most-rated table | Background | Ported |
| Slot machine | Top | Placeholder |
| Bubble timeline | H1 | Ported (d3). Callout copy in `assets/js/charts/bubble-notes.js` |
| Word frequency + Sankeys | H2 | Placeholder (d3-sankey) |
| Cover timeline | H4 | Placeholder |
| Title generator | Generator | Placeholder |
