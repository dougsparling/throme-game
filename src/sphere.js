// Soltaris from outside, the sphere Throme calls the Nightstar: the one way
// it is drawn, in the cutscenes on the way there and back (voyage.js) and at
// the end, when it cracks and blows apart (ending.js). Nearly featureless on
// purpose (Doug, 2026-12-22: the ending had a busier shell of its own).

import { VIEW_W, VIEW_H } from './view.js';

export const SPHERE_TURN = 0.0016; // radians a tick
export const SPHERE_TILT = -0.4;

// A random number generator of its own, so the cutscenes are the same every
// time and take nothing from Math.random.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A filled circle with hard edges: one run of pixels a row. With `within`
// ({ cx, cy, r }), only the part of it inside that other circle.
export function disc(ctx, cx, cy, r, colour, within = null) {
  ctx.fillStyle = colour;
  const top = Math.max(-r, -cy - 1), bottom = Math.min(r, VIEW_H - cy + 1);
  for (let y = Math.ceil(top); y <= bottom; y++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
    let x0 = Math.max(0, Math.round(cx) - half), x1 = Math.min(VIEW_W, Math.round(cx) + half + 1);
    if (within) {
      const wy = Math.round(cy) + y - Math.round(within.cy);
      if (Math.abs(wy) > within.r) continue;
      const wide = Math.floor(Math.sqrt(within.r * within.r - wy * wy));
      x0 = Math.max(x0, Math.round(within.cx) - wide);
      x1 = Math.min(x1, Math.round(within.cx) + wide + 1);
    }
    if (x1 > x0) ctx.fillRect(x0, Math.round(cy) + y, x1 - x0, 1);
  }
}

// The lights deep in gaps in the shell, by latitude and longitude.
const gapRand = makeRng(4096);
const GAPS = Array.from({ length: 9 }, () => ({ lat: (gapRand() - 0.5) * 2.6, lon: gapRand() * Math.PI * 2, phase: gapRand() * 6 }));

// A black ball with almost nothing on it: a lit edge where the starlight
// catches it, a faint grid of seams on that side once it is big enough to
// show them, and a few dim lights deep in gaps, turning slowly with it.
export function drawSphere(ctx, cx, cy, r, t) {
  const ball = { cx, cy, r: Math.max(1, Math.round(r)) };
  disc(ctx, cx, cy, ball.r, '#08070d');
  if (r < 3) return;
  // The side toward the starlight, a shade lighter. It would reach past the rim.
  disc(ctx, cx - r * 0.18, cy - r * 0.2, Math.round(r * 0.78), '#0c0b14', ball);
  const turn = t * SPHERE_TURN, st = Math.sin(SPHERE_TILT), ct = Math.cos(SPHERE_TILT);
  // Where a point of the shell is on the screen, and how much it faces the starlight; null if round the back.
  const at = (lat, lon) => {
    const x = Math.cos(lat) * Math.sin(lon + turn), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon + turn);
    const y2 = y * ct - z * st, z2 = y * st + z * ct;
    if (z2 <= 0.05) return null;
    return { x: cx + x * r, y: cy - y2 * r, light: -x * 0.6 + y2 * 0.6 + z2 * 0.4 };
  };
  if (r > 18) {
    const steps = Math.ceil(r * 2.2);
    ctx.fillStyle = '#17162a';
    for (let m = 0; m < 16; m++) {
      const lon = (m / 16) * Math.PI * 2;
      for (let i = 0; i <= steps; i++) {
        const p = at(-Math.PI / 2 + (i / steps) * Math.PI, lon);
        if (p && p.light > 0.55) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }
    }
    for (let l = 1; l < 8; l++) {
      const lat = -Math.PI / 2 + (l / 8) * Math.PI;
      for (let i = 0; i < steps * 2; i++) {
        const p = at(lat, (i / (steps * 2)) * Math.PI * 2);
        if (p && p.light > 0.55) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }
    }
  }
  for (const g of GAPS) {
    const p = at(g.lat, g.lon);
    if (!p) continue;
    const glow = Math.sin(t / 40 + g.phase) * 0.5 + 0.5;
    ctx.fillStyle = glow > 0.6 ? '#9a4a14' : '#4a1a08';
    const s = r > 120 ? 2 : 1;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
  }
  // The rim: brightest toward the upper left.
  const around = Math.ceil(r * 6);
  for (let i = 0; i < around; i++) {
    const a = (i / around) * Math.PI * 2, face = -Math.cos(a) * 0.6 - Math.sin(a) * 0.8;
    if (face < -0.2) continue;
    ctx.fillStyle = face > 0.6 ? '#3a3856' : face > 0.2 ? '#24223a' : '#14131f';
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
  }
}
