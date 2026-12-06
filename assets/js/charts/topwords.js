// "A few words do a lot of work" (H2 lead-in). Counts every word in every slot
// across all 3-prong titles (words.split = one [w1, w2, w3] row per title).
import { esc } from '../data.js';

const SHOW = 15;  // bars drawn
const TOP = 10;   // bars highlighted and used for the stat

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const pct = (x) => `${Math.round(x * 100)}%`;

export function initTopWords(words) {
  const rows = words.split || [];
  const counts = new Map();
  rows.forEach((r) => r.forEach((w) => counts.set(w, (counts.get(w) || 0) + 1)));
  const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = new Set(ranked.slice(0, TOP).map(([w]) => w));
  const max = ranked[0] ? ranked[0][1] : 1;

  document.getElementById('tw-bars').innerHTML = ranked.slice(0, SHOW).map(([w, c], i) => `
    <li class="${i < TOP ? 'hi' : ''}">
      <span class="tw-word">${esc(cap(w))}</span>
      <span class="tw-track"><i style="width:${(c / max * 100).toFixed(1)}%"></i></span>
      <span class="tw-n">${c}</span>
    </li>`).join('');

  const set = (k, v) => document.querySelectorAll(`[data-tw="${k}"]`).forEach((el) => { el.textContent = v; });
  const withTop = rows.filter((r) => r.some((w) => top.has(w))).length;
  const once = ranked.filter(([, c]) => c === 1).length;
  set('n', rows.length.toLocaleString());
  set('top10-pct', pct(withTop / (rows.length || 1)));
  set('distinct', ranked.length.toLocaleString());
  set('once-pct', pct(once / (ranked.length || 1)));
}
