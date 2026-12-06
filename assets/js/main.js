import { loadBooks, loadWords, fmt, esc } from './data.js';
import { initWaning } from './charts/waning.js';
import { initBubble } from './charts/bubble.js';
import { initSlots } from './charts/slots.js';
import { initWordTables } from './charts/wordtables.js';
import { initTopWords } from './charts/topwords.js';
import { initSankeys } from './charts/sankey.js';
import { initCovers } from './charts/covers.js';
import { initGenerator } from './charts/generator.js';
import { initSemantics } from './charts/semantics.js';
import { addStamps } from './stamp.js';
import { fillBookCopy, fillWordCopy, yearEnd } from './copy-stats.js';

// ---------- Inline stats (e.g. "702 3-prong titles") ----------
function fillStats(meta) {
  document.querySelectorAll('[data-stat="count"]').forEach((el) => {
    el.textContent = fmt.format(meta.count);
  });
}

// ---------- 3-prong code key (methodology): titles per pattern code ----------
// Known codes have a hand-written row in index.html. A code that shows up in the data
// without one (e.g. a new 3F) gets a row added, with its most-rated title as the example.
function fillCodeCounts(books) {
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

// ---------- Top 10 most-rated table ----------
function renderTop10(books) {
  const top = [...books].sort((a, b) => b.ratings - a.ratings).slice(0, 10);
  const rows = top.map((b, i) => `
    <tr>
      <td class="muted">${i + 1}</td>
      <td>${esc(b.title)}</td>
      <td>${esc(b.author)}</td>
      <td class="num">${b.year ?? ''}</td>
      <td class="num">${b.rating != null ? b.rating.toFixed(2) : ''}</td>
      <td class="num">${fmt.format(b.ratings)}</td>
    </tr>`).join('');

  document.getElementById('top10').innerHTML = `
    <table class="data">
      <thead><tr>
        <th>#</th><th>Title</th><th>Author</th>
        <th class="num">Year</th><th class="num">Rating</th><th class="num">Total Ratings</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// ---------- Nav pill: highlight the section in view ----------
function initNav() {
  const links = [...document.querySelectorAll('.toc-nav a')];
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.remove('active'));
      byId.get(e.target.id)?.classList.add('active');
    });
  }, { rootMargin: '-40% 0px -55% 0px' });   // "active" = section crossing the middle band
  byId.forEach((_, id) => {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });
}

// ---------- Hide the nav pill while full-width charts are on screen ----------
function initNavTuck() {
  const wide = document.querySelectorAll('.wide-xl');
  const onScreen = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)));
    document.body.classList.toggle('nav-tucked', onScreen.size > 0);
  });
  wide.forEach((el) => io.observe(el));
}

// ---------- Boot ----------
initNav();
initNavTuck();

loadBooks()
  .then(({ meta, books }) => {
    fillStats(meta);
    renderTop10(books);
    fillCodeCounts(books);
    fillBookCopy(meta, books);
    initBubble(books, yearEnd(meta));
    initWaning(books, yearEnd(meta));
    addStamps(meta);   // after initBubble, which rebuilds its box from scratch
  })
  .catch((err) => {
    console.error(err);
    document.querySelectorAll('#bubble-chart .chart-status, #waning-chart .chart-status').forEach((el) => {
      el.textContent = "Couldn't load the data. Try refreshing.";
    });
  });

loadWords()
  .then((words) => {
    initSlots(words);
    initTopWords(words);
    initWordTables(words);
    initSankeys(words);
    initGenerator(words);
    initSemantics(words);
    fillWordCopy(words);
  })
  .catch((err) => {
    console.error(err);
    document.querySelectorAll('#wc-chart .chart-status, #sem-formula .chart-status, #sem-triangle .chart-status').forEach((el) => {
      el.textContent = "Couldn't load the word data. Try refreshing.";
    });
  });

initCovers();
