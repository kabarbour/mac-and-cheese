// Bubble timeline (H1): every 3-prong title by year, sized by Goodreads reviews,
// colored by genre. Ported from site/bubble_timeline_embed.html.
//
// What changed from the Streamlit embed:
// - Renders straight into the page (no iframe), so the height/scroll
//   postMessage plumbing is gone.
// - Data comes from data/books.json; annotation copy lives in bubble-notes.js.
// - Compact mode under 720px: smaller bubbles, shorter bands, no callouts
//   (they need ~200px of side room that a phone doesn't have).

import { theme, fmt, esc } from '../data.js';
import { HIGHLIGHTS, YEAR_NOTES } from './bubble-notes.js';

const YEAR_START = 2000;
const YEAR_END = 2026;
const GAP = 4;
const LINE_H = 17;

// Kaitlyn's original genre colors, in legend order.
const COLORS = {
  'Fantasy': '#C75B5B',
  'General Fiction': '#7B9E87',
  'Romance': '#E8A0B0',
  'Mystery': '#4A90A4',
  'Paranormal': '#9B7BB4',
  'Historical Romance': '#D4B483',
  'Dark Romance': '#8B5E3C',
};
const FALLBACK = '#aaaaaa';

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
    ? { compact, LPAD: 58, RPAD: 8, TPAD: 120, BPAD: 50, rMax: 62, bandScale: 0.62, yearFont: 15 }
    // rMax shrinks on mid-size screens so clusters leave room for side callouts
    : { compact, LPAD: 90, RPAD: 24, TPAD: 60, BPAD: 80, rMax: Math.max(80, Math.min(130, W * 0.105)), bandScale: 1, yearFont: 20 };
}

// Size-legend samples (reviews, label)
const SIZE_SAMPLES = [[1000, '1K'], [50000, '50K'], [200000, '200K']];

function bandBase(n) {
  if (!n) return 36;
  if (n < 8) return 130;
  if (n < 25) return 185;
  if (n < 55) return 245;
  if (n < 90) return 310;
  return 390;
}

export function initBubble(allBooks) {
  const host = document.getElementById('bubble-chart');
  if (!window.d3) {
    host.querySelector('.chart-status').textContent = "The chart library didn't load. Try refreshing.";
    return;
  }

  const books = allBooks.filter((b) => b.year != null && b.year >= YEAR_START && b.year <= YEAR_END);
  const maxRev = d3.max(books, (d) => d.reviews) || 1;

  host.innerHTML = '';
  const svgEl = d3.select(host).append('svg').attr('role', 'img')
    .attr('aria-label', 'Bubble timeline of 3-prong titles by year. Bubbles grow sharply after 2015 and are mostly Fantasy.');
  const tip = d3.select(host).append('div').attr('class', 'bubble-tip');

  // ---------- tooltip ----------
  function showTip(e, d) {
    tip.html(
      `<div class="tt">${esc(d.title)}</div>` +
      `<div class="ta">${esc(d.author)}</div>` +
      `<div class="tm">${esc(d.genre ?? 'Unknown')} · ${d.year}</div>` +
      `<div class="tm">${fmt.format(d.reviews)} reviews</div>`,
    ).style('opacity', 1);
    moveTip(e);
  }
  function moveTip(e) {
    // Keep the tip on screen: flip to the left of the cursor near the right edge
    const tw = tip.node().offsetWidth;
    const flip = e.clientX + 16 + tw > window.innerWidth - 8;
    tip.style('left', `${flip ? e.clientX - 16 - tw : e.clientX + 16}px`)
      .style('top', `${e.clientY - 12}px`);
  }
  function hideTip() { tip.style('opacity', 0); }

  // ---------- draw ----------
  function draw(W) {
    const L = layoutFor(W);
    const BUBBLE_W = W - L.LPAD - L.RPAD;
    const rScale = d3.scaleSqrt().domain([0, maxRev]).range([L.compact ? 3 : 5, L.rMax]);
    if (!L.compact) {
      const biggest = d3.max(SIZE_SAMPLES.filter(([r]) => r <= maxRev), ([r]) => rScale(r)) || 0;
      L.TPAD = Math.max(110, 2 * biggest + 56);
    }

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
      .attr('stroke', 'rgba(0,0,0,.08)');

    const allNodes = [];
    const circlesG = svg.append('g');

    for (let year = YEAR_START; year <= YEAR_END; year++) {
      const band = byYear.get(year) || [];
      const h = bandH[year];
      const cy = bandCY[year];
      const cx = L.LPAD + BUBBLE_W / 2;
      const has = band.length > 0;

      if (year > YEAR_START) {
        const sepY = cy - h / 2 - GAP / 2;
        svg.append('line')
          .attr('x1', L.LPAD).attr('y1', sepY).attr('x2', W - L.RPAD).attr('y2', sepY)
          .attr('stroke', 'rgba(0,0,0,.07)').attr('stroke-width', 0.5);
      }

      svg.append('text')
        .attr('x', L.LPAD - 10).attr('y', cy)
        .attr('dominant-baseline', 'middle').attr('text-anchor', 'end')
        .style('font-family', theme.serif)
        .style('font-size', has ? `${L.yearFont}px` : '12px')
        .style('font-weight', 700)
        .style('fill', has ? theme.accent : 'rgba(0,0,0,.12)')
        .text(year);

      if (!has) continue;

      svg.append('text')
        .attr('x', L.LPAD - 10).attr('y', cy + (L.compact ? 16 : 20))
        .attr('dominant-baseline', 'middle').attr('text-anchor', 'end')
        .style('font-family', theme.sans).style('font-size', '11px')
        .style('fill', 'rgba(28,25,23,.4)')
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

    const hl = (d) => !!HIGHLIGHTS[d.title];
    circlesG.selectAll('circle')
      .data(allNodes)
      .join('circle')
      .attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => d.r)
      .attr('fill', (d) => COLORS[d.genre] || FALLBACK)
      .attr('opacity', (d) => (hl(d) ? 1 : 0.72))
      .attr('stroke', (d) => (hl(d) ? '#fff' : 'none'))
      .attr('stroke-width', (d) => (hl(d) ? 1.5 : 0))
      .style('cursor', 'pointer')
      .on('pointerenter', function (e, d) {
        d3.select(this).attr('opacity', 1).attr('stroke', '#fff').attr('stroke-width', 1.5);
        showTip(e, d);
      })
      .on('pointermove', moveTip)
      .on('pointerleave', function (e, d) {
        d3.select(this)
          .attr('opacity', hl(d) ? 1 : 0.72)
          .attr('stroke', hl(d) ? '#fff' : 'none')
          .attr('stroke-width', hl(d) ? 1.5 : 0);
        hideTip();
      });

    if (!L.compact) drawAnnotations(svg, allNodes, bandCY, W, L, BUBBLE_W);
    drawLegends(svg, allNodes, rScale, maxRev, L);

    svg.append('text')
      .attr('x', L.LPAD + BUBBLE_W / 2).attr('y', TOTAL_H - 24)
      .attr('text-anchor', 'middle')
      .style('font-family', theme.sans).style('font-size', '10px')
      .style('fill', 'rgba(28,25,23,.4)')
      .text(`3-prong titles in the dataset, ${YEAR_START}–${YEAR_END} · ${L.compact ? 'tap' : 'hover'} any circle for details`);
  }

  // ---------- resize ----------
  let lastW = 0;
  let timer;
  const render = () => {
    const W = Math.round(host.clientWidth);
    if (!W || W === lastW) return;
    lastW = W;
    draw(W);
  };
  render();
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(render, 150); }).observe(host);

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
  const ink = '#1c1917';
  const labelGroups = [];
  // Cream halo behind label text so it stays readable where it crosses a bubble
  const halo = (t) => t.attr('stroke', theme.bg).attr('stroke-width', 4)
    .attr('stroke-linejoin', 'round').style('paint-order', 'stroke');

  for (const { n, lines, tipX, anchor, edgeX, labelY } of placements) {
    const textX = anchor === 'start' ? tipX + 5 : tipX - 5;
    const offsetY = -((lines.length - 1) * LINE_H) / 2;
    const path = Math.abs(labelY - n.y) > 4
      ? `M${edgeX},${n.y} L${tipX},${n.y} L${tipX},${labelY}`
      : `M${edgeX},${n.y} L${tipX},${n.y}`;
    g.append('path').attr('d', path)
      .attr('stroke', ink).attr('stroke-width', 0.7).attr('fill', 'none')
      .attr('stroke-dasharray', '2.5,2.5').attr('opacity', 0.45);
    g.append('circle').attr('cx', edgeX).attr('cy', n.y).attr('r', 2)
      .attr('fill', ink).attr('opacity', 0.42);
    const tg = g.append('g');
    labelGroups.push(tg);
    lines.forEach((ln, i) => {
      halo(tg.append('text'))
        .attr('x', textX).attr('y', labelY + offsetY + i * LINE_H)
        .attr('dominant-baseline', 'middle').attr('text-anchor', anchor)
        .style('font-family', theme.sans)
        .style('font-size', i === 0 ? '14px' : '13px')
        .style('font-weight', i === 0 ? 500 : 400)
        .style('fill', ink).style('opacity', i === 0 ? 0.85 : 0.65)
        .text(ln);
    });
  }

  // Year notes go opposite any book callout that year
  const bookSide = new Map(placements.map((p) => [p.n.year, p.side]));
  for (const [yearStr, label] of Object.entries(YEAR_NOTES)) {
    const year = +yearStr;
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
      .attr('stroke', '#5a3a30').attr('stroke-width', 1.5).attr('opacity', 0.7);
    g.append('line').attr('x1', edgeX).attr('y1', cy - 7).attr('x2', edgeX).attr('y2', cy + 7)
      .attr('stroke', '#5a3a30').attr('stroke-width', 1.5).attr('opacity', 0.7);
    const tg = g.append('g');
    labelGroups.push(tg);
    lines.forEach((ln, i) => {
      halo(tg.append('text'))
        .attr('x', textX).attr('y', cy + offsetY + i * LINE_H)
        .attr('dominant-baseline', 'middle').attr('text-anchor', anchor)
        .style('font-family', theme.sans).style('font-size', '15px')
        .style('fill', '#2a1a14').style('opacity', 0.9)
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

// ---------- legends ----------
function drawLegends(svg, allNodes, rScale, maxRev, L) {
  const present = Object.entries(COLORS).filter(([g]) => allNodes.some((n) => n.genre === g));
  const cols = L.compact ? 2 : 2;
  const colW = L.compact ? 128 : 155;
  const x0 = L.compact ? 12 : L.LPAD + 14;
  const legG = svg.append('g').attr('transform', `translate(${x0},14)`);

  const cap = (sel, t) => sel.style('font-family', theme.sans).style('font-size', '8.5px')
    .style('font-weight', 500).style('fill', 'rgba(28,25,23,.45)').style('letter-spacing', '.1em').text(t);

  cap(legG.append('text'), 'GENRE');
  present.forEach(([genre, color], i) => {
    const rx = (i % cols) * colW;
    const ry = 14 + Math.floor(i / cols) * 17;
    legG.append('circle').attr('cx', rx + 5).attr('cy', ry).attr('r', 4.5).attr('fill', color).attr('opacity', 0.85);
    legG.append('text').attr('x', rx + 14).attr('y', ry + 4)
      .style('font-family', theme.sans).style('font-size', '10px').style('fill', 'rgba(28,25,23,.7)')
      .text(genre);
  });

  if (L.compact) return;   // size legend doesn't fit above the first band on phones

  // Size legend: circles sit on a shared baseline to the right of the genre list
  const sx0 = x0 + cols * colW + 30;
  const baseline = L.TPAD - 30;
  cap(svg.append('text').attr('x', sx0).attr('y', 14), 'CIRCLE SIZE = TOTAL REVIEWS');
  let sx = sx0;
  for (const [rev, lbl] of SIZE_SAMPLES) {
    if (rev > maxRev) continue;
    const r = rScale(rev);
    sx += r;
    svg.append('circle').attr('cx', sx).attr('cy', baseline - r).attr('r', r)
      .attr('fill', 'none').attr('stroke', 'rgba(28,25,23,.32)').attr('stroke-width', 0.8);
    svg.append('text').attr('x', sx).attr('y', baseline + 12).attr('text-anchor', 'middle')
      .style('font-family', theme.sans).style('font-size', '9px').style('fill', 'rgba(28,25,23,.5)')
      .text(lbl);
    sx += r + 14;
  }
}
