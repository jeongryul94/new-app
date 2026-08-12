const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, 'frontend');
const PORT = process.env.PORT || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json',
};

function send(req, res, status, body, type) {
  res.writeHead(status, {
    'Content-Type': type || 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function serveStatic(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  } catch {
    return send(req, res, 400, 'Bad Request');
  }

  if (urlPath === '/') urlPath = '/index.html';

  const filePath = path.normalize(path.join(ROOT, urlPath));
  if (!filePath.startsWith(ROOT)) {
    return send(req, res, 403, 'Forbidden');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      return send(req, res, 404, 'Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    fs.createReadStream(filePath).pipe(res);
  });
}

function serveApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const match = url.pathname.match(/^\/api\/([^/]+)$/);
  if (!match) return send(req, res, 404, 'Not Found');

  const name = match[1];
  const file = path.join(__dirname, 'backend', 'api', `${name}.js`);
  if (!fs.existsSync(file)) return send(req, res, 404, 'Not Found');

  delete require.cache[require.resolve(file)];
  const handler = require(file);

  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', async () => {
    try {
      if (body) {
        try {
          req.body = JSON.parse(body);
        } catch {
          return send(req, res, 400, JSON.stringify({ success: false, error: { code: 'BAD_JSON', message: 'Invalid JSON body' } }), 'application/json');
        }
      }
      await handler(req, res);
    } catch (err) {
      send(req, res, 500, JSON.stringify({ success: false, error: { code: 'INTERNAL', message: err.message } }), 'application/json');
    }
  });
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) return serveApi(req, res);
  return serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`BUY:OK server running at http://localhost:${PORT}`);
});
