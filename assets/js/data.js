// Single shared fetch of data/books.json. Every chart awaits the same promise,
// so the file downloads once no matter how many charts use it.

let cache;

export function loadBooks() {
  cache ??= fetch('data/books.json').then((res) => {
    if (!res.ok) throw new Error(`books.json: HTTP ${res.status}`);
    return res.json();
  });
  return cache;
}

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
