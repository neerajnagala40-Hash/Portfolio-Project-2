// Local development server for Ledgerly.
//
// Why this file exists: browsers refuse to load ES modules from file:// URLs,
// so the app needs to be served over http. Node's core `http`, `fs` and `path`
// modules (from the course) do the job, so no npm package is needed.
// Render does NOT use this file: in production Render serves public/ itself.

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.join(import.meta.dirname, 'public');
const PORT = Number(process.env.PORT) || 8080;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

// Why gzip: Render compresses files, so compressing here makes local
// Lighthouse scores match production (a lesson from Project 1).
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt']);

// The same security headers Render sends (render.yaml), so any Content
// Security Policy violation shows up during development, not in production.
// CSP: scripts, styles, images and fonts only from this site; network requests
// only to this site and the exchange-rate API; no framing; no plugins.
export const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://api.frankfurter.dev; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY'
};

function send(res, status, body, headers) {
  // no-cache = "always check for a newer version", so edits show up on refresh.
  // (no-store would also block the back/forward cache, which Lighthouse flags.)
  res.writeHead(status, Object.assign({ 'Cache-Control': 'no-cache' }, SECURITY_HEADERS, headers));
  res.end(body);
}

async function handleRequest(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch (error) {
    send(res, 400, 'Bad request', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }

  // Why the check: path.join resolves "..", so a request like /../package.json
  // would escape public/. Anything outside ROOT is refused.
  let filePath = path.join(ROOT, urlPath);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }

  try {
    const stats = await fs.stat(filePath);
    if (stats.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    let body = await fs.readFile(filePath);
    const headers = { 'Content-Type': CONTENT_TYPES[ext] || 'application/octet-stream' };

    if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      body = zlib.gzipSync(body);
      headers['Content-Encoding'] = 'gzip';
    }
    send(res, 200, body, headers);
  } catch (error) {
    send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
  }
}

const server = http.createServer(handleRequest);

server.listen(PORT, function onListening() {
  console.log(`Ledgerly is running at http://localhost:${PORT}  (Ctrl + C to stop)`);
});
