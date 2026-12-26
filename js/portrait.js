/* Particle portrait: 14,000 dots morph between the two of us, Liza, and a heart.
   Drag sideways to turn it. The loop runs only while the canvas is on screen. */
window.Portrait = (() => {
  const { $, still, rnd, clamp } = window.App;
  const data = window.PORTRAIT_DATA;
  const cv = $('#sk'), c = cv.getContext('2d'), N = 14000;

  const unpack = s => {
    const b = atob(s), a = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) {
      const v = b.charCodeAt(i);
      a[i] = i % 4 === 3 ? v / 255 : (v - 128) / (i % 4 === 2 ? 300 : 120);
    }
    return a;
  };

  const heart = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const a = rnd() * 6.283, f = Math.sqrt(rnd()), q = .026 * (.35 + .65 * f);
    heart.set([
      16 * Math.sin(a) ** 3 * q,
      -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * q,
      (rnd() - .5) * .3 * (1 - f * f * .8),
      .35 + f * .65
    ], i * 4);
  }

  const shapes = [
    ['Us, in stardust', unpack(data.us)],
    ['Just you, Liza', unpack(data.her)],
    ['All of my heart', heart]
  ];
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) pos[i] = (rnd() - .5) * 2.4;
  let k = 0, W, H, vis = false, raf = 0, drag = 0, vel = 0, px = null, t0 = 0;

  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth;
    H = cv.clientHeight;
    cv.width = W * d;
    cv.height = H * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    if (still && W) draw(performance.now(), 1);
  };
  new ResizeObserver(size).observe(cv);

  const cols = ['#171233', '#2b1f4d', '#492f68', '#70437f', '#a35a8c', '#d67c98', '#f5ada8', '#fff0d2'];

  function draw(now, instant) {
    const T = shapes[k][1], e = instant ? 1 : 1 - Math.exp(-.05 * 3.2);
    drag += vel;
    vel *= .92;
    if (px === null) drag *= .985;
    const ang = (still ? 0 : Math.sin(now / 1900) * .32) + drag;
    const cs = Math.cos(ang), sn = Math.sin(ang), S = Math.min(H * .66, W * 1.18);
    c.clearRect(0, 0, W, H);
    const b = cols.map(() => []);
    for (let i = 0; i < N; i++) {
      const j = i * 3, q = i * 4, sp = instant ? 1 : Math.min(1, e * (.5 + (i % 11) / 10));
      pos[j] += (T[q] - pos[j]) * sp;
      pos[j + 1] += (T[q + 1] - pos[j + 1]) * sp;
      pos[j + 2] += (T[q + 2] - pos[j + 2]) * sp;
      const x = pos[j] * cs + pos[j + 2] * sn, z = pos[j + 2] * cs - pos[j] * sn, f = 1.8 / (1.8 - z);
      b[Math.min(7, T[q + 3] * 8 | 0)].push(W / 2 + x * f * S, H / 2 + pos[j + 1] * f * S, f);
    }
    b.forEach((l, n) => {
      c.fillStyle = cols[n];
      const r = S / 118 * (.75 + n * .035);
      for (let i = 0; i < l.length; i += 3) c.fillRect(l[i], l[i + 1], r * l[i + 2], r * l[i + 2]);
    });
  }

  function frame(now) {
    raf = 0;
    if (!vis) return;
    t0 = now;
    draw(now);
    raf = requestAnimationFrame(frame);
  }

  new IntersectionObserver(([en]) => {
    vis = en.isIntersecting;
    if (still) {
      if (vis && W) draw(performance.now(), 1);
      return;
    }
    if (vis && !raf) {
      t0 = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }, { threshold: .15 }).observe(cv);

  cv.onpointerdown = e => { px = e.clientX; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (px !== null) { vel = (e.clientX - px) * .004; px = e.clientX; } };
  cv.onpointerup = cv.onpointercancel = () => { px = null; };
  $('#morph').onclick = () => {
    k = (k + 1) % 3;
    $('#skname').textContent = shapes[k][0];
    if (still) draw(performance.now(), 1);
  };

  return { draw };
})();
