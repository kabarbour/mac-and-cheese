// Single shared fetch of data/books.json. Every chart awaits the same promise,
// so the file downloads once no matter how many charts use it.

const cache = new Map();

function load(name) {
  if (!cache.has(name)) {
    cache.set(name, fetch(`data/${name}`).then((res) => {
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

// Genre colors, in legend order. Checked with the dataviz palette validator against
// white, ALL pairs (the bubble chart can put any two genres side by side):
// protan/deutan dE >= 8, normal-vision dE >= 15. Fantasy stays red because the copy
// says "so does the red". Teal and gold sit under 3:1 on white, so they always ship
// with the legend and hover labels.
export const genreColors = {
  'Fantasy': '#9f0d28',
  'General Fiction': '#04abaf',
  'Romance': '#c81b8a',
  'Mystery': '#3842c1',
  'Paranormal': '#915fdc',
  'Historical Romance': '#b29845',
  'Dark Romance': '#d0510b',
};
export const genreFallback = '#9a95b8';

// Sankey node families: slot-1 words in the reds, slot-2/3 words in teal and indigo.
export const sankeyColors = {
  left: ['#d02b27', '#ff6a4d', '#b81f1c', '#f04a3a'],
  right: ['#0aa5a8', '#3842c1', '#0b8f92', '#5560d6'],
};

export const fmt = new Intl.NumberFormat('en-US');

// Escape text from the dataset before it goes into innerHTML or Plotly hover HTML.
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
