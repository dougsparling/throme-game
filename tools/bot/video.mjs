// Make a video (mp4, no sound) of a recording. Needs ffmpeg.
//   node tools/bot/video.mjs tools/bot/runs/run.json out.mp4 [--from minutes] [--to minutes] [--scale 3]
import { readFileSync, createWriteStream, unlinkSync } from 'node:fs';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import { serve, launch, open } from './lib.mjs';
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : Number(process.argv[i + 1]); };
const [, , file, out] = process.argv, FPS = 30;
const s = await serve(), b = await launch(), page = await open(b, s.url);
await page.evaluate(async ({ text, from, fps }) => {
  const { Playback } = await import('/tools/bot/player.js');
  const p = window.back = new Playback(JSON.parse(text)), canvas = document.getElementById('screen');
  await p.next();
  while (p.gone < from && !p.over) if (!p.tick()) await p.next();
  window.packets = [];
  window.frames = 0;
  const enc = window.encoder = new VideoEncoder({ output: (c) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); window.packets.push(d); }, error: (e) => { window.broke = String(e); } });
  enc.configure({ codec: 'vp8', width: 256, height: 240, bitrate: 2500000, framerate: fps });
  // The next so many frames, as an IVF file's frames in base64.
  window.more = async (n) => {
    for (let i = 0; i < n && !p.over; i++) {
      for (let k = 0; k < 60 / fps && !p.over; k++) if (!p.tick()) await p.next();
      window.harness.draw();
      const f = new VideoFrame(canvas, { timestamp: Math.round(window.frames * 1e6 / fps) });
      enc.encode(f, { keyFrame: window.frames % 300 === 0 });
      f.close();
      window.frames++;
      if (enc.encodeQueueSize > 30) await new Promise((r) => { enc.ondequeue = r; });
    }
    await enc.flush();
    if (window.broke) throw new Error(window.broke);
    const list = window.packets.splice(0), all = new Uint8Array(list.reduce((t, d) => t + d.length + 12, 0)), v = new DataView(all.buffer);
    let o = 0;
    for (const d of list) { v.setUint32(o, d.length, true); v.setUint32(o + 4, window.sent = (window.sent || 0) + 1, true); all.set(d, o + 12); o += d.length + 12; }
    let text = '';
    for (let i = 0; i < all.length; i += 32768) text += String.fromCharCode(...all.subarray(i, i + 32768));
    return { data: btoa(text), gone: p.gone, over: p.over, strayed: p.strayed };
  };
}, { text: readFileSync(file, 'utf8'), from: arg('from', 0) * 3600, fps: FPS });
const ivf = `${out}.ivf`, w = createWriteStream(ivf), head = Buffer.alloc(32);
head.write('DKIF', 0); head.writeUInt16LE(32, 6); head.write('VP80', 8); head.writeUInt16LE(256, 12); head.writeUInt16LE(240, 14); head.writeUInt32LE(FPS, 16); head.writeUInt32LE(1, 20);
w.write(head);
const to = arg('to', Infinity) * 3600;
for (let r = { gone: 0 }; !r.over && r.gone < to;) {
  r = await page.evaluate(() => window.more(900));
  if (!w.write(Buffer.from(r.data, 'base64'))) await once(w, 'drain');
  if (r.strayed) { console.error('strayed from the recording', r.strayed); process.exit(1); }
}
w.end();
await once(w, 'finish');
await b.close(); s.close();
const k = arg('scale', 3);
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', ivf, '-vf', `scale=${256 * k}:${240 * k}:flags=neighbor`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' });
unlinkSync(ivf);
process.exit(r.status);
