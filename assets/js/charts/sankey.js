// Word-connection Sankeys (H2): slot 1 -> 2 and slot 2 -> 3, fantasy titles,
// pairs with 3+ titles. Ported from site/sankey_template_embed.html (d3-sankey).

import { esc } from '../data.js';

// Draw at the container's real pixel width (min 600) so labels stay at 13px.
// On phones the chart scrolls sideways instead of shrinking the text to ~5px.
const MIN_W = 600;

// Left nodes: dusty rose family. Right nodes: warm taupe family. (Kaitlyn's originals)
const LEFT = ['#c17b74', '#b5534a', '#d4956b', '#c98a6a', '#bf7068', '#d4a896', '#a8604e', '#c9907a', '#bf6860', '#d4c0a0'];
const RIGHT = ['#8c6b5a', '#7a5a4a', '#a07860', '#967060', '#8a6050', '#b09080', '#6a4a3a', '#906858', '#a08070', '#c0a888'];

function toGraph(links) {
  const nodes = [];
  const index = new Map();
  const node = (word, side) => {
    const key = `${word}|${side}`;
    if (!index.has(key)) {
      index.set(key, nodes.length);
      nodes.push({ key, word, side });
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

function drawSankey(host, links, tip) {
  const W = Math.max(MIN_W, Math.min(960, host.clientWidth));
  const H = Math.round(Math.max(380, W * 0.5));
  const svg = d3.select(host).append('svg')
    .attr('viewBox', [0, 0, W, H])
    .style('width', `${W}px`)
    .attr('role', 'img')
    .attr('aria-label', `Sankey diagram of the most common word pairings: ${links.slice(0, 4).map((l) => `${l.source} to ${l.target} (${l.value})`).join(', ')}`);

  const { nodes, links: L } = d3.sankey()
    .nodeId((d) => d.index)
    .nodeWidth(16)
    .nodePadding(12)
    .extent([[1, 1], [W - 1, H - 6]])(toGraph(links));

  // Colors by order of appearance on each side, same as the original
  let li = 0;
  let ri = 0;
  nodes.forEach((n) => { n.color = n.side === 'left' ? LEFT[li++ % LEFT.length] : RIGHT[ri++ % RIGHT.length]; });

  const linkSel = svg.append('g').attr('fill', 'none')
    .selectAll('path').data(L).join('path')
    .attr('class', 'sk-link')
    .attr('d', d3.sankeyLinkHorizontal())
    .attr('stroke', (d) => d.source.color)
    .attr('stroke-width', (d) => Math.max(1, d.width));

  const nodeSel = svg.append('g').selectAll('g').data(nodes).join('g').attr('class', 'sk-node');
  nodeSel.append('rect')
    .attr('x', (d) => d.x0).attr('y', (d) => d.y0)
    .attr('width', (d) => d.x1 - d.x0).attr('height', (d) => d.y1 - d.y0)
    .attr('rx', 3).attr('fill', (d) => d.color);
  nodeSel.append('text')
    .attr('x', (d) => (d.side === 'left' ? d.x1 + 14 : d.x0 - 14))
    .attr('y', (d) => (d.y0 + d.y1) / 2)
    .attr('dy', '0.35em')
    .attr('text-anchor', (d) => (d.side === 'left' ? 'start' : 'end'))
    .text((d) => `${d.word} (${d.value})`);

  // ----- highlight helpers -----
  const touches = (l, n) => l.source === n || l.target === n;
  function focusNode(n) {
    linkSel.style('stroke-opacity', (l) => (touches(l, n) ? 0.65 : 0.08));
    nodeSel.style('opacity', (m) => (m === n || L.some((l) => touches(l, n) && touches(l, m)) ? 1 : 0.3));
  }
  function focusLink(l) {
    linkSel.style('stroke-opacity', (x) => (x === l ? 0.65 : 0.08));
    nodeSel.style('opacity', (m) => (m === l.source || m === l.target ? 1 : 0.3));
  }
  function reset() {
    linkSel.style('stroke-opacity', null);
    nodeSel.style('opacity', null);
  }

  let pinned = null;   // click a node to keep its links highlighted

  linkSel
    .on('pointerenter', (e, l) => {
      focusLink(l);
      tip.show(e, `
        <strong>${esc(l.source.word)} → ${esc(l.target.word)}</strong>
        <div class="count">${l.value} titles</div>
        ${l.books.map((b) => `<div class="book">${esc(b.title)}<span>${esc(b.author)}</span></div>`).join('')}
        ${l.value > l.books.length ? `<em>Showing ${l.books.length} of ${l.value}</em>` : ''}`);
    })
    .on('pointermove', (e) => tip.move(e))
    .on('pointerleave', () => { tip.hide(); if (pinned) focusNode(pinned); else reset(); });

  nodeSel
    .on('pointerenter', (e, n) => { if (!pinned) focusNode(n); })
    .on('pointerleave', () => { if (!pinned) reset(); })
    .on('click', (e, n) => {
      pinned = pinned === n ? null : n;
      if (pinned) focusNode(n); else reset();
    });
}

// One shared tooltip for both charts, clamped to the viewport
function makeTip() {
  const el = document.createElement('div');
  el.className = 'sk-tip';
  document.body.appendChild(el);
  const move = (e) => {
    const { offsetWidth: tw, offsetHeight: th } = el;
    let x = e.clientX + 14;
    let y = e.clientY + 14;
    if (x + tw > innerWidth - 8) x = e.clientX - tw - 14;
    if (y + th > innerHeight - 8) y = Math.max(8, e.clientY - th - 14);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  };
  return {
    show(e, html) { el.innerHTML = html; el.style.display = 'block'; move(e); },
    move,
    hide() { el.style.display = 'none'; },
  };
}

export function initSankeys(words) {
  const hosts = [document.getElementById('sankey-1'), document.getElementById('sankey-2')];
  if (!window.d3?.sankey) {
    hosts.forEach((h) => { h.querySelector('.chart-status').textContent = "The chart library didn't load. Try refreshing."; });
    return;
  }
  const tip = makeTip();
  hosts.forEach((host, i) => {
    host.innerHTML = '';
    drawSankey(host, words.sankey[i], tip);
  });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.sk-link')) tip.hide(); });
}
