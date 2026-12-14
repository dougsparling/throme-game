// The 2x canvas and the hi-res art.
//
// The game still thinks in NES units: a 256x240 view (view.js), 16x16 tiles,
// speeds in pixels per tick. Only drawing changes. The canvas is SCALE times
// the view, and render() draws through a SCALE transform, so anything drawn
// as before (rectangles, the font, the old sprites) looks exactly as it did.
//
// A sheet listed in assets/hd/manifest.json is loaded from assets/hd/ instead:
// the same layout, frame for frame, at SCALE times the size. drawImage is
// patched so that the game's source rectangles, which are in the old sheet's
// pixels, are scaled to the new one, and a sheet drawn at its own size draws at
// the old size. So it lands in the same place at the same size on screen, with
// every one of its pixels showing.
//
// The art is made by tools/art/ (see its README).

export const SCALE = 2;

let manifest = new Set();

export async function loadManifest() {
  try {
    const r = await fetch('assets/hd/manifest.json');
    if (r.ok) manifest = new Set((await r.json()).sheets);
  } catch { /* no hi-res art: everything draws as before */ }
}

// The path to load for an asset, and how much bigger it is than the old one.
export function hdSource(src) {
  const name = src.split('/').pop();
  return manifest.has(name) ? { src: `assets/hd/${name}`, scale: SCALE } : { src, scale: 1 };
}

const drawImage = CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) {
  const k = img.hd;
  if (!k) return drawImage.call(this, img, ...a);
  if (a.length === 2) return drawImage.call(this, img, a[0], a[1], img.width / k, img.height / k);
  if (a.length === 4) return drawImage.call(this, img, ...a);
  const [sx, sy, sw, sh, ...dest] = a;
  return drawImage.call(this, img, sx * k, sy * k, sw * k, sh * k, ...dest);
};
