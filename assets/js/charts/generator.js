// Random title generator. Ported from the Streamlit version: per-slot theme
// filter + "less common <-> more common" slider, then checks the result
// against real titles (exact match, or the closest one sharing 2+ words).

import { esc, goodreads } from '../data.js';

const THEMES = {
  'Power/Royalty': 'throne crown king queen court prince princess empire realm lord lady noble heir dynasty sovereign palace power reign duke manor',
  'War/Conflict': 'sword war blade battle blood iron steel weapon shield arrow spear dagger warrior siege conquest hunt vengeance wrath fury',
  'Abstract/Emotion': 'love hope fate dream soul heart truth memory secret lie promise desire fear grief sorrow sin mercy silence wish vow longing',
  'Places': 'city mountain river sea ocean forest valley kingdom desert island tower castle village gate garden labyrinth shore world land court',
  'Nature/Elements': 'fire water wind storm ice stone sky sun moon star rose thorn tree leaf flower seed tide wave smoke salt frost ember ash mist rain snow',
  'Darkness/Shadow': 'shadow dark night void death ruin ash grave ghost curse doom wraith dusk hollow abyss bone dust darkness decay poison venom',
  'Creatures/Beings': 'dragon wolf beast demon angel witch fae fairy giant serpent phoenix raven lion hawk fox bear crow owl god goddess spirit monster',
  'Light/Celestial': 'light dawn gleam glow shine bright celestial divine holy sacred flame aurora gold silver radiance glory golden star sun moon',
};
const THEME_SETS = Object.fromEntries(Object.entries(THEMES).map(([k, v]) => [k, new Set(v.split(' '))]));
const THEME_NAMES = [...Object.keys(THEMES), 'Unthemed'];

function themesOf(word) {
  const w = word.toLowerCase();
  const hits = THEME_NAMES.filter((t) => THEME_SETS[t]?.has(w));
  return hits.length ? hits : ['Unthemed'];
}

// slider 100 = most common words, 0 = rarest; pick randomly within a window around that rank
function pickWord(list, slider, theme) {
  let pool = theme ? list.filter(([w]) => themesOf(w).includes(theme)) : list;
  if (!pool.length) pool = list;
  const n = pool.length;
  const target = Math.round((1 - slider / 100) * (n - 1));
  const win = Math.max(1, Math.floor(n / 8));
  const lo = Math.max(0, target - win);
  const hi = Math.min(n - 1, target + win);
  return pool[lo + Math.floor(Math.random() * (hi - lo + 1))][0];
}

export function initGenerator(words) {
  const root = document.getElementById('gen');
  const boxes = [...root.querySelectorAll('.gen-word')];
  const selects = [...root.querySelectorAll('select')];
  const sliders = [...root.querySelectorAll('input[type=range]')];
  const result = root.querySelector('.gen-result');

  selects.forEach((s) => {
    s.innerHTML = `<option value="">Any theme</option>${THEME_NAMES.map((t) => `<option>${t}</option>`).join('')}`;
  });

  // Lookup keys use lowercase lemmas, same as the build script
  const exact = new Map();
  for (const t of words.titles) {
    const key = t.slice(0, 3).join(' ');
    if (!exact.has(key)) exact.set(key, t);   // titles are most-rated first, so keep the first
  }

  const link = (t) => `<a href="${goodreads(t[6])}" target="_blank" rel="noopener"><em>${esc(t[3])}</em></a> by ${esc(t[4])}${t[5] ? ` (${t[5]})` : ''}`;

  function check(gen) {
    const g = gen.map((w) => w.toLowerCase());
    const hit = exact.get(g.join(' '));
    if (hit) {
      result.className = 'gen-result exists';
      result.innerHTML = `This title already exists! ${link(hit)}.`;
      return;
    }
    let best = null;
    let bestShared = [];
    for (const t of words.titles) {
      const shared = gen.filter((w, i) => t[i] === g[i]);
      if (shared.length > bestShared.length) { best = t; bestShared = shared; }
      if (bestShared.length === 2) break;   // can't beat 2 without an exact match
    }
    if (bestShared.length >= 2) {
      result.className = 'gen-result close';
      result.innerHTML = `Closest existing title: ${link(best)}. It shares ${bestShared.map((w) => `"${esc(w)}"`).join(' and ')} with yours.`;
    } else {
      result.className = 'gen-result unique';
      result.textContent = '✓ No existing book found with this title';
    }
  }

  function generate() {
    const gen = words.slots.map((list, i) => pickWord(list, +sliders[i].value, selects[i].value));
    gen.forEach((w, i) => { boxes[i].textContent = w; });
    check(gen);
  }

  root.querySelector('.gen-go').addEventListener('click', generate);
  generate();
}
