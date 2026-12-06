// Boot for methodology.html: fills the data-driven numbers (data-copy spans) and
// the code key table from the same books.json the story page uses.
import { loadBooks } from './data.js';
import { fillBookCopy } from './copy-stats.js';
import { fillCodeCounts } from './code-key.js';

loadBooks()
  .then(({ meta, books }) => {
    fillBookCopy(meta, books);
    fillCodeCounts(books);
  })
  .catch((err) => console.error(err));   // fallback numbers in the HTML stay put
