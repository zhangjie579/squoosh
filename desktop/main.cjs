const { app, BrowserWindow, session, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const webRoot = path.join(__dirname, 'web');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

function startServer() {
  const server = http.createServer((request, response) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
    catch { response.writeHead(400).end(); return; }
    const file = path.resolve(webRoot, '.' + pathname);
    if (file !== webRoot && !file.startsWith(webRoot + path.sep)) {
      response.writeHead(403).end(); return;
    }
    const candidate = pathname === '/editor' || pathname === '/batch' || pathname === '/' ? path.join(webRoot, 'index.html') : file;
    fs.stat(candidate, (error, stat) => {
      if (error || !stat.isFile()) { response.writeHead(404).end(); return; }
      response.writeHead(200, {
        'Content-Type': types[path.extname(candidate)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      });
      fs.createReadStream(candidate).pipe(response);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

let server;
app.setName('Squoosh Batch');
app.whenReady().then(async () => {
  server = await startServer();
  const origin = `http://127.0.0.1:${server.address().port}`;
  session.defaultSession.setPermissionCheckHandler((_contents, permission) =>
    permission === 'fileSystem',
  );
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(permission === 'fileSystem'),
  );
  const win = new BrowserWindow({
    width: 1200, height: 850, minWidth: 700, minHeight: 600,
    title: 'Squoosh Batch',
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(origin + '/')) {
      event.preventDefault();
      if (url.startsWith('https://')) shell.openExternal(url);
    }
  });
  await win.loadURL(origin + '/?desktop=1');
});

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { if (server) server.close(); });
