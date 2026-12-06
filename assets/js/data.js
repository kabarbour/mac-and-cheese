// Single shared fetch of data/books.json. Every chart awaits the same promise,
// so the file downloads once no matter how many charts use it.

const cache = new Map();

// cache: 'no-cache' makes the browser check with GitHub Pages each visit (a quick
// "not modified" when nothing changed), so a fresh Publish shows up on the next
// reload instead of after Pages' 10-minute cache runs out.
function load(name) {
  if (!cache.has(name)) {
    cache.set(name, fetch(`data/${name}`, { cache: 'no-cache' }).then((res) => {
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
      return res.json();
    }));
  }
  return cache.get(name);
}

export const loadBooks = () => load('books.json');
export const loadWords = () => load('words.json');
export const loadCovers = () => load('covers.json');   // ~700 KB with summaries: load lazily

// Run fn once when el gets near the viewport. Used to defer heavy sections.
export function whenNear(el, fn, margin = '600px') {
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { rootMargin: margin });
  io.observe(el);
}

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const goodreads = (id) => `https://www.goodreads.com/book/show/${encodeURIComponent(id)}`;

// Page tokens, read from the CSS custom properties in style.css so there is one
// source of truth: change a color there and the charts follow. Module scripts run
// after the stylesheet has loaded, so these values are ready at import time.
const css = getComputedStyle(document.documentElement);
const token = (name) => css.getPropertyValue(name).trim();

export const theme = {
  bg: token('--bg'),
  bgAlt: token('--bg-alt'),
  surface: token('--surface'),
  ink: token('--ink'),
  inkSoft: token('--ink-soft'),
  inkMuted: token('--ink-muted'),
  rule: token('--rule'),
  grid: token('--grid'),
  accent: token('--accent'),
  sun: token('--sun'),
  sans: token('--sans'),
  display: token('--display'),
};
theme.serif = theme.display;   // older name, kept so existing chart code keeps working

// '#rrggbb' + alpha -> 'rgba(...)', for fills and faint strokes derived from a token.
export function alpha(hex, a) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

// Genre colors, in legend order, from the --cat-* tokens. Checked against white on ALL
// pairs (the bubble chart can put any two genres side by side). Fantasy stays red
// because the copy says "so does the red".
const GENRES = ['Fantasy', 'General Fiction', 'Romance', 'Mystery', 'Paranormal', 'Historical Romance', 'Dark Romance'];
export const catColors = [1, 2, 3, 4, 5, 6, 7].map((i) => token(`--cat-${i}`));   // --cat-1..7 in style.css
export const genreColors = Object.fromEntries(GENRES.map((g, i) => [g, catColors[i]]));
export const genreFallback = '#9a95b8';

// Lighter genre palette (--pop-1..7) used by the bubble timeline, same genre order.
export const popGenreColors = Object.fromEntries(GENRES.map((g, i) => [g, token(`--pop-${i + 1}`)]));

export const fmt = new Intl.NumberFormat('en-US');

// Escape text from the dataset before it goes into innerHTML or Plotly hover HTML.
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
