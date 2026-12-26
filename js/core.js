/* Small shared helpers. Loaded first. */
window.App = (() => {
  const $ = s => document.querySelector(s);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const ease = v => 1 - Math.pow(1 - clamp(v), 3);
  const seg = (t, a, b) => ease((t - a) / (b - a));
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return { $, still, clamp, ease, seg, rnd };
})();
