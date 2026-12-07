// Semantics: what kind of word goes in each slot (formula chart), and which words
// move between slots (word triangle). Data: words.semantics, one row per word:
// [word, theme, slot1, slot2, slot3] with all-genre counts, most used first.
// Theme tags come from scripts/themes.py (Kaitlyn's THEMES dict + a few extras).

import { catColors, theme, esc, fmt } from '../data.js';

// Seven colored themes, fixed order, one --cat-* token each. Everything else
// (Story, Creatures, People, untagged) folds into a gray "Other" so the palette
// never runs past seven hues.
const THEMES = [
  { key: 'Power/Royalty', label: 'Power & royalty', color: catColors[4] },     // violet
  { key: 'Nature/Elements', label: 'Nature & elements', color: catColors[1] }, // teal
  { key: 'War/Conflict', label: 'War & conflict', color: catColors[0] },       // crimson
  { key: 'Darkness/Shadow', label: 'Darkness & shadow', color: catColors[3] }, // indigo
  { key: 'Light/Celestial', label: 'Light & sky', color: catColors[5] },       // gold
  { key: 'Abstract/Emotion', label: 'Feelings & ideas', color: catColors[2] }, // magenta
  { key: 'Places', label: 'Places', color: catColors[6] },                     // orange
];
export const OTHER = { key: 'Other', label: 'Other', color: '#d3cfe3' };
const byKey = Object.fromEntries(THEMES.map((t) => [t.key, t]));
export const groupOf = (themeKey) => byKey[themeKey] ?? OTHER;
export const ORDER = [...THEMES, OTHER];

// Pick ink or white text for a fill, whichever has more contrast.
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export const textOn = (hex) => {
  const L = lum(hex);
  return (1.05 / (L + 0.05)) >= ((L + 0.05) / (lum(theme.ink) + 0.05)) ? '#fff' : theme.ink;
};

// One tooltip for both charts, clamped to the viewport.
export function makeTip() {
  const el = document.createElement('div');
  el.className = 'sem-tip';
  el.setAttribute('role', 'status');
  document.body.appendChild(el);
  const place = (x0, y0) => {
    const { offsetWidth: tw, offsetHeight: th } = el;
    let x = x0 + 14;
    let y = y0 + 14;
    if (x + tw > innerWidth - 8) x = Math.max(8, x0 - tw - 14);
    if (y + th > innerHeight - 8) y = Math.max(8, y0 - th - 14);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  };
  return {
    show(x, y, html) { el.innerHTML = html; el.style.display = 'block'; place(x, y); },
    move: place,
    hide() { el.style.display = 'none'; },
  };
}
// Keyboard focus has no pointer position: anchor the tip to the element's corner.
export const anchor = (node) => { const r = node.getBoundingClientRect(); return [r.right - 10, r.top + 4]; };

// ---------------------------------------------------------------------------
// 1A. Formula: "A [ ] of [ ] and [ ]" over a 100% column of themes per slot
// ---------------------------------------------------------------------------
function slotGroups(rows, slot) {
  const total = rows.reduce((s, r) => s + r[2 + slot], 0);
  const groups = ORDER.map((g) => ({ ...g, n: 0, words: [] }));
  const idx = Object.fromEntries(groups.map((g, i) => [g.key, i]));
  rows.forEach((r) => {
    const n = r[2 + slot];
    if (!n) return;
    const g = groups[idx[groupOf(r[1]).key]];
    g.n += n;
    g.words.push([r[0], n]);
  });
  groups.forEach((g) => {
    g.words.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    g.share = g.n / total;
  });
  // Biggest themes on top, Other always last
  const shown = groups.filter((g) => g.n > 0);
  shown.sort((a, b) => (a.key === 'Other') - (b.key === 'Other') || b.n - a.n);
  return { total, groups: shown };
}

function drawFormula(host, rows, tip) {
  const JOIN = ['A', 'of', 'and'];
  const slots = [0, 1, 2].map((i) => slotGroups(rows, i));

  // Default: the single most used word in each slot ("A Court of Blood and Shadow")
  const topWord = (i) => rows.filter((r) => r[2 + i] > 0).sort((a, b) => b[2 + i] - a[2 + i])[0];
  const picked = [0, 1, 2].map((i) => {
    const w = topWord(i);
    return { word: w[0], key: groupOf(w[1]).key };
  });

  host.innerHTML = `
    <p class="sem-headline" aria-live="polite">
      ${[0, 1, 2].map((i) => `
        <span class="sem-join">${JOIN[i]}</span>
        <span class="sem-bracket" data-slot="${i}"><span class="sem-word"></span></span>`).join('')}
    </p>
    <div class="sem-cols">
      ${slots.map((s, i) => `
        <div class="sem-col" data-slot="${i}">
          <p class="sem-col-head">Slot ${i + 1} <span>${fmt.format(s.total)} titles</span></p>
          <div class="sem-stack" role="group" aria-label="Slot ${i + 1} themes">
            ${s.groups.map((g) => {
              const pct = Math.round(g.share * 100);
              const top3 = g.words.slice(0, 3).map((w) => w[0]).join(', ');
              const fg = textOn(g.color);
              return `
                <button type="button" class="sem-seg${g.key === 'Other' ? ' is-other' : ''}" data-key="${esc(g.key)}"
                  style="flex-grow:${g.n}; background:${g.color}; color:${fg};"
                  aria-label="${esc(g.label)}: ${pct}% of slot ${i + 1}. Top words ${esc(top3)}">
                  <span class="sem-pct">${pct}%</span>
                  <span class="sem-name">${esc(g.label)}</span>
                  <span class="sem-ex">${esc(top3)}</span>
                </button>`;
            }).join('')}
          </div>
        </div>`).join('')}
    </div>`;

  const render = () => {
    picked.forEach((p, i) => {
      const g = groupOf(p.key);
      const br = host.querySelector(`.sem-bracket[data-slot="${i}"]`);
      br.querySelector('.sem-word').textContent = p.word;
      br.style.setProperty('--sem-c', g.key === 'Other' ? theme.inkMuted : g.color);
      host.querySelectorAll(`.sem-col[data-slot="${i}"] .sem-seg`).forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.key === p.key));
      });
    });
  };
  render();

  // Hide labels that don't fit their segment, after layout (and again on resize)
  // Drop the example words first, then the theme name, then everything.
  const over = (b) => b.scrollHeight > b.clientHeight + 1;
  const fit = () => host.querySelectorAll('.sem-seg').forEach((b) => {
    b.classList.remove('fit-1', 'fit-2', 'fit-0');
    if (over(b)) b.classList.add('fit-1');
    if (over(b)) b.classList.add('fit-2');
    if (over(b)) b.classList.add('fit-0');
  });
  fit();
  new ResizeObserver(fit).observe(host);

  const tipHtml = (i, key) => {
    const g = slots[i].groups.find((x) => x.key === key);
    const words = g.words.slice(0, 6).map(([w, n]) => `<li><span>${esc(w)}</span><b>${n}</b></li>`).join('');
    const more = g.words.length > 6 ? `<em>+ ${g.words.length - 6} more words</em>` : '';
    const note = key === 'Other' ? '<em>Story, creatures, people and untagged words</em>' : '';
    return `<strong style="--c:${g.key === 'Other' ? theme.inkMuted : g.color}">${esc(g.label)}</strong>
      <div class="count">${Math.round(g.share * 100)}% of slot ${i + 1} · ${g.n} of ${slots[i].total} titles</div>
      ${note}<ol>${words}</ol>${more}`;
  };

  host.querySelectorAll('.sem-col').forEach((col) => {
    const i = +col.dataset.slot;
    col.querySelectorAll('.sem-seg').forEach((b) => {
      const key = b.dataset.key;
      b.addEventListener('pointerenter', (e) => tip.show(e.clientX, e.clientY, tipHtml(i, key)));
      b.addEventListener('pointermove', (e) => tip.move(e.clientX, e.clientY));
      b.addEventListener('pointerleave', () => tip.hide());
      b.addEventListener('focus', () => tip.show(...anchor(b), tipHtml(i, key)));
      b.addEventListener('blur', () => tip.hide());
      b.addEventListener('click', () => {
        const g = slots[i].groups.find((x) => x.key === key);
        // Clicking the selected theme again cycles to its next word
        const cur = picked[i];
        let n = 0;
        if (cur.key === key) n = (g.words.findIndex((w) => w[0] === cur.word) + 1) % Math.min(g.words.length, 5);
        picked[i] = { word: g.words[n][0], key };
        render();
      });
    });
  });
}

// ---------------------------------------------------------------------------
// 2C. Word triangle: corners are slots; position = share of uses in each slot
// ---------------------------------------------------------------------------
const TRI_N = 40;          // most used words considered
const LOCK = 0.95;         // >= 95% in one slot: list by the corner instead of a dot

function drawTriangle(host, rows, tip) {
  const d3 = window.d3;
  const words = rows.slice(0, TRI_N).map((r) => {
    const s = [r[2], r[3], r[4]];
    const total = s[0] + s[1] + s[2];
    const shares = s.map((v) => v / total);
    const max = Math.max(...shares);
    return { word: r[0], g: groupOf(r[1]), themeKey: r[1], s, total, shares, lock: max >= LOCK ? shares.indexOf(max) : -1 };
  });
  // Words with the exact same split would sit on one spot: draw them as one dot
  const free = [];
  const spot = new Map();
  words.filter((w) => w.lock < 0).forEach((w) => {
    const k = w.shares.map((v) => v.toFixed(3)).join('|');
    const twin = spot.get(k);
    if (twin && twin.g === w.g) {
      twin.word += ` / ${w.word}`;
      twin.twins.push(w);
      twin.total += w.total;
    } else {
      const d = { ...w, twins: [w] };
      spot.set(k, d);
      free.push(d);
    }
  });
  const locked = [0, 1, 2].map((i) => words.filter((w) => w.lock === i));

  const legend = document.createElement('ul');
  legend.className = 'sem-legend';
  legend.innerHTML = ORDER.map((t) => `<li style="--c:${t.color}">${esc(t.label)}</li>`).join('');
  const wrap = document.createElement('div');
  wrap.className = 'sem-tri';
  host.replaceChildren(legend, wrap);

  const draw = () => {
    const W = Math.max(300, Math.min(960, host.clientWidth));
    const narrow = W < 640;
    // Cap the triangle by screen height too, so the whole card (~240px of title, legend
    // and notes around the drawing) fits on one laptop screen
    const fitH = Math.max(300, Math.min(760, window.innerHeight * 0.82) - 240 - 64);
    const side = narrow ? W - 16 : Math.min(640, W - 280, fitH / (Math.sqrt(3) / 2));
    const triH = side * Math.sqrt(3) / 2;
    const padT = 34;
    const H = padT + triH + (narrow ? 44 : 30);
    const cx = W / 2;
    const A = [cx, padT];                       // slot 1, top
    const B = [cx - side / 2, padT + triH];     // slot 2, bottom left
    const C = [cx + side / 2, padT + triH];     // slot 3, bottom right
    const corners = [A, B, C];
    const pos = (w) => [0, 1].map((k) => w.shares[0] * A[k] + w.shares[1] * B[k] + w.shares[2] * C[k]);
    const r = d3.scaleSqrt([0, d3.max(words, (w) => w.total)], [0, narrow ? 15 : Math.max(15, 22 * side / 640)]);   // dots shrink with a shorter triangle

    wrap.innerHTML = '';
    const svg = d3.select(wrap).append('svg')
      .attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H)
      .attr('role', 'img')
      .attr('aria-label', 'Triangle chart. Corners are title slots 1, 2 and 3. Words near a corner stay in that slot; words near the middle move between slots.');

    // Faint guides: the triangle, its medians, and the even-split center
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const center = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
    svg.append('path').attr('d', `M${A}L${B}L${C}Z`).attr('class', 'sem-tri-bg');
    [[A, mid(B, C)], [B, mid(A, C)], [C, mid(A, B)]].forEach(([p, q]) => {
      svg.append('line').attr('class', 'sem-tri-guide').attr('x1', p[0]).attr('y1', p[1]).attr('x2', q[0]).attr('y2', q[1]);
    });
    svg.append('circle').attr('class', 'sem-tri-mid').attr('cx', center[0]).attr('cy', center[1]).attr('r', 2.5);

    // Corner labels: outside the corners on wide screens, tucked under them on phones
    const cornerLab = narrow ? [
      { p: A, t: 'Slot 1', dx: 0, dy: -14, anchor: 'middle' },
      { p: B, t: 'Slot 2', dx: 0, dy: 34, anchor: 'start' },
      { p: C, t: 'Slot 3', dx: 0, dy: 34, anchor: 'end' },
    ] : [
      { p: A, t: 'Slot 1', dx: 0, dy: -14, anchor: 'middle' },
      { p: B, t: 'Slot 2', dx: -10, dy: 5, anchor: 'end' },
      { p: C, t: 'Slot 3', dx: 10, dy: 5, anchor: 'start' },
    ];
    cornerLab.forEach((c) => svg.append('text').attr('class', 'sem-tri-corner')
      .attr('x', c.p[0] + c.dx).attr('y', c.p[1] + c.dy).attr('text-anchor', c.anchor).text(c.t));

    // Dots, largest first so small ones sit on top
    const pts = free.map((w) => ({ w, p: pos(w), r: Math.max(4, r(w.total)) }))
      .sort((a, b) => b.r - a.r);
    const tipHtml = (w) => {
      // A slot with 0 titles gets an empty track (no bar, no stub) so the numbers stay aligned
      const bars = w.s.map((v, i) => `
        <li><span>Slot ${i + 1}</span><i${v ? ` style="width:${Math.round(w.shares[i] * 100)}%"` : ' class="zero"'}></i><b>${v}</b></li>`).join('');
      const each = w.twins.length > 1 ? ' each' : '';
      return `<strong style="--c:${w.g.key === 'Other' ? theme.inkMuted : w.g.color}">${esc(w.word)}</strong>
        <div class="count">${w.twins[0].total} titles${each} · ${esc(w.g.key === 'Other' ? w.themeKey.replace('Unthemed', 'untagged') : w.g.label)}</div>
        <ul class="sem-bars">${bars}</ul>`;
    };
    const g = svg.append('g');
    const dots = g.selectAll('circle').data(pts).join('circle')
      .attr('class', 'sem-dot')
      .attr('cx', (d) => d.p[0]).attr('cy', (d) => d.p[1]).attr('r', (d) => d.r)
      .attr('fill', (d) => d.w.g.color)
      .classed('is-other', (d) => d.w.g.key === 'Other')
      .attr('tabindex', 0)
      .attr('aria-label', (d) => `${d.w.word}: slot 1 ${d.w.s[0]}, slot 2 ${d.w.s[1]}, slot 3 ${d.w.s[2]}`)
      .on('pointerenter', (e, d) => { tip.show(e.clientX, e.clientY, tipHtml(d.w)); focusWord(d.w.word); })
      .on('pointermove', (e) => tip.move(e.clientX, e.clientY))
      .on('pointerleave', () => { tip.hide(); focusWord(null); })
      .on('focus', (e, d) => { tip.show(...anchor(e.currentTarget), tipHtml(d.w)); focusWord(d.w.word); })
      .on('blur', () => { tip.hide(); focusWord(null); });

    // Labels: biggest words first; try right, left, above, below; skip if all collide
    const placed = pts.map((d) => ({ x0: d.p[0] - d.r, y0: d.p[1] - d.r, x1: d.p[0] + d.r, y1: d.p[1] + d.r }));
    const clashes = (b, skip = -1) => placed.some((q, k) => k !== skip && b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
    // "even split" goes above or below the center mark, wherever no dot is
    {
      const above = { x0: center[0] - 30, x1: center[0] + 30, y0: center[1] - 19, y1: center[1] - 5 };
      const below = { x0: center[0] - 30, x1: center[0] + 30, y0: center[1] + 5, y1: center[1] + 19 };
      const b = !clashes(above) ? above : !clashes(below) ? below : null;
      if (b) {
        placed.push(b);
        svg.append('text').attr('class', 'sem-tri-center').attr('x', center[0]).attr('y', b.y1 - 3).attr('text-anchor', 'middle').text('even split');
      }
    }
    const fs = narrow ? 11 : 12.5;
    // Measure real label widths in the label font
    const probe = svg.append('text').attr('class', 'sem-lab').attr('font-size', fs);
    const widthOf = (t) => { probe.text(t); return probe.node().getComputedTextLength(); };
    const labels = [];
    pts.forEach((d, idx) => {
      const tw = widthOf(d.w.word) + 2;
      const th = fs;
      const [x, y] = d.p;
      const k = d.r * 0.75;
      const opts = [
        [x + d.r + 3, y + th * 0.35, 'start'],
        [x - d.r - 3, y + th * 0.35, 'end'],
        [x, y - d.r - 3, 'middle'],
        [x, y + d.r + th, 'middle'],
        [x + k + 2, y - k - 2, 'start'],
        [x - k - 2, y - k - 2, 'end'],
        [x + k + 2, y + k + th, 'start'],
        [x - k - 2, y + k + th, 'end'],
      ];
      for (const [lx, ly, an] of opts) {
        const x0 = an === 'start' ? lx : an === 'end' ? lx - tw : lx - tw / 2;
        const b = { x0: x0 - 1, x1: x0 + tw + 1, y0: ly - th, y1: ly + 2 };
        if (!clashes(b, idx) && b.x0 > 2 && b.x1 < W - 2 && b.y0 > 2) {
          placed.push(b);
          labels.push({ d, x: lx, y: ly, an });
          return;
        }
      }
    });
    probe.remove();
    const lab = svg.append('g').attr('class', 'sem-labels').attr('aria-hidden', 'true');
    lab.selectAll('text').data(labels).join('text')
      .attr('class', 'sem-lab').attr('x', (l) => l.x).attr('y', (l) => l.y)
      .attr('text-anchor', (l) => l.an).attr('font-size', fs)
      .text((l) => l.d.w.word);

    function focusWord(word) {
      dots.classed('dim', (d) => word && d.w.word !== word);
      lab.selectAll('text').classed('dim', (l) => word && l.d.w.word !== word);
    }

    // "Stays put" lists beside each corner, in HTML so they wrap on phones
    const lists = locked.map((ws, i) => {
      if (!ws.length) return '';
      const chips = ws.map((w) => `<li style="--c:${w.g.key === 'Other' ? OTHER.color : w.g.color}" title="${esc(w.word)}: ${w.total} titles">${esc(w.word)} <b>${w.total}</b></li>`).join('');
      return `<div class="sem-lock sem-lock-${i + 1}"><p>Only in slot ${i + 1}</p><ul>${chips}</ul></div>`;
    }).join('');
    const side2 = document.createElement('div');
    side2.className = `sem-locks${narrow ? ' is-narrow' : ''}`;
    side2.innerHTML = lists;
    if (!narrow) {
      // Slot 1 list beside the top corner; slots 2/3 beside their bottom corners
      side2.style.setProperty('--tri-top', `${padT - 6}px`);
      side2.style.setProperty('--tri-bottom', `${H - (padT + triH) - 6}px`);
      side2.style.setProperty('--tri-side', `${Math.max(8, cx - side / 2 - 210)}px`);
    }
    wrap.appendChild(side2);
  };

  draw();
  let lastW = host.clientWidth, lastH = window.innerHeight;
  const redraw = () => {
    if (Math.abs(host.clientWidth - lastW) < 8 && Math.abs(window.innerHeight - lastH) < 40) return;
    lastW = host.clientWidth; lastH = window.innerHeight;
    tip.hide();
    draw();
  };
  new ResizeObserver(redraw).observe(host);
  window.addEventListener('resize', redraw);

  // Data table for screen readers and anyone who wants the numbers
  const table = document.getElementById('sem-tri-table');
  if (table) {
    table.innerHTML = `<table class="data"><thead><tr>
        <th>Word</th><th>Theme</th><th class="num">Slot 1</th><th class="num">Slot 2</th><th class="num">Slot 3</th><th class="num">Total</th>
      </tr></thead><tbody>${words.map((w) => `<tr><td>${esc(w.word)}</td>
        <td>${esc(w.g.key === 'Other' ? w.themeKey.replace('Unthemed', 'Untagged') : w.g.label)}</td>
        <td class="num">${w.s[0]}</td><td class="num">${w.s[1]}</td><td class="num">${w.s[2]}</td><td class="num">${w.total}</td></tr>`).join('')}</tbody></table>`;
  }
}

export function initSemantics(words) {
  const rows = words.semantics;
  const formula = document.getElementById('sem-formula');
  const tri = document.getElementById('sem-triangle');
  if (!rows || !formula || !tri) return;
  const tip = makeTip();
  drawFormula(formula, rows, tip);
  if (!window.d3) {
    tri.querySelector('.chart-status').textContent = "The chart library didn't load. Try refreshing.";
  } else {
    drawTriangle(tri, rows, tip);
  }
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.sem-seg, .sem-dot')) tip.hide();
  });
}
