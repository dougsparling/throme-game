# The hi-res art

**Shelved (2026-12-20).** The game no longer draws at 2x: `src/hd.js` and the
2x canvas were taken out (they are in git history, commits 9758685 and cc6a67f),
and the last `assets/hd/` was moved to `art/hd/assets-hd/`. The people and
creatures in the game now come from the 3D pipeline at the NES size instead
([3D.md](3D.md), "NES size", and `install_nes.py`). What follows describes the
experiment as it was.

An experiment, on the `art-2x` branch: the game drew at twice the NES
resolution (`src/hd.js`), and sprites are remade at that size by an image model
instead of being drawn in code. Mechanically nothing changes: the game still
works in 256x240 units, and a hi-res sheet has the same layout as the old one,
frame for frame, at twice the size.

What is remade: the people (the party and everyone else built on the 12-frame
layout), the creatures and machines, and the props. What is not: the title
screen and logo, the backdrops and everything else drawn in code (at 2x they
look exactly as they did), the tiles and the map tokens.

## Picking

`art/candidates/<asset>/` holds up to four hi-res sheets, `1.png` to `4.png`,
each from a different seed. `art/review/<asset>.png` shows the old sheet (at 2x)
above each candidate, numbered, to compare.

Pick by deleting: leave one PNG in the folder. Delete all four to keep the old
art for that asset. Then

```sh
python3 tools/art/build.py      # needs Pillow
```

copies each folder's remaining PNG (the lowest-numbered, if there are several)
to `assets/hd/` and writes `assets/hd/manifest.json`, which is what the game
loads. Reload the game to see it.

## Making candidates

Needs ComfyUI running on `127.0.0.1:8188` with Krea 2 Turbo
(`krea2_turbo_fp8_scaled.safetensors`, the `qwen3vl_4b_fp8_scaled` text encoder,
`qwen_image_vae`) and the side-view pixel art LoRA from Civitai
(`Pixelart Sideview_1280_000000750.safetensors`, trigger `pixelart-sideview`),
and a Python with Pillow, numpy and scipy (ComfyUI's own venv has them).

```sh
PY=~/Programming/diffusion/ComfyUI/.venv/bin/python
$PY tools/art/make.py                  # every job, four candidates each
$PY tools/art/make.py atlas bear       # some jobs
```

It renders seeds 1, 2, ... for each job until it has four good ones, round-robin
so that every job gets its first before any gets its second. A seed is good when
the render splits into exactly the number of figures asked for. Renders are kept
in `art/raw/` (not committed); `art/raw/state.json` records where each job is up
to, so it can be stopped and run again.

- `jobs.py`: every job: the prompt, the canvas, and which figures make which frames.
  The looks are there too, and where they come from.
- `sprites.py`: finding the figures on a render, cleaning them up (background and
  shadow off, one colour per 8x8 cell of the render, since the LoRA draws on that
  grid), and fitting them into frames.
- `render.py`: one render through ComfyUI's API.

## What was learned

- The LoRA draws on an exact 8x8 grid, so a render snaps to real pixels without loss.
- Asked for a sheet, the model keeps to the layout and keeps a character the
  same from figure to figure, which is what makes animation frames possible.
  It will not draw six to a row (it draws five), so people are two rows of five
  (the walk's two passing frames share a figure).
- Size is set by how much room each figure has on the canvas, not by words.
  Shrinking a figure afterwards turns it to mush.
- People's frames are bigger than twice the old ones (48x80) so they can stand
  two tiles tall; `src/hd.js` draws them round the old spot.
- On an M4 Max a render takes 2 to 3 minutes for a creature and 4 to 6 for a person.

## Not tried yet

If sizes, proportions or poses give trouble: start from an image instead of
noise (img2img). Lay the old sprite's frames out, enlarged to the size wanted,
in the sheet's rows on the grey background, and render with partial denoise
(try 0.55, 0.7, 0.85). The figure count, layout and size come from the start,
and the poses are the game's own frames, attack arm included. Risks: Turbo is
distilled to 8 steps, and partial denoise on flat colour has given a plaster
texture with masked inpainting. If it does, the Ostris edit nodes
(`ComfyUI-Krea2-Ostris-Edit`, installed) take the old sheet as a reference
and keep its layout by design.
