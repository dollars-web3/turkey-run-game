// A tiny seedable random generator (mulberry32). The live game seeds it from the
// clock; the screenshot scenes seed it with a fixed number so a staged frame is
// the same every time it is rendered.

/** Create a generator function returning floats in [0, 1) from a 32-bit seed. */
export function createRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random float in [min, max) from a generator made by createRng. */
export function rngRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random integer in [min, max] inclusive from a generator made by createRng. */
export function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of a non-empty array with a generator made by createRng. */
export function rngPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
