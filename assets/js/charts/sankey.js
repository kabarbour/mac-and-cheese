// Word Connections (H2): one Sankey with a Slot 1 -> 2 / Slot 2 -> 3 toggle.
// All 3-prong titles, pairs used SANKEY_MIN+ times (set in build_data.py).
// Words are colored by their Semantics theme so the two sections share one key.
// Data: words.sankey[0|1] (links) and words.split (every title split into its
// 3 words), which the "used once" stats are counted from.

import { esc, fmt, theme, loadBooks } from '../data.js';
import { groupOf, ORDER, makeTip, anchor } from './semantics.js';

// Optional takeaway line under the chart title, one per view (null = none).
// `s` is that view's stats; numbers fill in from the data on every publish.
const VIEWS = [
  {
    label: 'Slot 1 → 2',
    from: 'slot 1', to: 'slot 2',
    takeaway: null,
  },
  {
    label: 'Slot 2 → 3',
    from: 'slot 2', to: 'slot 3',
    takeaway: (s) => `Blood mostly starts these pairs and Shadow mostly finishes them. ${s.topName} leads with ${s.top}.`,
  },
];

const colorOf = (g) => (g.key === 'Other' ? theme.inkMuted : g.color);

// How often each pairing repeats, counted over every fantasy title (not only the 3+ ones)
function pairStats(titles, links, i, total) {
  const counts = new Map();
  titles.forEach((t) => {
    const k = `${t[i]}|${t[i + 1]}`;
    counts.set(k, (counts.get(k) || 0) + 1);
  });
  const vals = [...counts.values()];
  const once = vals.filter((v) => v === 1).length;
  const top = links[0];
  return {
    titles: total,
    pairs: counts.size,
    once,
    oncePct: Math.round((once / counts.size) * 100),
    shown: links.length,
    top: top.value,
    topPct: Math.round((top.value / total) * 1000) / 10,
    topName: `${top.source} & ${top.target}`,
  };
}

function toGraph(links, themeOf) {
  const nodes = [];
  const index = new Map();
  const node = (word, side) => {
    const key = `${word}|${side}`;
    if (!index.has(key)) {
      index.set(key, nodes.length);
      nodes.push({ key, word, side, g: groupOf(themeOf.get(word)) });
    }
    return index.get(key);
  };
  return {
    nodes,
    links: links.map((l) => ({
      source: node(l.source, 'left'),
      target: node(l.target, 'right'),
      value: l.value,
      books: l.books,
    })),
  };
}

function drawSankey(host, links, view, themeOf, tip, rows) {
  const d3 = window.d3;
  const W = Math.max(300, Math.min(900, host.clientWidth));
  const narrow = W < 560;
  const graph = toGraph(links, themeOf);
  // Same height for both views (rows = most words on one side in either),
  // so flipping the toggle doesn't shove the text below up and down
  const H = Math.max(300, rows * (narrow ? 25 : 24));   // 24/row keeps the card inside one laptop screen
  const padX = narrow ? 2 : 4;

  host.innerHTML = '';
  const svg = d3.select(host).append('svg')
    .attr('viewBox', [0, 0, W, H]).attr('width', W).attr('height', H)
    .attr('role', 'img')
    .attr('aria-label', `Word pairings from ${view.from} to ${view.to}, most common first: ${links.slice(0, 5).map((l) => `${l.source} to ${l.target} (${l.value})`).join(', ')}`);

  const { nodes, links: L } = d3.sankey()
    .nodeId((d) => d.index)
    .nodeWidth(narrow ? 10 : 14)
    .nodePadding(9)
    .nodeSort((a, b) => b.value - a.value)
    .extent([[padX, 2], [W - padX, H - 2]])(graph);

  const linkSel = svg.append('g').attr('fill', 'none')
    .selectAll('path').data(L).join('path')
    .attr('class', 'wc-link')
    .attr('d', d3.sankeyLinkHorizontal())
    .attr('stroke', (d) => colorOf(d.source.g))
    .attr('stroke-width', (d) => Math.max(1.5, d.width));

  const nodeSel = svg.append('g').selectAll('g').data(nodes).join('g')
    .attr('class', 'wc-node')
    .attr('tabindex', 0)
    .attr('aria-label', (n) => `${n.word}, ${n.value} titles in these pairs`);
  nodeSel.append('rect')
    .attr('x', (d) => d.x0).attr('y', (d) => d.y0)
    .attr('width', (d) => d.x1 - d.x0).attr('height', (d) => Math.max(2, d.y1 - d.y0))
    .attr('rx', 3)
    .attr('fill', (d) => d.g.color)
    .classed('is-other', (d) => d.g.key === 'Other');
  const label = nodeSel.append('text')
    .attr('class', 'wc-lab')
    .attr('x', (d) => (d.side === 'left' ? d.x1 + 8 : d.x0 - 8))
    .attr('y', (d) => (d.y0 + d.y1) / 2)
    .attr('dy', '0.35em')
    .attr('text-anchor', (d) => (d.side === 'left' ? 'start' : 'end'))
    .attr('font-size', narrow ? 12 : 14);
  label.append('tspan').text((d) => d.word);
  label.append('tspan').attr('class', 'wc-n').attr('dx', 4).text((d) => d.value);

  // ----- highlight -----
  const touches = (l, n) => l.source === n || l.target === n;
  function focusNode(n) {
    linkSel.classed('dim', (l) => !touches(l, n)).classed('hot', (l) => touches(l, n));
    nodeSel.classed('dim', (m) => !(m === n || L.some((l) => touches(l, n) && touches(l, m))));
  }
  function focusLink(l) {
    linkSel.classed('dim', (x) => x !== l).classed('hot', (x) => x === l);
    nodeSel.classed('dim', (m) => m !== l.source && m !== l.target);
  }
  function reset() {
    linkSel.classed('dim', false).classed('hot', false);
    nodeSel.classed('dim', false);
  }

  const linkTip = (l) => `
    <strong style="--c:${colorOf(l.source.g)}">${esc(l.source.word)} → ${esc(l.target.word)}</strong>
    <div class="count">${l.value} titles</div>
    <ul class="wc-books">${l.books.map((b) => `<li>${esc(b.title)}<span>${esc(b.author)}</span></li>`).join('')}</ul>
    ${l.value > l.books.length ? `<em>Showing ${l.books.length} of ${l.value}</em>` : ''}`;
  const nodeTip = (n) => {
    const out = (n.side === 'left' ? n.sourceLinks : n.targetLinks)
      .slice().sort((a, b) => b.value - a.value)
      .map((l) => `<li><span>${esc(n.side === 'left' ? l.target.word : l.source.word)}</span><b>${l.value}</b></li>`).join('');
    return `<strong style="--c:${colorOf(n.g)}">${esc(n.word)}</strong>
      <div class="count">${n.side === 'left' ? `Leads into (${view.to})` : `Comes after (${view.from})`}</div>
      <ol>${out}</ol>`;
  };

  let pinned = null;   // click/tap a word to keep its links lit
  const restore = () => (pinned ? focusNode(pinned) : reset());

  linkSel
    .on('pointerenter', (e, l) => { focusLink(l); tip.show(e.clientX, e.clientY, linkTip(l)); })
    .on('pointermove', (e) => tip.move(e.clientX, e.clientY))
    .on('pointerleave', () => { tip.hide(); restore(); });

  nodeSel
    .on('pointerenter', (e, n) => { if (!pinned) focusNode(n); tip.show(e.clientX, e.clientY, nodeTip(n)); })
    .on('pointermove', (e) => tip.move(e.clientX, e.clientY))
    .on('pointerleave', () => { tip.hide(); restore(); })
    .on('focus', (e, n) => { focusNode(n); tip.show(...anchor(e.currentTarget), nodeTip(n)); })
    .on('blur', () => { tip.hide(); restore(); })
    .on('click', (e, n) => {
      pinned = pinned === n ? null : n;
      restore();
    })
    .on('keydown', (e, n) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pinned = pinned === n ? null : n; restore(); }
    });
}

function legendHtml(links, themeOf) {
  const seen = new Map();
  links.forEach((l) => [l.source, l.target].forEach((w) => {
    const g = groupOf(themeOf.get(w));
    seen.set(g.key, g);
  }));
  // Same fixed order as the Semantics legend
  return ORDER.filter((g) => seen.has(g.key)).map((g) => `<li style="--c:${g.color}">${esc(g.label)}</li>`).join('');
}

export async function initSankeys(words) {
  const card = document.getElementById('wc-card');
  const host = document.getElementById('wc-chart');
  if (!card || !host) return;
  if (!window.d3?.sankey) {
    host.querySelector('.chart-status').textContent = "The chart library didn't load. Try refreshing.";
    return;
  }

  const themeOf = new Map(words.semantics.map((r) => [r[0], r[1]]));
  // Percentages are out of every approved 3-prong title (books.json meta.count),
  // the same total the rest of the page quotes
  const total = await loadBooks().then((b) => b.meta.count).catch(() => words.split.length);
  const stats = [0, 1].map((i) => pairStats(words.split, words.sankey[i], i, total));
  const rows = Math.max(...words.sankey.flatMap((links) => ['source', 'target'].map((k) => new Set(links.map((l) => l[k])).size)));

  // Numbers in the body copy: <span data-wc="once-pct-1">, etc.
  const combos = new Map();
  words.split.forEach((t) => { const k = t.slice(0, 3).join('|'); combos.set(k, (combos.get(k) || 0) + 1); });
  const values = {
    titles: fmt.format(stats[0].titles),
    'top-1': stats[0].top,
    'top-pct-1': `${stats[0].topPct}%`,
    'once-pct-1': `${stats[0].oncePct}%`,
    'once-pct-2': `${stats[1].oncePct}%`,
    'repeat-combos': [...combos.values()].filter((v) => v > 1).length,
  };
  // Most common pair(s) per slot step, as "<em>Curse/Blood</em>, <em>Crown/Blood</em>"
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  [0, 1].forEach((i) => {
    const pairs = new Map();
    words.split.forEach((t) => { const k = `${cap(t[i])}/${cap(t[i + 1])}`; pairs.set(k, (pairs.get(k) || 0) + 1); });
    const max = Math.max(...pairs.values());
    values[`top-${i + 1}`] ??= max;
    values[`top-pairs-${i + 1}`] = [...pairs].filter(([, c]) => c === max).map(([k]) => `<em>${esc(k)}</em>`).join(', ');
  });
  document.querySelectorAll('[data-wc]').forEach((el) => {
    const v = values[el.dataset.wc];
    if (v == null) return;
    if (el.dataset.wc.startsWith('top-pairs')) el.innerHTML = v; else el.textContent = v;
  });

  const tip = makeTip();
  const buttons = card.querySelectorAll('.wc-toggle button');
  const sub = card.querySelector('.chart-sub');
  const big = card.querySelector('.wc-stat b');
  const legend = card.querySelector('.wc-legend');
  const foot = card.querySelector('.wc-foot');
  let view = 0;

  const render = () => {
    const s = stats[view];
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === view)));
    const line = VIEWS[view].takeaway?.(s);
    sub.textContent = line || '';
    sub.hidden = !line;
    big.textContent = `${s.oncePct}%`;
    legend.innerHTML = legendHtml(words.sankey[view], themeOf);
    foot.textContent = `All ${fmt.format(s.titles)} 3-prong titles. Showing the ${s.shown} pairings used 3+ times, out of ${fmt.format(s.pairs)}. Hover a band to see the books; tap a word to pin it.`;
    tip.hide();
    drawSankey(host, words.sankey[view], VIEWS[view], themeOf, tip, rows);
  };

  buttons.forEach((b, i) => b.addEventListener('click', () => {
    if (view === i) return;
    view = i;
    render();
  }));
  render();

  let lastW = host.clientWidth;
  new ResizeObserver(() => {
    if (Math.abs(host.clientWidth - lastW) < 8) return;
    lastW = host.clientWidth;
    render();
  }).observe(host);

  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.wc-link, .wc-node')) tip.hide(); });
}
