// "Top words per slot" tables (H2). Counts across all genres, matching website.py.
import { esc } from '../data.js';

export function initWordTables(words) {
  const host = document.getElementById('slot-tables');
  host.innerHTML = words.top.map((rows, i) => `
    <div>
      <p class="slot-label">SLOT ${i + 1}</p>
      <table class="data">
        <thead><tr><th>Word</th><th class="num">Count</th></tr></thead>
        <tbody>${rows.map(([w, c]) => `<tr><td>${esc(w)}</td><td class="num">${c}</td></tr>`).join('')}</tbody>
      </table>
    </div>`).join('');
}
