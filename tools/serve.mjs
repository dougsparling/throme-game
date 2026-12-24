#!/usr/bin/env node
// Serve the game for local play and development, with caching turned off.
//
// Most simple web servers let the browser guess how long to keep each file.
// After a change it can then run a mix of new and old modules, which breaks
// in confusing ways. This one tells it never to cache anything, so a plain
// reload always loads the current code.
//
//   npm start                                 http://127.0.0.1:8765/
//   npm start -- 9000                         another port
//   npm start -- 8765 0.0.0.0                 every address, for a phone on the same network
//
// No dependencies. Serves the folder above this one, except hidden files.

import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

export function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

// Answer with the file at `path` (as in a URL, already decoded) under the project's folder.
export function sendFile(res, path) {
  let file = normalize(`/${path}`), body;
  try {
    if (/\/\./.test(file) || file.includes('\0')) throw new Error('hidden');
    if (statSync(ROOT + file).isDirectory()) file += '/index.html';
    body = readFileSync(ROOT + file);
  } catch { send(res, 404, 'text/plain', 'not found'); return; }
  send(res, 200, TYPES[extname(file).toLowerCase()] || 'application/octet-stream', body);
}

// The path a request is for, decoded, or null if it makes no sense.
export function pathOf(req) {
  try { return decodeURIComponent(req.url.split('?')[0]); } catch { return null; }
}

export function listen(server, port, host, ready) {
  server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `port ${port} is in use: is it already running? Or give another port` : e.message); process.exit(1); });
  server.listen(port, host, ready);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2]) || 8765, host = process.argv[3] || '127.0.0.1';
  const server = createServer((req, res) => {
    const path = pathOf(req);
    if (req.method !== 'GET' && req.method !== 'HEAD') send(res, 405, 'text/plain', 'only GET');
    else if (path === null) send(res, 400, 'text/plain', 'bad address');
    else sendFile(res, path);
  });
  listen(server, port, host, () => console.log(`serving ${ROOT} at http://${host}:${port}/ (no caching)`));
}
