/* Songs, timed lyrics, cover art and the floating player.
   Song 1 plays on "Tap to open", then song 2, then it loops.
   Lyrics come from audio/song1.lrc and audio/song2.lrc when those files exist.
   If a .lrc file is missing, the short lines below are shown instead. */
window.Player = (() => {
  const { $, still } = window.App;
  const SONGS = [
    { file: 'audio/song1.mp3', lrc: 'audio/song1.lrc', title: 'Line Without a Hook', by: 'Ricky Montgomery' },
    { file: 'audio/song2.mp3', lrc: 'audio/song2.lrc', title: 'Ride It (Kya Yehi Pyaar Hai)', by: 'Jay Sean, Hindi version' }
  ];
  /* Short lines shown only while a song has no timed .lrc file. */
  const SHORT_LINES = [
    'This one is for you',
    'Every time it plays, I think of you',
    'Stay a little longer',
    'My favourite person',
    'Happy birthday, love'
  ];
  const VOLUME = .45;        /* soft, not loud */
  const SHORT_EVERY = 6;     /* seconds each short line stays on screen */
  const COVERS = ['photos/cover.jpg', 'photos/mela.webp'];

  const au = $('#audio');
  const player = $('#player'), panel = $('#panel'), lineEl = $('#line'), disc = $('#disc');
  const sticker = $('#sticker'), sLine = $('#sline');
  let song = 0, missing = false;
  let lyrics = null, lyricIdx = -2, loadToken = 0;
  let shortIdx = 0, shortClock = 0, lastTick = 0;
  let stickerText = null;

  /* Parse an LRC file into sorted { t, text } entries (t in seconds).
     Supports [mm:ss], [mm:ss.xx], [mm:ss:xx], several tags on one line and [offset:ms]. */
  function parseLRC(text) {
    const entries = [];
    let offset = 0;
    for (const raw of String(text).split(/\r?\n/)) {
      const off = raw.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]\s*$/i);
      if (off) { offset = (+off[1]) / 1000; continue; }
      const stamps = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
      const body = raw.replace(/\[[^\]]*\]/g, '').trim();
      if (!stamps.length || !body) continue;
      for (const m of stamps) entries.push({ t: +m[1] * 60 + parseFloat(m[2].replace(':', '.')), text: body });
    }
    entries.sort((a, b) => a.t - b.t);
    return { entries, offset };
  }

  function setLine(text) {
    if (lineEl.textContent !== text) lineEl.textContent = text;
  }

  /* Corner lyric sticker: each word lights up in turn, spread over the time
     the line is on screen, like the music sticker lyrics on Instagram. */
  function wordStep(text, dur) {
    const n = Math.max(1, String(text).trim().split(/\s+/).length);
    if (n < 2) return 0;
    return Math.max(.12, Math.min(.62, (dur * .62) / (n - 1)));
  }
  function buildSticker(text, dur, again) {
    if (!sLine) return;
    if (stickerText === text && !again) return;
    stickerText = text;
    const step = wordStep(text, dur);
    sLine.textContent = '';
    String(text).trim().split(/\s+/).forEach((word, i) => {
      if (i) sLine.appendChild(document.createTextNode(' '));
      const w = document.createElement('span');
      w.className = 'w';
      w.textContent = word;
      w.style.setProperty('--d', (i * step).toFixed(2) + 's');
      sLine.appendChild(w);
    });
  }

  function showCurrent(force) {
    if (missing) {
      setLine('Song file not added yet');
      buildSticker('Song file not added yet', 0, force);
      return;
    }
    if (lyrics && lyrics.entries.length) {
      const cur = au.currentTime - lyrics.offset;
      let i = -1;
      const list = lyrics.entries;
      for (let k = 0; k < list.length; k++) {
        if (list[k].t <= cur) i = k;
        else break;
      }
      if (i !== lyricIdx || force) {
        lyricIdx = i;
        const text = i < 0 ? '♪' : list[i].text;
        setLine(text);
        if (i < 0) buildSticker(text, 0, force);
        else {
          const end = i + 1 < list.length ? list[i + 1].t : list[i].t + 5;
          buildSticker(text, Math.max(1.2, Math.min(6, end - Math.max(list[i].t, cur))), force);
        }
      }
    } else if (force) {
      shortIdx = 0;
      shortClock = 0;
      setLine(SHORT_LINES[0]);
      buildSticker(SHORT_LINES[0], SHORT_EVERY, true);
    } else if (shortClock >= SHORT_EVERY) {
      shortClock = 0;
      shortIdx = (shortIdx + 1) % SHORT_LINES.length;
      setLine(SHORT_LINES[shortIdx]);
      buildSticker(SHORT_LINES[shortIdx], SHORT_EVERY, false);
    }
  }

  function loadLyrics(i, token) {
    lyrics = null;
    lyricIdx = -2;
    shortIdx = 0;
    shortClock = 0;
    fetch(SONGS[i].lrc, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error('no lrc'); return r.text(); })
      .then(txt => {
        if (token !== loadToken) return;
        const parsed = parseLRC(txt);
        if (parsed.entries.length) {
          lyrics = parsed;
          lyricIdx = -2;
          showCurrent(true);
        }
      })
      .catch(() => { /* no timed file: the short lines stay */ });
  }

  function setSong(i) {
    song = (i + SONGS.length) % SONGS.length;
    missing = false;
    $('#song').textContent = SONGS[song].title;
    $('#by').textContent = SONGS[song].by;
    au.src = SONGS[song].file;
    loadLyrics(song, ++loadToken);
    showCurrent(true);
    state();
  }

  function state() {
    const playing = !au.paused && !missing;
    player.classList.toggle('playing', playing);
    if (sticker) sticker.classList.toggle('paused', !playing);
    $('#pp').textContent = playing ? 'Pause' : 'Play';
    $('#pp').setAttribute('aria-label', playing ? 'Pause song' : 'Play song');
  }

  function play() {
    if (missing) return;
    au.volume = VOLUME;
    if (au.preload !== 'auto') au.preload = 'auto'; /* the song downloads only after the tap */
    const p = au.play();
    if (p && p.catch) p.catch(() => state());
  }

  function tick(now) {
    if (au.paused || au.ended || missing) { lastTick = 0; return; }
    if (lastTick) shortClock += (now - lastTick) / 1000;
    lastTick = now;
    showCurrent(false);
  }

  /* Use photos/cover.jpg if it exists, else our photo. */
  function applyCover(src) {
    document.documentElement.style.setProperty('--cover', `url("${new URL(src, location.href).href}")`);
    const img = $('#cover');
    if (img) img.src = src;
  }
  function initCover() {
    let i = 0;
    (function next() {
      if (i >= COVERS.length) return;
      const src = COVERS[i++];
      const im = new Image();
      im.onload = () => applyCover(src);
      im.onerror = next;
      im.src = src;
    })();
  }

  /* The player drifts a little with scrolling, like it floats on the page. */
  let lastY = scrollY, drift = 0, dr = 0, movingT = 0;
  function float() {
    drift *= .9;
    if (Math.abs(drift) < .3) drift = 0;
    player.style.translate = `0 ${drift.toFixed(2)}px`;
    dr = drift ? requestAnimationFrame(float) : 0;
  }
  function bindDrift() {
    if (still) return;
    addEventListener('scroll', () => {
      drift = Math.max(-18, Math.min(18, drift + (scrollY - lastY) * .16));
      lastY = scrollY;
      if (!dr) dr = requestAnimationFrame(float);
      player.classList.add('moving');
      clearTimeout(movingT);
      movingT = setTimeout(() => player.classList.remove('moving'), 220);
    }, { passive: true });
  }

  function init() {
    au.volume = VOLUME;
    au.onplay = au.onpause = state;
    au.onended = () => { setSong(song + 1); play(); };
    au.onerror = () => { missing = true; setLine('Song file not added yet'); state(); };
    $('#pp').onclick = () => { au.paused ? play() : au.pause(); };
    $('#next').onclick = () => { setSong(song + 1); play(); };
    disc.onclick = () => {
      panel.hidden = !panel.hidden;
      disc.setAttribute('aria-expanded', String(!panel.hidden));
      if (sticker) sticker.classList.toggle('dim', !panel.hidden);
    };
    setSong(0);
    setInterval(() => tick(performance.now()), 200);
    bindDrift();
    initCover();
  }

  return { init, play, parseLRC };
})();
