/* Page wiring: torn paper, polaroid reveal, flowers, countdown, jar, gate. */
(() => {
  const { $, still, rnd } = window.App;

  /* torn paper edge */
  let d = 'M0 24';
  for (let x = 0; x <= 1000; x += 12) d += ` L${x} ${4 + rnd() * 13}`;
  $('#torn path').setAttribute('d', d + ' L1000 24Z');

  /* polaroids write in as they scroll into view */
  document.body.classList.add('js', 'locked');
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.remove('r');
      io.unobserve(e.target);
    }
  }), { threshold: .18 });
  document.querySelectorAll('figure').forEach(f => { f.classList.add('r'); io.observe(f); });

  /* flowers: lilies on the start screen, rose bouquet at the end */
  const hero = FlowerScene.create($('#bloom'), Flowers.lilies, 'lilies');
  const finale = FlowerScene.create($('#bloom2'), Flowers.bouquet, 'bouquet');
  let endSeen = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !endSeen) {
      endSeen = true;
      finale.play();
    }
  }, { threshold: .3 }).observe($('#end'));

  /* countdown to 4 January 2027, midnight India time */
  const bday = Date.parse('2027-01-04T00:00:00+05:30');
  function countdown() {
    const s = Math.max(0, Math.floor((bday - Date.now()) / 1000));
    $('#cd').textContent = s / 86400 | 0;
    $('#ch').textContent = (s / 3600 | 0) % 24;
    $('#cm').textContent = (s / 60 | 0) % 60;
    $('#cs').textContent = s % 60;
    if (!s) {
      $('#when').textContent = "It's your day, Liza";
      $('#count').hidden = true;
    }
  }
  countdown();
  setInterval(countdown, 1000);

  /* jar of notes: data lives in data/notes.js */
  const REASONS = NOTES.reasons, JOKES = NOTES.jokes;
  let bag = REASONS, ni = 0;
  function jar(list, reasons) {
    bag = list;
    ni = 0;
    $('#tr').setAttribute('aria-pressed', String(reasons));
    $('#tj').setAttribute('aria-pressed', String(!reasons));
    $('#slip').textContent = 'Tap the jar';
    $('#left').textContent = list.length + ' notes inside';
  }
  $('#tr').onclick = () => jar(REASONS, true);
  $('#tj').onclick = () => jar(JOKES, false);
  jar(REASONS, true);
  $('#jarbtn').onclick = () => {
    const k = ni++ % bag.length, sl = $('#slip'), j = $('#jarbtn');
    sl.textContent = (bag === REASONS ? (k + 1) + '. ' : '') + bag[k];
    $('#left').textContent = (k + 1) + ' of ' + bag.length + ' opened';
    for (const [el, c] of [[sl, 'pop'], [j, 'shake']]) {
      el.classList.remove(c);
      void el.offsetWidth;
      el.classList.add(c);
    }
  };

  /* start screen, opening the letter, and the final question */
  let timers = [];
  function begin() {
    scrollTo({ top: 0, behavior: 'instant' });
    $('#gate').classList.add('gone');
    document.body.classList.remove('locked');
    timers.forEach(clearTimeout);
    $('#hello').classList.add('wait');
    $('#down').classList.add('wait');
    hero.play();
    timers = [
      setTimeout(() => $('#hello').classList.remove('wait'), still ? 0 : 5800),
      setTimeout(() => $('#down').classList.remove('wait'), still ? 0 : 7600)
    ];
  }
  $('#open').onclick = () => {
    $('#player').hidden = false;
    $('#sticker').classList.add('on');
    Player.play();
    begin();
  };
  $('#again').onclick = () => { endSeen = false; begin(); };
  $('#env').onclick = e => {
    const open = e.currentTarget.closest('.letter').classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
    e.currentTarget.querySelector('span').textContent = open ? 'Tap to close' : 'Tap to open';
  };
  const yes = () => {
    $('#ask').textContent = "It's a date";
    $('#q').textContent = 'Happy birthday, my love.';
    if (!still) Petals.burst(120, false);
  };
  $('#yes').onclick = $('#yes2').onclick = yes;

  Petals.init();
  Player.init();
  if (still) {
    $('#hello').classList.remove('wait');
    $('#down').classList.remove('wait');
  }
})();
