// Cover timeline (H4): every fantasy 3-prong cover, grouped by year, in a
// horizontal strip. Click a cover for details. Ported from site/timeline_embed.html.
// covers.json (~700 KB with summaries) only loads when the section gets close.

import { loadCovers, whenNear, esc, goodreads } from '../data.js';

const ROWS = 5;   // covers per column, same as the original

export function initCovers() {
  const card = document.getElementById('covers');
  whenNear(card, () => {
    loadCovers()
      .then((covers) => render(card, covers))
      .catch((err) => {
        console.error(err);
        card.querySelector('.chart-status').textContent = "Couldn't load the covers. Try refreshing.";
      });
  });
}

function render(card, covers) {
  const strip = card.querySelector('.cv-strip');
  const panel = card.querySelector('.cv-panel');
  const bar = card.querySelector('.cv-progress span');
  const hint = card.querySelector('.cv-hint');

  // ----- year blocks -----
  const byYear = new Map();
  covers.forEach((c, i) => {
    if (!byYear.has(c.year)) byYear.set(c.year, []);
    byYear.get(c.year).push(i);
  });

  strip.innerHTML = [...byYear].map(([year, idx]) => `
    <section class="cv-year${idx.length <= ROWS ? ' cv-early' : ''}" aria-label="${year}, ${idx.length} books">
      <h3>${year}</h3>
      <p>${idx.length} book${idx.length === 1 ? '' : 's'}</p>
      <div class="cv-grid">
        ${idx.map((i) => {
          const c = covers[i];
          return `<button type="button" class="cv-cover" data-i="${i}" title="${esc(c.title)}">
            <img src="assets/covers/${encodeURIComponent(c.img)}.jpg" alt="${esc(c.title)} by ${esc(c.author)}"
                 width="77" height="118" loading="lazy" decoding="async">
          </button>`;
        }).join('')}
      </div>
    </section>`).join('');

  // ----- detail panel -----
  let current = null;
  function open(i, btn) {
    const c = covers[i];
    current?.classList.remove('active');
    current = btn;
    btn.classList.add('active');
    const series = c.series ? `${esc(c.series)}${c.order ? ` #${esc(String(c.order).replace(/\.0$/, ''))}` : ''}` : '';
    panel.innerHTML = `
      <button type="button" class="cv-close" aria-label="Close">×</button>
      <div class="cv-head">
        <img src="${btn.querySelector('img').src}" alt="">
        <div>
          <h4>${esc(c.title)} (${c.year})</h4>
          ${series ? `<p class="cv-series">${series}</p>` : ''}
          <p class="cv-author">${esc(c.author)}</p>
          <a href="${goodreads(c.id)}" target="_blank" rel="noopener">View on Goodreads →</a>
        </div>
      </div>
      ${c.summary ? `<div class="cv-summary">${esc(c.summary)}</div>` : ''}`;
    panel.hidden = false;
    panel.querySelector('.cv-close').addEventListener('click', close);
  }
  function close() {
    panel.hidden = true;
    current?.classList.remove('active');
    current = null;
  }

  strip.addEventListener('click', (e) => {
    const btn = e.target.closest('.cv-cover');
    if (btn) open(+btn.dataset.i, btn);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !e.target.closest('.cv-panel, .cv-cover')) close();
  });

  // ----- scrolling: progress bar, hint, wheel -> horizontal -----
  strip.addEventListener('scroll', () => {
    const max = strip.scrollWidth - strip.clientWidth;
    bar.style.width = `${max > 0 ? (strip.scrollLeft / max) * 100 : 0}%`;
    if (strip.scrollLeft > 250) hint.classList.add('gone');
  }, { passive: true });

  // Vertical wheel scrolls the strip sideways, and hands back to the page at either end
  strip.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const atEnd = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 2;
    const atStart = strip.scrollLeft <= 2;
    if ((e.deltaY > 0 && !atEnd) || (e.deltaY < 0 && !atStart)) {
      e.preventDefault();
      strip.scrollLeft += e.deltaY * 1.2;
    }
  }, { passive: false });

  card.querySelector('.chart-status')?.remove();
}
