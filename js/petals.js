/* Falling petals over the scrapbook. Bursts once when the album scrolls into view. */
window.Petals = (() => {
  const { still } = window.App;
  const cv = document.getElementById('petals');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, flakes = [], prev = 0, running = false;

  /* Keep the drawing area equal to the canvas box on screen.
     Mobile browser toolbars change the height while you scroll. */
  function fit() {
    const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
    if (cv.width !== w || cv.height !== h) {
      cv.width = W = w;
      cv.height = H = h;
    }
  }

  function burst(n, top) {
    fit();
    for (let i = 0; i < n; i++) flakes.push({
      x: Math.random() * W,
      y: top ? -20 - Math.random() * H : H * .6,
      vx: (Math.random() - .5) * (top ? 30 : 240),
      vy: top ? 45 + Math.random() * 60 : -120 - Math.random() * 260,
      a: Math.random() * 6,
      s: 6 + Math.random() * 9
    });
    if (!running) {
      running = true;
      prev = performance.now();
      requestAnimationFrame(fall);
    }
  }

  function fall(now) {
    if (cv.clientWidth && (cv.width !== cv.clientWidth || cv.height !== cv.clientHeight)) fit();
    const dt = Math.min((now - prev) / 1000, .05);
    prev = now;
    ctx.clearRect(0, 0, W, H);
    /* Keep a petal until it is fully below the bottom edge, so it falls all the way out. */
    flakes = flakes.filter(f => f.y - f.s < H);
    for (const f of flakes) {
      f.vy = Math.min(f.vy + 90 * dt, 110);
      f.vx *= .985;
      f.x += (f.vx + Math.sin(f.a) * 22) * dt;
      f.y += f.vy * dt;
      f.a += dt * 1.6;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.a);
      ctx.scale(1, Math.abs(Math.cos(f.a * 1.3)) * .6 + .3);
      ctx.fillStyle = '#f6a5c4';
      ctx.beginPath();
      ctx.ellipse(0, 0, f.s, f.s * .55, 0, 0, 6.3);
      ctx.fill();
      ctx.restore();
    }
    if (flakes.length) requestAnimationFrame(fall);
    else running = false;
  }

  function init() {
    const album = document.getElementById('album');
    if (!album || still) return;
    new IntersectionObserver(([e], o) => {
      if (e.isIntersecting) {
        burst(26, true);
        o.disconnect();
      }
    }, { threshold: .01 }).observe(album);
    addEventListener('resize', fit, { passive: true });
  }

  return { init, burst };
})();
