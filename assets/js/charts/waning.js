// "Is it waning?" : 3-prong titles published per year, with a genre toggle.
// Fills the H3 placeholder from website.py ("line chart showing publication
// counts over time, with 2024-2026 trend + data reliability caveat").

import { theme, fmt, esc, alpha } from '../data.js';

const EL = 'waning-chart';
const YEAR_START = 2000;
const YEAR_END = 2026;
const PARTIAL_FROM = 2025;   // scraped March 2026, so 2025-26 are probably undercounted

// Context markers. x is fractional so KU (July 2014) sits between 2014 and 2015.
const EVENTS = [
  { x: 2014.5, label: 'Kindle Unlimited launches', short: 'KU', y: 0.99, anchor: 'right' },
  { x: 2015, label: 'ACOTAR', short: 'ACOTAR', y: 0.91, anchor: 'left' },
  { x: 2020, label: 'COVID lockdowns', short: 'COVID', y: 0.99, anchor: 'left' },
];

const FILTERS = {
  all: { label: 'All genres', test: () => true },
  Fantasy: { label: 'Fantasy only', test: (b) => b.genre === 'Fantasy' },
};

// ---------- data shaping ----------
function summarize(books, filterKey) {
  const test = FILTERS[filterKey].test;
  const years = [];
  for (let y = YEAR_START; y <= YEAR_END; y++) years.push({ year: y, count: 0, top: null });

  for (const b of books) {
    if (b.year == null || b.year < YEAR_START || b.year > YEAR_END || !test(b)) continue;
    const row = years[b.year - YEAR_START];
    row.count += 1;
    if (!row.top || b.ratings > row.top.ratings) row.top = b;
  }
  return years;
}

// ---------- figure ----------
function buildFigure(rows, narrow) {
  const x = rows.map((r) => r.year);
  const y = rows.map((r) => r.count);
  const cut = PARTIAL_FROM - 1 - YEAR_START;   // index of last "trustworthy" year (2024)

  const peak = rows.reduce((a, b) => (b.count > a.count ? b : a));
  const yMax = Math.ceil((peak.count * 1.25) / 10) * 10;

  const hover = rows.map((r) => {
    const top = r.top
      ? `<br>Most rated: <i>${esc(r.top.title)}</i><br><span style="color:${theme.inkMuted}">${esc(r.top.author)}, ${fmt.format(r.top.ratings)} ratings</span>`
      : '';
    const flag = r.year >= PARTIAL_FROM ? `<br><span style="color:${theme.inkMuted}">Likely undercounted</span>` : '';
    return `<b>${r.year}</b>: ${r.count} title${r.count === 1 ? '' : 's'}${top}${flag}`;
  });

  const line = { color: theme.accent, width: 2, shape: 'linear' };

  const data = [
    // Solid area through 2024
    {
      x: x.slice(0, cut + 1), y: y.slice(0, cut + 1),
      type: 'scatter', mode: 'lines', line,
      fill: 'tozeroy', fillcolor: alpha(theme.accent, 0.10),
      hoverinfo: 'skip',
    },
    // Dotted continuation for the partial years (shares the 2024 point so the line connects)
    {
      x: x.slice(cut), y: y.slice(cut),
      type: 'scatter', mode: 'lines', line: { ...line, dash: 'dot' },
      fill: 'tozeroy', fillcolor: alpha(theme.accent, 0.10),
      hoverinfo: 'skip',
    },
    // One marker per year carries the hover, so the shared 2024 point isn't reported twice
    {
      x, y,
      type: 'scatter', mode: 'markers',
      marker: { size: 8, color: theme.accent, line: { color: theme.surface, width: 2 } },
      text: hover,
      hovertemplate: '%{text}<extra></extra>',
    },
  ];

  const shapes = [
    {
      type: 'rect', layer: 'below', xref: 'x', yref: 'paper',
      x0: PARTIAL_FROM - 0.5, x1: YEAR_END + 0.5, y0: 0, y1: 1,
      fillcolor: alpha(theme.ink, 0.045), line: { width: 0 },
    },
    ...EVENTS.map((e) => ({
      type: 'line', layer: 'below', xref: 'x', yref: 'paper',
      x0: e.x, x1: e.x, y0: 0, y1: e.y,
      line: { color: theme.inkMuted, width: 1, dash: 'dot' },
    })),
  ];

  const small = { family: theme.sans, size: 11, color: theme.inkMuted };

  const annotations = [
    ...EVENTS.map((e) => ({
      x: e.x, y: e.y, xref: 'x', yref: 'paper',
      text: narrow ? e.short : e.label,
      showarrow: false, font: small,
      xanchor: e.anchor, yanchor: 'top',
      xshift: e.anchor === 'left' ? 4 : -4,
    })),
    // On mobile the band label collides with COVID; the footnote under the chart covers it
    ...(narrow ? [] : [{
      x: (PARTIAL_FROM + YEAR_END) / 2, y: 0.99, xref: 'x', yref: 'paper',
      text: 'Likely<br>undercounted',
      showarrow: false, font: small, yanchor: 'top', align: 'center',
    }]),
    {
      x: peak.year, y: peak.count, xref: 'x', yref: 'y',
      text: `<b>Peak:</b> ${peak.count} in ${peak.year}`,
      showarrow: true, arrowhead: 0, arrowwidth: 1, arrowcolor: theme.inkSoft,
      ax: narrow ? -50 : -72, ay: 26,
      font: { family: theme.sans, size: 12, color: theme.ink },
      bgcolor: alpha(theme.surface, 0.85), borderpad: 2,
    },
  ];

  const layout = {
    margin: { l: 36, r: 12, t: 10, b: 32 },
    paper_bgcolor: theme.surface,
    plot_bgcolor: theme.surface,
    font: { family: theme.sans, size: 12, color: theme.inkMuted },
    showlegend: false,
    hovermode: 'closest',
    hoverdistance: 40,                           // generous hit area around each point
    hoverlabel: {
      bgcolor: theme.surface, bordercolor: theme.rule,
      font: { family: theme.sans, size: 12, color: theme.ink }, align: 'left',
    },
    xaxis: {
      range: [YEAR_START - 0.5, YEAR_END + 0.5],
      tick0: YEAR_START, dtick: narrow ? 5 : 2,
      showgrid: false, zeroline: false,
      showline: true, linecolor: theme.rule,
      ticks: 'outside', ticklen: 4, tickcolor: theme.rule,
      fixedrange: true,                          // no accidental zoom while scrolling the story
      showspikes: true, spikemode: 'across', spikesnap: 'data',
      spikecolor: theme.rule, spikethickness: 1, spikedash: 'solid',
    },
    yaxis: {
      range: [0, yMax], rangemode: 'tozero',
      gridcolor: theme.grid, zeroline: false,
      fixedrange: true, nticks: 6,
    },
    shapes,
    annotations,
  };

  return { data, layout };
}

// ---------- table view (accessibility + people who just want numbers) ----------
function renderTable(rows) {
  const body = rows
    .filter((r) => r.count > 0)
    .reverse()
    .map((r) => `
      <tr>
        <td class="muted">${r.year}${r.year >= PARTIAL_FROM ? '*' : ''}</td>
        <td class="num">${r.count}</td>
        <td>${r.top ? `<em>${esc(r.top.title)}</em>, ${esc(r.top.author)}` : ''}</td>
      </tr>`).join('');

  document.getElementById('waning-table').innerHTML = `
    <table class="data">
      <thead><tr><th>Year</th><th class="num">Titles</th><th>Most rated that year</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
    <p class="caption">* Scraped March 2026, likely undercounted.</p>`;
}

// ---------- wiring ----------
export function initWaning(books) {
  const el = document.getElementById(EL);
  if (!window.Plotly) {
    el.querySelector('.chart-status').textContent = "The chart library didn't load. Try refreshing.";
    return;
  }

  let filterKey = 'all';
  let narrow = el.clientWidth < 600;

  const render = () => {
    const rows = summarize(books, filterKey);
    const { data, layout } = buildFigure(rows, narrow);
    Plotly.react(el, data, layout, { displayModeBar: false, responsive: true });
    renderTable(rows);
    document.getElementById('waning-sub').textContent =
      `${FILTERS[filterKey].label}, ${YEAR_START} to ${YEAR_END}`;
  };

  el.innerHTML = '';
  render();

  // Genre toggle
  document.querySelectorAll('#waning-card .segmented button').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.genre === filterKey) return;
      filterKey = btn.dataset.genre;
      btn.parentElement.querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      render();
    });
  });

  // Swap to short labels / sparser ticks when the card crosses the mobile breakpoint.
  // Plotly's responsive flag handles plain resizing; this only re-renders on a crossing.
  new ResizeObserver(() => {
    const next = el.clientWidth < 600;
    if (next !== narrow) { narrow = next; render(); }
  }).observe(el);
}
