# A Spin of This and That: Romantasy Roulette

Static rebuild of the Streamlit mac-and-cheese app. Plain HTML/CSS/JS + Plotly.js, hosted on GitHub Pages.

## Layout

```
index.html                 the whole story
methodology.html           data collection & methodology (linked after the conclusion)
assets/css/style.css       theme (ported from static/romantasy.css)
assets/js/main.js          boot: loads data, fills stats + top-10 table, starts charts
assets/js/methods.js       boot for methodology.html: fills data-copy numbers + code key (code-key.js)
assets/js/data.js          shared fetch of books.json, palette, helpers
assets/js/charts/*.js      one file per chart
assets/images/             images used in the narrative
data/books.json            generated, do not hand-edit
scripts/build_data.py      MASTER_FILE.xlsx -> data/books.json
```

## Updating the data

After `add_books.py` changes the master spreadsheet:

```bash
pip install pandas openpyxl nltk
python -m nltk.downloader wordnet stopwords     # once

python scripts/build_data.py                    # defaults to ~/Desktop/mac-and-cheese/...
python scripts/build_data.py path/to/MASTER_FILE.xlsx path/to/covers_thumb
```

It writes `data/books.json`, `data/words.json` (slot words, Sankey links, generator lookup, theme-tagged word counts), `data/covers.json`, and copies any new cover thumbnails into `assets/covers/`. Commit the results and Pages redeploys.

## Previewing locally

The page loads JSON with `fetch`, which browsers block on `file://`, so run a tiny server:

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Chart status

| Chart | Section | Module |
|---|---|---|
| Slot machine | Top | `charts/slots.js` |
| Top 10 most-rated table | Background | `main.js` |
| Bubble timeline | H1 | `charts/bubble.js` (copy in `bubble-notes.js`) |
| Top words per slot | H2 | `charts/wordtables.js` |
| Sankeys, word 1→2 and 2→3 | H2 | `charts/sankey.js` |
| Cover timeline | H4 | `charts/covers.js` |
| Titles per year | H4 | `charts/waning.js` |
| Title generator | Generator | `charts/generator.js` |
| Formula by theme, word triangle | H2 Semantics | `charts/semantics.js` (theme tags in `scripts/themes.py`) |
