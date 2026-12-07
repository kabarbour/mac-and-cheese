// Numbers in the body copy, worked out from the published data so the text keeps
// up with every Publish.
//
// In index.html a number is a <span data-copy="key">fallback</span>. The fallback is
// what shows if the data doesn't load, so keep it close to the real value. Keys are
// filled from books.json (fillBookCopy) and words.json (fillWordCopy) below.

import { fmt } from './data.js';

const isThreeProng = (code) => /^[34]/.test(code ?? '');
const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);

// 0.21 -> "a fifth", 0.48 -> "half": the nearest plain-English fraction.
const FRACTIONS = [
  [1 / 10, 'a tenth'], [1 / 5, 'a fifth'], [1 / 4, 'a quarter'], [1 / 3, 'a third'],
  [1 / 2, 'half'], [2 / 3, 'two thirds'], [3 / 4, 'three quarters'], [4 / 5, 'four fifths'], [9 / 10, 'nine in ten'],
];
function fractionWord(share) {
  return FRACTIONS.reduce((best, f) => (Math.abs(f[0] - share) < Math.abs(best[0] - share) ? f : best))[1];
}

// ['Court', 'Kingdom', 'Realm'] -> "Court, Kingdom and Realm" (her style: no Oxford comma)
function listJoin(items, oxford = false) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')}${oxford ? ',' : ''} and ${items.at(-1)}`;
}
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const numberWord = (n) => NUMBER_WORDS[n] ?? String(n);
const timesWord = (n) => ({ 0: 'never', 1: 'once', 2: 'twice' }[n] ?? `${n} times`);

function fill(values) {
  document.querySelectorAll('[data-copy]').forEach((el) => {
    const v = values[el.dataset.copy];
    if (v != null) el.textContent = typeof v === 'number' ? fmt.format(v) : v;
  });
}

// ---------- books.json ----------
export function fillBookCopy(meta, books) {
  const n = books.length;
  const v = {
    count: n,
    'count-hundreds': Math.floor(n / 100) * 100,                     // "over 800"
    'fantasy-pct': `${pct(books.filter((b) => b.genre === 'Fantasy').length, n)}%`,
    'year-end': String(yearEnd(meta)),   // strings so years don't get a thousands comma
  };

  // H1: Maas in the 10 most-rated titles
  const top = [...books].sort((a, b) => b.ratings - a.ratings).slice(0, 10);
  const maas = top.map((b, i) => ({ b, spot: i + 1 })).filter(({ b }) => /maas/i.test(b.author ?? ''));
  v['maas-top10'] = maas.length;
  v['maas-house-spots'] = listJoin(maas.filter(({ b }) => /^house of/i.test(b.title)).map(({ spot }) => spot), true);

  // H3: self-published share of 3-prong fantasy titles (unknown stays in the denominator)
  const fan = books.filter((b) => b.genre === 'Fantasy' && b.year != null && isThreeProng(b.code));
  const share = (inPeriod, groups) => {
    const rows = fan.filter((b) => inPeriod(b.year));
    return rows.length ? rows.filter((b) => groups.includes(b.pub)).length / rows.length : 0;
  };
  const early = (y) => y < 2014;
  const mid = (y) => y >= 2014 && y <= 2019;
  const recent = (y) => y >= 2020;
  const perYear = new Map();
  fan.forEach((b) => perYear.set(b.year, (perYear.get(b.year) || 0) + 1));
  const peak = [...perYear].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
  const trad = share(recent, ['trad']);
  Object.assign(v, {
    'self-early': fractionWord(share(early, ['self'])),
    'self-mid': fractionWord(share(mid, ['self'])),
    'self-recent': `${Math.round(100 * share(recent, ['self']))}%`,
    'peak-year': String(peak ?? ''),
    'self-peak': `${Math.round(100 * share((y) => y === peak, ['self']))}%`,
    'self-indie-recent': `${Math.round(100 * share(recent, ['self', 'indie']))}%`,
    'trad-one-in': trad ? `one title in ${numberWord(Math.round(1 / trad))}` : 'almost none',
  });

  // H1: fantasy share of all titles before ACOTAR, 2015-2019, and since 2020
  const fanShare = (inPeriod) => {
    const rows = books.filter((b) => b.year != null && inPeriod(b.year));
    return `${pct(rows.filter((b) => b.genre === 'Fantasy').length, rows.length)}%`;
  };
  Object.assign(v, {
    'fantasy-pre': fanShare((y) => y < 2015),
    'fantasy-mid': fanShare((y) => y >= 2015 && y <= 2019),
    'fantasy-recent': fanShare((y) => y >= 2020),
  });

  // H4: how many other 3-prong titles came out the year ACOTAR did
  v['acotar-year-others'] = books.filter((b) => b.year === 2015).length - 1;

  fill(v);
}

// Last year the year-based charts show: the year the data was published, so the
// axis grows by itself in January. Books dated later (pre-orders) are left off.
export function yearEnd(meta) {
  const y = Number(String(meta?.built ?? '').slice(0, 4));
  return y > 2000 ? y : new Date().getFullYear();
}

// ---------- words.json ----------
export function fillWordCopy(words) {
  const rows = words.semantics ?? [];     // [word, theme, slot1, slot2, slot3]
  if (!rows.length) return;
  const slotTotal = [2, 3, 4].map((i) => rows.reduce((s, r) => s + r[i], 0));
  const sum = (themes, i) => rows.filter((r) => themes.includes(r[1])).reduce((s, r) => s + r[i], 0);
  const POWER = ['Power/Royalty'];
  const FORCE = ['Nature/Elements', 'War/Conflict', 'Darkness/Shadow'];
  const powerAll = sum(POWER, 2) + sum(POWER, 3) + sum(POWER, 4);

  // Word triangle: the 40 most used words (same cut as the chart)
  const top = rows.slice(0, 40);
  const word = (w) => top.find((r) => r[0] === w) ?? rows.find((r) => r[0] === w);
  const crown = word('Crown');
  const shadow = word('Shadow');

  fill({
    'power-slot1': `${pct(sum(POWER, 2), slotTotal[0])}%`,
    'power-in-slot1': `${pct(sum(POWER, 2), powerAll)}%`,
    'force-slot1': `${pct(sum(FORCE, 2), slotTotal[0])}%`,
    'force-slot2': `${pct(sum(FORCE, 3), slotTotal[1])}%`,
    'force-slot3': `${pct(sum(FORCE, 4), slotTotal[2])}%`,
    'slot1-only': listJoin(top.filter((r) => r[2] > 0 && r[3] === 0 && r[4] === 0).map((r) => r[0])),
    'crown-out': crown ? timesWord(crown[3] + crown[4]) : null,
    'crown-total': crown ? crown[2] + crown[3] + crown[4] : null,
    'never-slot1': top.filter((r) => r[2] === 0).length,
    'top-n': top.length,
    'shadow-slot2': shadow?.[3],
    'shadow-slot3': shadow?.[4],
  });
}
