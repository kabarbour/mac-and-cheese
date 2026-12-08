// Slot machine ("Romantasy Roulette") at the top of the page.
// Ported from site/slot_machine_embed.html. Reels use the 40 most common
// fantasy words per slot. Auto-spins only while on screen, and not at all
// for visitors who've asked their OS for reduced motion.

import { reducedMotion } from '../data.js';

const SPIN_TIME = 1800;     // ms the first reel spins before landing
const STAGGER = 500;        // ms between reels landing
const WORDS_PER_SEC = 11;   // average reel speed, same for every reel so they look like one machine
const OVERSHOOT = 0.18;     // fraction of a word the reel slips past the target before easing back
const HOLD = 4000;          // ms the finished title stays readable before the next auto-spin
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

  // Word height comes from the CSS (--reel-h), so the strip always lines up
  // with the reel window instead of a hard-coded number drifting out of sync.
  const itemH = () => strips[0].firstElementChild?.offsetHeight || 66;

  function fill(strip, wordsList) {
    strip.replaceChildren(...wordsList.map((w) => {
      const d = document.createElement('div');
      d.className = 'reel-word';
      d.textContent = w;
      return d;
    }));
  }

  function announce(chosen) {
    live.textContent = `A ${chosen[0]} of ${chosen[1]} and ${chosen[2]}`;
  }

  // Each spin is one continuous animation: the strip starts on the word that's
  // showing now, runs through random filler, and lands on the target. One
  // motion (fast start, long ease-out, small bounce) means no speed jumps and
  // no word swapping in under the viewer at the start.
  const current = [];

  function spinReel(idx, target) {
    const strip = strips[idx];
    const duration = SPIN_TIME + idx * STAGGER;
    const n = Math.round((WORDS_PER_SEC * duration) / 1000);
    const filler = [];
    while (filler.length < n) filler.push(...shuffle(pools[idx]));
    // One filler word after the target so the bounce past it never shows blank reel
    fill(strip, [current[idx], ...filler.slice(0, n - 1), target, filler[n - 1]]);
    current[idx] = target;

    const h = itemH();
    const end = -n * h;
    strip.getAnimations().forEach((a) => a.cancel());
    strip.style.transform = 'translateY(0px)';
    const anim = strip.animate([
      { transform: 'translateY(0px)', easing: 'cubic-bezier(0.25, 0.6, 0.35, 1)' },
      { transform: `translateY(${end - OVERSHOOT * h}px)`, offset: 0.9, easing: 'ease-in-out' },
      { transform: `translateY(${end}px)` },
    ], { duration });
    return anim.finished.then(() => {
      // Collapse the strip to just the target so the DOM stays small between spins
      fill(strip, [target]);
      strip.style.transform = 'translateY(0px)';
    });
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
    const done = () => {
      spinning = false;
      announce(chosen);
      scheduleNext();
    };
    if (reducedMotion) {
      // No reel motion: just swap the words in place
      chosen.forEach((w, i) => { fill(strips[i], [w]); current[i] = w; });
      done();
      return;
    }
    Promise.all(chosen.map((w, i) => spinReel(i, w))).then(done);
  }

  // First frame: show a title immediately, no spin
  const first = pools.map(pick);
  strips.forEach((strip, i) => {
    fill(strip, [first[i]]);
    current[i] = first[i];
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
