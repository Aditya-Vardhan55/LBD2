/* Falling petals over the scrapbook. Bursts once when the album scrolls into view. */
window.Petals = (() => {
  const { still } = window.App;
  const cv = document.getElementById('petals');
  const ctx = cv.getContext('2d');
  let W, H, flakes = [], prev = 0, running = false;

  function burst(n, top) {
    W = cv.width = innerWidth;
    H = cv.height = innerHeight;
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
    const dt = Math.min((now - prev) / 1000, .05);
    prev = now;
    ctx.clearRect(0, 0, W, H);
    flakes = flakes.filter(f => f.y < H + 30);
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
    // On resize the fixed canvas is cleared and resized to match the window.
    addEventListener('resize', () => {
      if (!running) return;
      cv.width = innerWidth;
      cv.height = innerHeight;
    }, { passive: true });
  }

  return { init, burst };
})();
