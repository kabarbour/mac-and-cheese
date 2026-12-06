import { fmt, esc } from './data.js';

// 3-prong code key on methodology.html: titles per pattern code.
// Known codes have a hand-written row in methodology.html. A code that shows up in the data
// without one (e.g. a new 3F) gets a row added, with its most-rated title as the example.
export function fillCodeCounts(books) {
  const counts = {};
  const example = {};
  books.forEach((b) => {
    if (!b.code) return;
    counts[b.code] = (counts[b.code] || 0) + 1;
    if (!example[b.code] || b.ratings > example[b.code].ratings) example[b.code] = b;
  });
  const body = document.querySelector('#code-key tbody');
  const listed = new Set([...document.querySelectorAll('[data-code-count]')].map((el) => el.dataset.codeCount));
  Object.keys(counts).filter((c) => /^3/.test(c) && !listed.has(c)).sort().forEach((c) => {
    body?.insertAdjacentHTML('beforeend', `<tr><td>${esc(c)}</td><td class="muted">newer pattern</td>`
      + `<td><em>${esc(example[c].title)}</em></td><td class="num" data-code-count="${esc(c)}"></td></tr>`);
  });
  document.querySelectorAll('[data-code-count]').forEach((el) => {
    el.textContent = fmt.format(counts[el.dataset.codeCount] || 0);
  });
}
