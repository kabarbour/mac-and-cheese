// Slot machine ("Romantasy Roulette") at the top of the page.
// Ported from site/slot_machine_embed.html. Reels use the 40 most common
// fantasy words per slot. Auto-spins only while on screen, and not at all
// for visitors who've asked their OS for reduced motion.

import { reducedMotion } from '../data.js';

const ITEM_H = 72;          // px, must match .reel-word height in style.css
const SPIN_TIME = 1800;     // ms the first reel spins before stopping
const STAGGER = 500;        // ms between reels stopping
const SETTLE = 600;         // ms settle transition, must match .settling in style.css
const HOLD = 4000;          // ms the finished title stays readable before the next auto-spin
const SPIN_TOTAL = SPIN_TIME + 2 * STAGGER + SETTLE;   // first spin start -> last reel at rest
const POOL = 40;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = (pool) => pool[Math.floor(Math.random() * pool.length)];

export function initSlots(words) {
  const root = document.getElementById('slot-machine');
  const pools = words.slots.map((slot) => slot.slice(0, POOL).map(([w]) => w));
  const strips = [...root.querySelectorAll('.reel-strip')];
  const live = root.querySelector('.reel-live');

  // Fill a strip with 5 random words, the target, then 6 more; target sits at index 5
  function fill(strip, pool, target) {
    const s = shuffle(pool);
    strip.replaceChildren(...[...s.slice(0, 5), target, ...s.slice(5, 11)].map((w) => {
      const d = document.createElement('div');
      d.className = 'reel-word';
      d.textContent = w;
      return d;
    }));
  }

  function announce(chosen) {
    live.textContent = `A ${chosen[0]} of ${chosen[1]} and ${chosen[2]}`;
  }

  function spinReel(idx, target) {
    const strip = strips[idx];
    strip.classList.remove('settling', 'spinning');
    fill(strip, pools[idx], target);
    strip.style.transform = 'translateY(0px)';
    void strip.offsetHeight;                 // force reflow so the animation restarts
    strip.classList.add('spinning');

    setTimeout(() => {
      strip.classList.remove('spinning');
      const y = new DOMMatrix(getComputedStyle(strip).transform).m42;
      strip.style.transform = `translateY(${y}px)`;   // freeze where the loop left off
      void strip.offsetHeight;
      strip.classList.add('settling');
      strip.style.transform = `translateY(${-5 * ITEM_H}px)`;
    }, SPIN_TIME + idx * STAGGER);
  }

  // Spins are chained, never overlapped: the next auto-spin is scheduled only
  // after every reel has settled, plus HOLD so the title can be read.
  let spinning = false;
  let autoOn = false;
  let next = null;

  function scheduleNext() {
    clearTimeout(next);
    next = autoOn ? setTimeout(spin, HOLD) : null;
  }

  function spin() {
    if (spinning) return;          // ignore clicks mid-spin
    spinning = true;
    clearTimeout(next);
    const chosen = pools.map(pick);
    chosen.forEach((w, i) => spinReel(i, w));
    setTimeout(() => {
      strips.forEach((st) => st.classList.remove('settling'));
      spinning = false;
      announce(chosen);
      scheduleNext();
    }, SPIN_TOTAL);
  }

  // First frame: show a title immediately, no spin
  const first = pools.map(pick);
  strips.forEach((strip, i) => {
    fill(strip, pools[i], first[i]);
    strip.style.transform = `translateY(${-5 * ITEM_H}px)`;
  });
  announce(first);

  root.querySelector('.slot-spin').addEventListener('click', spin);

  if (reducedMotion) return;

  // Auto-spin only while the machine is visible (no point burning CPU offscreen)
  new IntersectionObserver(([e]) => {
    autoOn = e.isIntersecting;
    if (!spinning) scheduleNext();
  }).observe(root);
}
