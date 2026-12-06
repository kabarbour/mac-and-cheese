// Bubble timeline (H1): every 3-prong title by year, sized by Goodreads reviews,
// colored by genre. Ported from site/bubble_timeline_embed.html.
//
// What changed from the Streamlit embed:
// - Renders straight into the page (no iframe), so the height/scroll
//   postMessage plumbing is gone.
// - Data comes from data/books.json; annotation copy lives in bubble-notes.js.
// - Compact mode under 720px: smaller bubbles, shorter bands, no callouts
//   (they need ~200px of side room that a phone doesn't have).
// - Roulette Pop styling, shared with the Semantics / Word Connections cards:
//   .chart-card shell, HTML legend (.sem-legend), white sticker tooltip
//   (.sem-tip), ink outlines. All colors and fonts come from data.js tokens.

import { theme, fmt, esc, alpha, popGenreColors, genreFallback } from '../data.js';
import { CARD, HIGHLIGHTS, YEAR_NOTES } from './bubble-notes.js';

const YEAR_START = 2000;
let YEAR_END = 2026;   // set from the data in init (year the data was published)
const GAP = 4;
const LINE_H = 17;

// Lighter "pop" genre palette (--pop-* in style.css, colorblind-checked on all pairs).
const COLORS = popGenreColors;
const FALLBACK = genreFallback;

// Seeded PRNG so the layout is identical on every load and every browser
function makeLCG(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function layoutFor(W) {
  const compact = W < 720;
  return compact
    ? { compact, LPAD: 62, RPAD: 4, TPAD: 12, BPAD: 12, rMax: 62, bandScale: 0.62, yearFont: 15 }
    // rMax shrinks on mid-size screens so clusters leave room for side callouts
    : { compact, LPAD: 84, RPAD: 8, TPAD: 16, BPAD: 16, rMax: Math.max(80, Math.min(130, W * 0.105)), bandScale: 1, yearFont: 20 };
}

// Size-legend samples (reviews, label)
const SIZE_SAMPLES = [[1000, '1K'], [50000, '50K'], [200000, '200K']];

// Bubble look. The pop colors are light, so every bubble carries a thin ink outline
// (that's what separates yellow/lime from the white card); called-out and hovered
// bubbles get a heavier one.
const FILL_OPACITY = 1;
const ringOn = (sel, w) => sel.attr('fill-opacity', 1).attr('stroke', theme.ink).attr('stroke-width', w);

function bandBase(n) {
  if (!n) return 36;
  if (n < 8) return 130;
  if (n < 25) return 185;
  if (n < 55) return 245;
  if (n < 90) return 310;
  return 390;
}

// {start} / {end}: the chart's year range. {count} / {others}: titles in that note's
// year (all of them / all but one). Lets the note copy keep up with new data.
let countByYear = new Map();
function fillTokens(text, year) {
  const n = countByYear.get(year) || 0;
  return text.replace(/\{(start|end|count|others)\}/g, (_, k) => (
    { start: YEAR_START, end: YEAR_END, count: n, others: Math.max(0, n - 1) }[k]
  ));
}

export function initBubble(allBooks, endYear) {
  if (endYear) YEAR_END = endYear;
  const host = document.getElementById('bubble-chart');
  if (!window.d3) {
    host.querySelector('.chart-status').textContent = "The chart library didn't load. Try refreshing.";
    return;
  }

  const books = allBooks.filter((b) => b.year != null && b.year >= YEAR_START && b.year <= YEAR_END);
  const maxRev = d3.max(books, (d) => d.reviews) || 1;
  countByYear = d3.rollup(books, (v) => v.length, (d) => d.year);

  // Card shell is built here (not in index.html) so the chart owns its own markup.
  host.innerHTML = '';
  host.classList.add('chart-card', 'bubble-card');
  const root = d3.select(host);
  const head = root.append('div').attr('class', 'chart-head');
  const headText = head.append('div').attr('class', 'bubble-head-text');
  headText.append('p').attr('class', 'chart-title').text(CARD.title);
  headText.append('p').attr('class', 'chart-sub').text(CARD.sub);
  const sizeKey = head.append('div').attr('class', 'bubble-size-key').attr('aria-hidden', 'true');

  // Genre legend: same swatch list as the Semantics charts, with counts
  const counts = d3.rollup(books, (v) => v.length, (d) => d.genre);
  root.append('ul').attr('class', 'sem-legend bubble-legend').attr('aria-label', 'Genres')
    .selectAll('li')
    .data(Object.entries(COLORS).filter(([g]) => counts.has(g)))
    .join('li')
    .style('--c', ([, c]) => c)
    .html(([g]) => `${esc(g)} <span class="bubble-legend-n">${fmt.format(counts.get(g))}</span>`);

  const plot = root.append('div').attr('class', 'bubble-plot');
  const svgEl = plot.append('svg').attr('class', 'bubble-svg').attr('role', 'img')
    .attr('aria-label', 'Bubble timeline of 3-prong titles by year. Bubbles grow sharply after 2015 and are mostly Fantasy.');
  const foot = root.append('p').attr('class', 'chart-foot bubble-foot');
  const tip = root.append('div').attr('class', 'sem-tip bubble-tip').attr('role', 'tooltip');

  // ---------- tooltip ----------
  function showTip(e, d) {
    const color = COLORS[d.genre] || FALLBACK;
    tip.html(
      `<strong style="--c:${color}">${esc(d.title)}</strong>` +
      `<div class="count">${esc(d.author)}</div>` +
      `<div class="bubble-tip-n"><b>${fmt.format(d.reviews)}</b> reviews</div>` +
      `<em>${esc(d.genre ?? 'Unknown')} · ${d.year}</em>`,
    ).style('display', 'block');
    moveTip(e);
  }
  function moveTip(e) {
    // Keep the tip on screen: flip to the left of the cursor near the right edge
    const tw = tip.node().offsetWidth;
    const flip = e.clientX + 16 + tw > window.innerWidth - 8;
    tip.style('left', `${Math.max(8, flip ? e.clientX - 16 - tw : e.clientX + 16)}px`)
      .style('top', `${e.clientY - 12}px`);
  }
  function hideTip() { tip.style('display', 'none'); }

  // ---------- draw ----------
  function draw(W) {
    const L = layoutFor(W);
    const BUBBLE_W = W - L.LPAD - L.RPAD;
    const rScale = d3.scaleSqrt().domain([0, maxRev]).range([L.compact ? 3 : 5, L.rMax]);

    const byYear = new Map();
    for (const b of books) {
      if (!byYear.has(b.year)) byYear.set(b.year, []);
      byYear.get(b.year).push({ ...b, r: rScale(b.reviews) });
    }

    // Band heights + centers
    const bandH = {};
    const bandCY = {};
    let cumY = L.TPAD;
    for (let y = YEAR_START; y <= YEAR_END; y++) {
      const n = (byYear.get(y) || []).length;
      const h = n ? Math.round(bandBase(n) * L.bandScale) : (L.compact ? 26 : 36);
      bandH[y] = h;
      bandCY[y] = cumY + h / 2;
      cumY += h + GAP;
    }
    const TOTAL_H = cumY + L.BPAD;

    const svg = svgEl.attr('width', W).attr('height', TOTAL_H).attr('viewBox', `0 0 ${W} ${TOTAL_H}`);
    svg.selectAll('*').remove();

    svg.append('line')
      .attr('x1', L.LPAD).attr('y1', L.TPAD - 10)
      .attr('x2', L.LPAD).attr('y2', TOTAL_H - L.BPAD + 10)
      .attr('stroke', alpha(theme.ink, .18)).attr('stroke-width', 1.5);

    const allNodes = [];
    const gridG = svg.append('g');      // band separators sit under the bubbles
    const circlesG = svg.append('g');

    for (let year = YEAR_START; year <= YEAR_END; year++) {
      const band = byYear.get(year) || [];
      const h = bandH[year];
      const cy = bandCY[year];
      const cx = L.LPAD + BUBBLE_W / 2;
      const has = band.length > 0;

      if (year > YEAR_START) {
        const sepY = cy - h / 2 - GAP / 2;
        gridG.append('line')
          .attr('x1', L.LPAD).attr('y1', sepY).attr('x2', W - L.RPAD).attr('y2', sepY)
          .attr('stroke', theme.grid).attr('stroke-width', 1);
      }

      svg.append('text')
        .attr('x', L.LPAD - 10).attr('y', cy)
        .attr('dominant-baseline', 'middle').attr('text-anchor', 'end')
        .style('font-family', theme.display)
        .style('font-size', has ? `${L.yearFont}px` : '12px')
        .style('font-weight', 800)
        .style('letter-spacing', '-0.02em')
        .style('fill', has ? theme.ink : alpha(theme.ink, .2))
        .text(year);

      if (!has) continue;

      svg.append('text')
        .attr('x', L.LPAD - 10).attr('y', cy + (L.compact ? 16 : 20))
        .attr('dominant-baseline', 'middle').attr('text-anchor', 'end')
        .style('font-family', theme.sans).style('font-size', '11px')
        .style('fill', theme.inkMuted)
        .text(`${band.length} book${band.length === 1 ? '' : 's'}`);

      const rng = makeLCG(year * 37 + 13);
      const nodes = band.map((b) => ({
        ...b,
        x: cx + (rng() - 0.5) * 90,
        y: cy + (rng() - 0.5) * (h * 0.35),
      }));

      // Run the force layout synchronously: it's a static picture, not an animation
      const sim = d3.forceSimulation(nodes)
        .force('x', d3.forceX(cx).strength(0.055))
        .force('y', d3.forceY(cy).strength(0.3))
        .force('collide', d3.forceCollide((d) => d.r + 1.4).iterations(5))
        .stop();
      for (let i = 0; i < 600; i++) sim.tick();

      nodes.forEach((n) => {
        n.x = Math.max(L.LPAD + n.r + 2, Math.min(W - L.RPAD - n.r - 2, n.x));
        n.y = Math.max(cy - h / 2 + n.r + 2, Math.min(cy + h / 2 - n.r - 2, n.y));
      });
      allNodes.push(...nodes);
    }

    // Outline called-out books, but only where the callouts are drawn (not on phones)
    const hl = (d) => !L.compact && !!HIGHLIGHTS[d.title];
    const rest = (sel) => sel
      .attr('fill-opacity', (d) => (hl(d) ? 1 : FILL_OPACITY))
      .attr('stroke', theme.ink)
      .attr('stroke-width', (d) => (hl(d) ? 2.25 : 1));
    circlesG.selectAll('circle')
      .data(allNodes)
      .join('circle')
      .attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => d.r)
      .attr('fill', (d) => COLORS[d.genre] || FALLBACK)
      .call(rest)
      .style('cursor', 'pointer')
      .on('pointerenter', function (e, d) {
        d3.select(this).raise().call(ringOn, 3);
        showTip(e, d);
      })
      .on('pointermove', moveTip)
      .on('click', (e, d) => showTip(e, d))   // touch: a tap may not send pointerenter
      .on('pointerleave', function () {
        d3.select(this).call(rest);
        hideTip();
      });

    if (!L.compact) drawAnnotations(svg, allNodes, bandCY, W, L, BUBBLE_W);
    // Desktop: the key floats in the empty top-right of the plot (the early years
    // are sparse and centered). Phone: no spare room there, so it joins the header.
    (L.compact ? head : plot).node().appendChild(sizeKey.node());
    drawSizeKey(sizeKey, rScale, maxRev, L);
    foot.text(`${fillTokens(CARD.foot)} ${L.compact ? 'Tap' : 'Hover'} any circle for details.`);
  }

  // ---------- resize ----------
  let lastW = 0;
  let timer;
  const render = () => {
    const W = Math.round(plot.node().clientWidth);
    if (!W || W === lastW) return;
    lastW = W;
    draw(W);
  };
  render();
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(render, 150); }).observe(plot.node());

  // Touch: tapping empty space hides a lingering tooltip
  document.addEventListener('pointerdown', (e) => {
    if (e.target.tagName !== 'circle') hideTip();
  });
}

// ---------- callouts (book + year notes) ----------
function drawAnnotations(svg, allNodes, bandCY, W, L, BUBBLE_W) {
  const nodesByYear = d3.group(allNodes, (d) => d.year);

  const placements = [];
  for (const [title, label] of Object.entries(HIGHLIGHTS)) {
    const n = allNodes.find((d) => d.title === title);
    if (!n) continue;
    const yn = nodesByYear.get(n.year) || [n];
    const rightEdge = d3.max(yn, (d) => d.x + d.r);
    const leftEdge = d3.min(yn, (d) => d.x - d.r);
    const right = W - L.RPAD - rightEdge >= leftEdge - L.LPAD;
    placements.push({
      n,
      lines: label.split('\n'),
      side: right ? 'right' : 'left',
      tipX: right ? rightEdge + 18 : leftEdge - 18,
      anchor: right ? 'start' : 'end',
      edgeX: right ? n.x + n.r + 4 : n.x - n.r - 4,
      labelY: n.y,
    });
  }

  // De-collide labels sharing a year + side
  const labelH = LINE_H * 2 + 10;
  for (const grp of d3.group(placements, (p) => `${p.n.year}-${p.side}`).values()) {
    if (grp.length < 2) continue;
    grp.sort((a, b) => a.n.y - b.n.y);
    for (let iter = 0; iter < 30; iter++) {
      let moved = false;
      for (let i = 1; i < grp.length; i++) {
        const gap = grp[i].labelY - grp[i - 1].labelY;
        if (gap < labelH) {
          const push = (labelH - gap) / 2;
          grp[i - 1].labelY -= push;
          grp[i].labelY += push;
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  const g = svg.append('g').attr('pointer-events', 'none');
  const ink = theme.ink;
  const labelGroups = [];
  // Card-colored halo behind label text so it stays readable where it crosses a bubble
  const halo = (t) => t.attr('stroke', theme.surface).attr('stroke-width', 4)
    .attr('stroke-linejoin', 'round').style('paint-order', 'stroke');

  for (const { n, lines, tipX, anchor, edgeX, labelY } of placements) {
    const textX = anchor === 'start' ? tipX + 5 : tipX - 5;
    const offsetY = -((lines.length - 1) * LINE_H) / 2;
    const path = Math.abs(labelY - n.y) > 4
      ? `M${edgeX},${n.y} L${tipX},${n.y} L${tipX},${labelY}`
      : `M${edgeX},${n.y} L${tipX},${n.y}`;
    g.append('path').attr('d', path)
      .attr('stroke', ink).attr('stroke-width', 0.7).attr('fill', 'none')
      .attr('stroke-dasharray', '2.5,2.5').attr('opacity', 0.55);
    g.append('circle').attr('cx', edgeX).attr('cy', n.y).attr('r', 2.5)
      .attr('fill', ink);
    const tg = g.append('g');
    labelGroups.push(tg);
    lines.forEach((ln, i) => {
      halo(tg.append('text'))
        .attr('x', textX).attr('y', labelY + offsetY + i * LINE_H)
        .attr('dominant-baseline', 'middle').attr('text-anchor', anchor)
        .style('font-family', i === 0 ? theme.display : theme.sans)
        .style('font-size', i === 0 ? '14.5px' : '13px')
        .style('font-weight', i === 0 ? 700 : 400)
        .style('letter-spacing', i === 0 ? '-0.01em' : null)
        .style('fill', i === 0 ? ink : theme.inkSoft)
        .text(ln);
    });
  }

  // Year notes go opposite any book callout that year
  const bookSide = new Map(placements.map((p) => [p.n.year, p.side]));
  for (const [yearStr, note] of Object.entries(YEAR_NOTES)) {
    const year = +yearStr;
    const label = fillTokens(note, year);
    const cy = bandCY[year];
    if (cy === undefined) continue;
    const yn = nodesByYear.get(year) || [];
    const rightEdge = yn.length ? d3.max(yn, (d) => d.x + d.r) : L.LPAD + BUBBLE_W * 0.75;
    const leftEdge = yn.length ? d3.min(yn, (d) => d.x - d.r) : L.LPAD + BUBBLE_W * 0.25;
    const taken = bookSide.get(year);
    const right = taken ? taken === 'left' : W - L.RPAD - rightEdge >= leftEdge - L.LPAD;
    const edgeX = right ? rightEdge + 2 : leftEdge - 2;
    const tipX = right ? rightEdge + 18 : leftEdge - 18;
    const anchor = right ? 'start' : 'end';
    const textX = right ? tipX + 5 : tipX - 5;
    const lines = label.split('\n');
    const offsetY = -((lines.length - 1) * LINE_H) / 2;

    g.append('line').attr('x1', edgeX).attr('y1', cy).attr('x2', tipX).attr('y2', cy)
      .attr('stroke', theme.ink).attr('stroke-width', 1.5);
    g.append('line').attr('x1', edgeX).attr('y1', cy - 8).attr('x2', edgeX).attr('y2', cy + 8)
      .attr('stroke', theme.ink).attr('stroke-width', 2).attr('stroke-linecap', 'round');
    const tg = g.append('g');
    labelGroups.push(tg);
    lines.forEach((ln, i) => {
      halo(tg.append('text'))
        .attr('x', textX).attr('y', cy + offsetY + i * LINE_H)
        .attr('dominant-baseline', 'middle').attr('text-anchor', anchor)
        .style('font-family', theme.sans).style('font-size', '14.5px')
        .style('font-weight', i === 0 ? 700 : 400)
        .style('fill', i === 0 ? theme.ink : theme.inkSoft)
        .text(ln);
    });
  }

  // Nudge any label that runs past the year column or the right edge back inside
  const minX = L.LPAD + 6;
  const maxX = W - 4;
  for (const tg of labelGroups) {
    const bb = tg.node().getBBox();
    let dx = 0;
    if (bb.x < minX) dx = minX - bb.x;
    else if (bb.x + bb.width > maxX) dx = maxX - (bb.x + bb.width);
    if (dx) tg.attr('transform', `translate(${dx},0)`);
  }
}

// ---------- size key (card header) ----------
// Drawn from the live rScale so the sample circles match the bubbles at every width.
function drawSizeKey(host, rScale, maxRev, L) {
  host.selectAll('*').remove();
  const samples = SIZE_SAMPLES.filter(([rev]) => rev <= maxRev);
  if (!samples.length) return;
  const rs = samples.map(([rev]) => rScale(rev));
  const gap = 10;
  const w = d3.sum(rs, (r) => 2 * r) + gap * (rs.length - 1) + 2;
  const h = 2 * d3.max(rs) + 18;
  host.append('span').attr('class', 'bubble-size-cap').text('Reviews');
  const svg = host.append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`);
  let x = 1;
  samples.forEach(([, lbl], i) => {
    const r = rs[i];
    x += r;
    svg.append('circle').attr('cx', x).attr('cy', h - 18 - r).attr('r', r)
      .attr('fill', theme.bgAlt).attr('stroke', theme.ink).attr('stroke-width', 1.25);
    svg.append('text').attr('x', x).attr('y', h - 3).attr('text-anchor', 'middle')
      .style('font', `700 ${L.compact ? 10 : 11}px ${theme.sans}`).style('fill', theme.inkMuted)
      .text(lbl);
    x += r + gap;
  });
}
