# For Liza

A birthday website for Liza (4 January 2027, midnight India time).
Works on phone and laptop. HTML, CSS and plain JavaScript. No build step.

## Run it

Open `index.html` directly, or serve the folder (needed for timed lyrics, because the page fetches the `.lrc` files):

```sh
python -m http.server 8000
# then open http://127.0.0.1:8000
```

## What is where

| Path | What it does |
| --- | --- |
| `index.html` | Page markup: start screen, album, portrait, letter, jar, dedication, ending. The letter text is written word for word here. |
| `css/style.css` | All styles. |
| `js/core.js` | Shared helpers (`$`, reduced-motion check, easing, random). |
| `js/flowers.js` | WebGL flower geometry: Bezier curves, Bishop frames for stems, lilies and rose bouquet. |
| `js/scene.js` | WebGL renderer (depth buffer, subsurface glow, specular) and a 2D canvas fallback for devices without WebGL or where the WebGL colours fail (it tests a few pixels once the bloom is shaded and swaps to the 2D flowers if they are black). |
| `js/portrait.js` | Particle portrait: 3D dots form the two of you, Liza, then a heart. Drag to turn. |
| `js/petals.js` | Falling petals over the album. |
| `js/player.js` | Songs, soft volume, timed lyrics, cover art, floating player. |
| `js/main.js` | Countdown, polaroid reveal, jar of notes, start and ending wiring. |
| `data/notes.js` | **Edit the jar notes here.** |
| `data/portraits.js` | Packed point data for the particle portrait (generated, no need to edit). |
| `photos/` | Album photos: `.webp` files (about half the size) with the original `.jpg` files as a fallback for old browsers. The cover is `photos/mela.webp` unless `photos/cover.jpg` exists. |
| `audio/song1.mp3` | "Line Without a Hook", Ricky Montgomery. |
| `audio/song2.mp3` | "Ride It (Kya Yehi Pyaar Hai)", Hindi version, Jay Sean. |

The uploaded `.m4a` files were converted to `song1.mp3` and `song2.mp3` at 192 kbps.

## Songs and lyrics

- Song 1 starts on "Tap to open", then song 2 plays, then it loops. Volume is kept soft (45%).
- Timed lyrics: add `audio/song1.lrc` and `audio/song2.lrc`. Standard LRC format:

  ```
  [00:12.34] First line of the song
  [00:16.80] Next line
  ```

  Until a `.lrc` file exists, the player shows five short lines, one at a time.
  Lyrics are only read from your files; the site never fetches lyrics from the internet.

## Cover image

Put a square image at `photos/cover.jpg` to replace our photo as the album cover.
Without it, the dedication card uses `photos/mela.jpg`.

## Motion and performance

- Images are lazy-loaded. Photos are WebP (about 295 KB for all ten).
- The song does not download until "Tap to open", so it does not slow the page on mobile data.
- Flower scenes, the particle portrait and petals pause when they are off screen.
- "Reduce motion" is respected: flowers show their finished frame, the portrait is still, petals and spinning are off.
