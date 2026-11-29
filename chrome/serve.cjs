const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, 'site');
const port = 4173;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

let lastRequestAt = Date.now();
const server = http.createServer((request, response) => {
  lastRequestAt = Date.now();
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400).end(); return; }
  const file = path.resolve(root, '.' + pathname);
  if (file !== root && !file.startsWith(root + path.sep)) {
    response.writeHead(403).end(); return;
  }
  const candidate = pathname === '/' || pathname === '/batch' || pathname === '/editor'
    ? path.join(root, 'index.html') : file;
  fs.stat(candidate, (error, stat) => {
    if (error || !stat.isFile()) { response.writeHead(404).end(); return; }
    response.writeHead(200, {
      'Content-Type': types[path.extname(candidate)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
    });
    fs.createReadStream(candidate).pipe(response);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Squoosh Batch: http://localhost:${port}`);
});

const idleTimer = setInterval(() => {
  if (Date.now() - lastRequestAt > 5 * 60 * 1000) {
    clearInterval(idleTimer);
    server.close();
  }
}, 30 * 1000);
