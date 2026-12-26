const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const engine = require('./js/engine.js');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.ino': 'text/plain; charset=utf-8'
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function createServer() {
  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (reqUrl.pathname === '/api/health') {
      return sendJson(res, 200, {
        status: 'ok',
        service: 'PathGuard: Hospital Robot Lab',
        version: '2.0.0'
      });
    }

    if (reqUrl.pathname === '/api/simulate') {
      const rate = Math.max(0, Math.min(0.4, Number(reqUrl.searchParams.get('rate') ?? 0.08)));
      const noise = Math.max(0, Math.min(8, Number(reqUrl.searchParams.get('noise') ?? 0)));
      const drop = Math.max(0, Math.min(0.3, Number(reqUrl.searchParams.get('drop') ?? 0)));
      const trials = Math.max(10, Math.min(3000, Math.floor(Number(reqUrl.searchParams.get('n') ?? 200))));
      const result = engine.experiment({ rate, noise, drop }, trials);
      return sendJson(res, 200, {
        parameters: { rate, noise, drop, trials },
        summary: result.sum
      });
    }

    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === '/') relPath = '/index.html';

    const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const fullPath = path.join(ROOT, safePath);

    if (!fullPath.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    fs.stat(fullPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not found');
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
      });
      fs.createReadStream(fullPath).pipe(res);
    });
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`PathGuard web server listening at http://${HOST}:${PORT}`);
  });
}

module.exports = { createServer };
