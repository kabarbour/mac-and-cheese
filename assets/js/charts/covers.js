// Cover timeline (H4): every fantasy 3-prong cover, grouped by year, in a
// horizontal strip. Click a cover for details. Ported from site/timeline_embed.html.
// covers.json (~700 KB with summaries) only loads when the section gets close.
//
// Each cover gets an outline for how it was published (self / trad / indie / other), from the
// pub / pub_conf fields build_data.py passes through. Solid = confirmed, dashed = likely.
// Before those fields exist the covers render plain and the key is left out.

import { loadCovers, whenNear, esc, goodreads, fmt } from '../data.js';

const ROWS = 7;   // covers per column on desktop: keep in step with --cv-rows in style.css

// Publishing routes, in key order. Colors come from the --pub-* tokens in style.css.
const PUB = {
  self: { label: 'Self-published', color: 'var(--pub-self)' },
  trad: { label: 'Traditional', color: 'var(--pub-trad)' },
  indie: { label: 'Indie press', color: 'var(--pub-indie)' },
  unknown: { label: 'Other / unknown', color: 'var(--pub-other)' },
};
const pubOf = (c) => (c.pub in PUB ? c.pub : null);
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export function initCovers() {
  const card = document.getElementById('covers');
  whenNear(card, () => {
    loadCovers()
      // build_data.py already drops unreleased books; this guards a stale covers.json
      .then((covers) => render(card, covers.filter((c) => c.year <= new Date().getFullYear())))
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
  const intro = card.querySelector('.cv-intro');
  const hasPub = covers.some(pubOf);

  // Hover card, same look as the Semantics / bubble tooltips (mouse only; touch uses the panel)
  const tip = document.createElement('div');
  tip.className = 'sem-tip cv-tip';
  tip.setAttribute('role', 'tooltip');
  card.append(tip);

  // ----- year blocks -----
  const byYear = new Map();
  covers.forEach((c, i) => {
    if (!byYear.has(c.year)) byYear.set(c.year, []);
    byYear.get(c.year).push(i);
  });

  strip.innerHTML = [...byYear].map(([year, idx]) => `
    <section class="cv-year${idx.length <= ROWS ? ' cv-early' : ''}" aria-label="${year}, ${idx.length} books">
      <h3>${year}</h3>
      <p>${yearLine(idx)}</p>
      <div class="cv-grid">
        ${idx.map((i) => {
          const c = covers[i];
          const p = pubOf(c);
          const attrs = p
            ? ` data-pub="${p}" data-conf="${c.pub_conf === 'confirmed' ? 'confirmed' : 'likely'}" style="--pub:${PUB[p].color}"`
            : '';
          return `<button type="button" class="cv-cover" data-i="${i}"${attrs}>
            <img src="assets/covers/${encodeURIComponent(c.img)}.jpg" alt="${esc(c.title)} by ${esc(c.author)}${p ? `, ${esc(pubText(c).toLowerCase())}` : ''}"
                 width="56" height="86" loading="lazy" decoding="async">
          </button>`;
        }).join('')}
      </div>
    </section>`).join('');

  function yearLine(idx) {
    const n = `${idx.length} book${idx.length === 1 ? '' : 's'}`;
    if (!hasPub) return n;
    const self = idx.filter((i) => covers[i].pub === 'self').length;
    return self ? `${n} · <b>${self}</b> self-pub` : n;
  }

  function pubText(c) {
    const p = pubOf(c);
    if (!p) return '';
    const sure = c.pub_conf === 'confirmed' ? '' : ' (likely)';
    return `${PUB[p].label}${sure}`;
  }

  // ----- publishing key + spotlight filter -----
  strip.classList.toggle('has-pub', hasPub);   // wider gaps so the outside rings fit
  if (hasPub && intro) {
    const counts = { self: 0, trad: 0, indie: 0, unknown: 0, none: 0 };
    covers.forEach((c) => { counts[pubOf(c) ?? 'none'] += 1; });
    const chips = Object.entries(PUB).map(([k, d]) => `
      <li><button type="button" class="cv-chip" data-pub="${k}" aria-pressed="false" style="--c:${d.color}">
        <i></i><span>${d.label}</span><em>${fmt.format(counts[k])}</em></button></li>`).join('');
    const none = counts.none ? `
      <li><button type="button" class="cv-chip is-none" data-pub="none" aria-pressed="false">
        <i></i><span>Not checked yet</span><em>${fmt.format(counts.none)}</em></button></li>` : '';
    const key = document.createElement('div');
    key.className = 'cv-key';
    key.innerHTML = `
      <p><b>3</b> Outlines show how each book was published. Tap one to spotlight it.</p>
      <ul class="cv-key-list" aria-label="Publishing route">${chips}${none}</ul>
      <p class="cv-key-note"><span class="cv-line"></span>confirmed <span class="cv-line is-dashed"></span>likely</p>`;
    intro.append(key);

    const buttons = [...key.querySelectorAll('.cv-chip')];
    key.addEventListener('click', (e) => {
      const chip = e.target.closest('.cv-chip');
      if (!chip) return;
      const on = chip.getAttribute('aria-pressed') !== 'true';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === chip && on)));
      spotlight(on ? chip.dataset.pub : null);
    });
  }

  function spotlight(kind) {
    strip.classList.toggle('is-filtered', !!kind);
    strip.querySelectorAll('.cv-cover').forEach((btn) => {
      const p = btn.dataset.pub ?? 'none';
      btn.classList.toggle('is-match', p === kind);
    });
  }

  // ----- hover tooltip -----
  function showTip(e, btn) {
    const c = covers[+btn.dataset.i];
    const p = pubOf(c);
    tip.innerHTML =
      `<strong style="--c:${p ? PUB[p].color : 'var(--ink-muted)'}">${esc(c.title)}</strong>` +
      `<div class="count">${esc(c.author)} · ${c.year}</div>` +
      (p ? `<div class="cv-tip-pub"><i style="--c:${PUB[p].color}"></i>${esc(pubText(c))}</div>` : '') +
      (c.publisher ? `<em>${esc(c.publisher)}</em>` : '');
    tip.style.display = 'block';
    moveTip(e);
  }
  function moveTip(e) {
    const tw = tip.offsetWidth;
    const flip = e.clientX + 16 + tw > window.innerWidth - 8;
    tip.style.left = `${Math.max(8, flip ? e.clientX - 16 - tw : e.clientX + 16)}px`;
    tip.style.top = `${e.clientY - 12}px`;
  }
  const hideTip = () => { tip.style.display = 'none'; };
  if (canHover) {
    strip.addEventListener('pointerover', (e) => {
      const btn = e.target.closest('.cv-cover');
      if (btn) showTip(e, btn);
    });
    strip.addEventListener('pointermove', (e) => { if (tip.style.display === 'block') moveTip(e); });
    strip.addEventListener('pointerout', (e) => {
      if (!e.relatedTarget?.closest?.('.cv-cover')) hideTip();
    });
    strip.addEventListener('scroll', hideTip, { passive: true });
  }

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
          ${pubOf(c) ? `<p class="cv-pub"><i style="--c:${PUB[pubOf(c)].color}"></i>${esc(pubText(c))}</p>` : ''}
          ${c.publisher ? `<p class="cv-pub-basis">${esc(c.publisher)}</p>` : ''}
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
    if (btn) { hideTip(); open(+btn.dataset.i, btn); }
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

  if (intro) {
    const note = document.createElement('p');
    note.className = 'cv-skip-note';
    note.textContent = "Books without a real cover image, and books that aren't out yet, aren't shown.";
    intro.append(note);
  }

  card.querySelector('.chart-status')?.remove();
}
