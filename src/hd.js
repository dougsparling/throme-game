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
// A sheet's hi-res frames can also be bigger than twice the old ones (people's
// are 48x80 for the old 16x32, so a figure in the new style can stand two
// tiles tall). The manifest gives those sheets' frame sizes. A whole frame
// drawn from one draws the bigger frame round the same spot, feet where they
// were and centred the same, overhanging up and to the sides; nothing about
// how the game plays changes. Part of a frame (a portrait is the top of the
// idle frame) is taken from the same place relative to the head instead.
//
// The art is made by tools/art/ (see its README).

export const SCALE = 2;

let manifest = new Set();
let frames = {};

export async function loadManifest() {
  try {
    const r = await fetch('assets/hd/manifest.json');
    if (r.ok) {
      const m = await r.json();
      manifest = new Set(m.sheets);
      frames = m.frames || {};
    }
  } catch { /* no hi-res art: everything draws as before */ }
}

// The path to load for an asset, how much bigger it is than the old one, and
// its frames if they are bigger still.
export function hdSource(src) {
  const name = src.split('/').pop();
  return manifest.has(name) ? { src: `assets/hd/${name}`, scale: SCALE, frame: frames[name] || null } : { src, scale: 1, frame: null };
}

// A source rectangle in the old sheet's pixels, on a sheet with bigger frames:
// the rectangle in the new sheet, and the destination grown to match.
function bigFrame(f, k, sx, sy, sw, sh, dx, dy, dw, dh) {
  const [fw, fh] = f.old, FW = f.hd[0] / k, FH = f.hd[1] / k;
  const i = Math.floor(sx / fw), lx = sx - i * fw;
  const ox = (FW - fw) / 2, oy = FH - fh;
  if (lx === 0 && sy === 0 && sw === fw && sh === fh) {
    const kx = dw / sw, ky = dh / sh;
    return [i * FW, 0, FW, FH, dx - ox * kx, dy - oy * ky, FW * kx, FH * ky];
  }
  const top = Math.max(0, f.head / k - 1); // the old frames' heads start a pixel down
  return [i * FW + ox + lx, top + sy, sw, sh, dx, dy, dw, dh];
}

const drawImage = CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage = function (img, ...a) {
  const k = img.hd;
  if (!k) return drawImage.call(this, img, ...a);
  if (a.length === 2) return drawImage.call(this, img, a[0], a[1], img.width / k, img.height / k);
  if (a.length === 4) return drawImage.call(this, img, ...a);
  let [sx, sy, sw, sh, dx, dy, dw, dh] = a;
  if (dw === undefined) { dw = sw; dh = sh; }
  if (img.frame) [sx, sy, sw, sh, dx, dy, dw, dh] = bigFrame(img.frame, k, sx, sy, sw, sh, dx, dy, dw, dh);
  return drawImage.call(this, img, sx * k, sy * k, sw * k, sh * k, dx, dy, dw, dh);
};
