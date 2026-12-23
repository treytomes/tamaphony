# Tamaphony

Tamaphony is a virtual pet simulator with a 126-sprite evolution tree. Raise one of three egg lines through baby, child, teen and adult stages. Care decides each stage's grade and the named trait the pet learns.

[Play Tamaphony](https://tamagotchi-lcd-demo-ajmr75.freebuff.site/)

## Project files

- `files/tamaphony/lcd-demo.html` — self-contained Play mode and Sprite demo.
- `files/tamaphony/sfx.js` — procedural bfxr-inspired sound system. Each sprite variant gets its own voice and interaction sound.
- `files/tamaphony/build_sprites.py` — builds the 126 SVG sprites, evolution chart, manifest and demo sprite options.
- `files/tamaphony/manifest.json` — sprite list, care rules, named traits and transitions.
- `files/tamaphony/evolution-chart.svg` — branching growth chart.
- `files/tamaphony/sprites/` — 16×16 pixel-art sprites.
- `files/tamaphony/manifest.webmanifest` — app name, colors and icons for installing Tamaphony as an app.
- `files/tamaphony/sw.js` — service worker that caches the page, sound engine, icons and all 126 sprites for offline play.
- `files/tamaphony/icons/` — install icons (192 and 512 px, maskable, and Apple touch).
- `site/` — static site used for the Freebuff deployment. `site/public/` holds the published copy.

## Install as an app

The live site is an installable web app (PWA). Open it in a browser that offers app install and use the install button in the address bar. After the first load, the page, icons and all sprites are cached, so the game can start and grow offline. The installed app opens in full screen.

Play mode fills the screen and has a **Full screen** button in the header. On a phone, the pet stays on stage while the controls scroll in the panel below it.

For offline support on a local server, use `http://localhost:8000/lcd-demo.html`.

## Sound

Tamaphony makes its own chip sounds with the Web Audio API. There are no sound files. `sfx.js` gives each of the 126 sprite variants its own voice from its name: pitch, pulse width, slide, vibrato, noise and crush. Each interaction shapes that voice into a different sound: petting, feeding, playing, hatching, starting fresh, evolving, getting sick and the angel chime.

Sound starts after the first tap or key press. The speaker button in the header mutes or turns sound back on, and the choice is saved. Sounds also work offline.

## Run locally

Open `files/tamaphony/lcd-demo.html` in a browser, or serve the folder:

```sh
cd files/tamaphony
python3 -m http.server 8000
```

Then open `http://localhost:8000/lcd-demo.html`.

Rebuild the sprites and chart with:

```sh
python3 files/tamaphony/build_sprites.py
```

## Game rules

- Play starts with a Dawn egg. It hatches into a baby after 20 seconds. Pick Dawn, Moss or Star to start a fresh egg from another egg line. Start fresh clears the save and starts a new egg.
- Feed adds care and a little joy. Play adds joy and costs a little care. Both drop over time.
- Play stage timers: egg 20 seconds, baby 1 minute, child 2 minutes, teen 3 minutes. Average care sets the grade: good ≥ 65, mixed ≥ 30, poor < 30. The Sprite demo keeps short timers and has Skip stage.
- Each stage teaches one named trait from its grade. All three grades good leads to the secret Monarch.
- The pet saves in the browser. Start fresh clears the save and starts a new egg.
- Tap the pet to hear its call. Feed, Play, eggs and growing each have their own sound, and every sprite variant has its own voice.
