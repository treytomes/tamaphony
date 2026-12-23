# Tamaphony

Tamaphony is a virtual pet simulator with a 126-sprite evolution tree. Raise one of three egg lines through baby, child, teen and adult stages. Care decides each stage's grade and the named trait the pet learns.

[Play Tamaphony](https://tamagotchi-lcd-demo-ajmr75.freebuff.site/)

## Project files

- `files/tamaphony/lcd-demo.html` — self-contained Play mode and Sprite demo.
- `files/tamaphony/build_sprites.py` — builds the 126 SVG sprites, evolution chart, manifest and demo sprite options.
- `files/tamaphony/manifest.json` — sprite list, care rules, named traits and transitions.
- `files/tamaphony/evolution-chart.svg` — branching growth chart.
- `files/tamaphony/sprites/` — 16×16 pixel-art sprites.
- `site/` — static site used for the Freebuff deployment. `site/public/` holds the published copy.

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

- Play starts with a hatched Dawn baby. Pick Dawn, Moss or Star to start a fresh baby from another egg line.
- Feed adds care and a little joy. Play adds joy and costs a little care. Both drop over time.
- Each stage lasts 12 seconds. Average care sets the grade: good ≥ 65, mixed ≥ 30, poor < 30.
- Each stage teaches one named trait from its grade. All three grades good leads to the secret Monarch.
- The pet saves in the browser. Start fresh clears the save and starts a new baby.
