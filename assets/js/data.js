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

// Shared palette, mirrored from style.css so charts and page stay in sync.
export const theme = {
  bg: '#faf7f2',
  surface: '#ffffff',
  ink: '#1c1917',
  inkSoft: '#4a3f3a',
  inkMuted: '#9e8e85',
  rule: '#e8ddd5',
  grid: '#efe8e1',
  accent: '#b5534a',
  sans: 'Inter, system-ui, sans-serif',
  serif: "'Playfair Display', Georgia, serif",
};

export const fmt = new Intl.NumberFormat('en-US');

// Escape text from the dataset before it goes into innerHTML or Plotly hover HTML.
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
