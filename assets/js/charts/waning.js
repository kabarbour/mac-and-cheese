// "Is it waning?" : 3-prong titles published per year, stacked Fantasy vs. every
// other genre. Non-fantasy genres are too thin to read on their own (at most 5 a
// year), so they share one "Other genres" band and the hover lists them.

import { theme, fmt, esc, alpha, genreColors, genreFallback } from '../data.js';

const EL = 'waning-chart';
const YEAR_START = 2000;
let YEAR_END = 2026;   // set from the data in init (year the data was published)
const PARTIAL_FROM = 2025;   // scraped March 2026, so 2025-26 are probably undercounted

// Context markers. x is fractional so KU (July 2014) sits between 2014 and 2015.
const EVENTS = [
  { x: 2014.5, label: 'Kindle Unlimited launches', short: 'KU', y: 0.99, anchor: 'right' },
  { x: 2015, label: 'ACOTAR', short: 'ACOTAR', y: 0.91, anchor: 'left' },
  { x: 2020, label: 'COVID lockdowns', short: 'COVID', y: 0.99, anchor: 'left' },
];

const FANTASY = genreColors.Fantasy;
const OTHER = genreFallback;

// ---------- data shaping ----------
function summarize(books) {
  const years = [];
  for (let y = YEAR_START; y <= YEAR_END; y++) {
    years.push({ year: y, count: 0, fantasy: 0, other: 0, otherGenres: {}, top: null });
  }

  for (const b of books) {
    if (b.year == null || b.year < YEAR_START || b.year > YEAR_END) continue;
    const row = years[b.year - YEAR_START];
    row.count += 1;
    if (b.genre === 'Fantasy') row.fantasy += 1;
    else {
      row.other += 1;
      const g = b.genre || 'Unlabeled';
      row.otherGenres[g] = (row.otherGenres[g] || 0) + 1;
    }
    if (!row.top || b.ratings > row.top.ratings) row.top = b;
  }
  return years;
}

const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);

// ---------- figure ----------
function buildFigure(rows, narrow) {
  const x = rows.map((r) => r.year);
  const yTotal = rows.map((r) => r.count);
  const yOther = rows.map((r) => r.other);
  const cut = PARTIAL_FROM - 1 - YEAR_START;   // index of last "trustworthy" year (2024)

  const peak = rows.reduce((a, b) => (b.count > a.count ? b : a));
  const yMax = Math.ceil((peak.count * 1.25) / 10) * 10;

  const muted = (t) => `<span style="color:${theme.inkMuted}">${t}</span>`;
  const hover = rows.map((r) => {
    if (!r.count) return `<b>${r.year}</b>: no titles`;
    // Genre breakdown, 3 per line so the label stays narrow enough for phones
    const parts = Object.entries(r.otherGenres)
      .sort((a, b) => b[1] - a[1])
      .map(([g, n]) => `${esc(g)} ${n}`);
    const lines = [];
    for (let i = 0; i < parts.length; i += narrow ? 2 : 3) lines.push(parts.slice(i, i + (narrow ? 2 : 3)).join(', '));
    const top = r.top
      ? `<br>Most rated: <i>${esc(r.top.title)}</i><br>${muted(`${esc(r.top.author)}, ${fmt.format(r.top.ratings)} ratings`)}`
      : '';
    const flag = r.year >= PARTIAL_FROM ? `<br>${muted('Likely undercounted')}` : '';
    return `<b>${r.year}</b>: ${r.count} title${r.count === 1 ? '' : 's'}`
      + `<br><span style="color:${FANTASY}">\u25A0</span> Fantasy ${r.fantasy} (${pct(r.fantasy, r.count)}%)`
      + `<br><span style="color:${OTHER}">\u25A0</span> Other genres ${r.other}`
      + lines.map((l) => `<br>&nbsp;&nbsp;&nbsp;${muted(l)}`).join('')
      + top + flag;
  });

  // Each band = one fill trace (no line) + a line split into solid (through 2024)
  // and dotted (partial years). Fantasy is drawn on top of Other, so Other sits on
  // the zero baseline where its small counts are easiest to read.
  const band = (y, color, fill, fillAlpha) => ([
    {
      x, y, type: 'scatter', mode: 'lines', line: { width: 0, color },
      fill, fillcolor: alpha(color, fillAlpha), hoverinfo: 'skip',
    },
    {
      x: x.slice(0, cut + 1), y: y.slice(0, cut + 1),
      type: 'scatter', mode: 'lines', line: { color, width: 2 }, hoverinfo: 'skip',
    },
    {
      x: x.slice(cut), y: y.slice(cut),
      type: 'scatter', mode: 'lines', line: { color, width: 2, dash: 'dot' }, hoverinfo: 'skip',
    },
  ]);

  const [otherFill, ...otherLines] = band(yOther, OTHER, 'tozeroy', 0.55);
  const [fantasyFill, ...fantasyLines] = band(yTotal, FANTASY, 'tonexty', 0.16);
  const data = [
    otherFill, fantasyFill,          // tonexty fills down to the trace just before it
    ...otherLines, ...fantasyLines,
    // One marker per year on the total carries the hover for the whole column
    {
      x, y: yTotal,
      type: 'scatter', mode: 'markers',
      marker: { size: narrow ? 5 : 7, color: FANTASY, line: { color: theme.surface, width: 2 } },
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
      text: `<b>Peak:</b> ${peak.count} in ${peak.year}${narrow ? '' : `, ${pct(peak.fantasy, peak.count)}% fantasy`}`,
      showarrow: true, arrowhead: 0, arrowwidth: 1, arrowcolor: theme.inkSoft,
      ax: narrow ? -50 : -110, ay: 26,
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
    hovermode: 'x',                              // hover anywhere in a year's column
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
        <td class="num">${r.fantasy}</td>
        <td class="num">${r.other}</td>
        <td>${r.top ? `<em>${esc(r.top.title)}</em>, ${esc(r.top.author)}` : ''}</td>
      </tr>`).join('');

  document.getElementById('waning-table').innerHTML = `
    <table class="data">
      <thead><tr><th>Year</th><th class="num">Titles</th><th class="num">Fantasy</th><th class="num">Other</th><th>Most rated that year</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
    <p class="caption">* Scraped March 2026, likely undercounted.</p>`;
}

// ---------- wiring ----------
export function initWaning(books, endYear) {
  if (endYear) YEAR_END = endYear;
  const el = document.getElementById(EL);
  if (!window.Plotly) {
    el.querySelector('.chart-status').textContent = "The chart library didn't load. Try refreshing.";
    return;
  }

  let narrow = el.clientWidth < 600;
  const rows = summarize(books);

  const render = () => {
    const { data, layout } = buildFigure(rows, narrow);
    Plotly.react(el, data, layout, { displayModeBar: false, responsive: true });
  };

  el.innerHTML = '';
  render();
  renderTable(rows);

  const legend = document.getElementById('waning-legend');
  legend.style.setProperty('--fantasy', FANTASY);
  legend.style.setProperty('--other', OTHER);

  // Swap to short labels / sparser ticks when the card crosses the mobile breakpoint.
  // Plotly's responsive flag handles plain resizing; this only re-renders on a crossing.
  new ResizeObserver(() => {
    const next = el.clientWidth < 600;
    if (next !== narrow) { narrow = next; render(); }
  }).observe(el);
}
