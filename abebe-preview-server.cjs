const http = require('http');
const fs = require('fs');
const path = require('path');

const workspace = path.resolve('G:/WHEN-I-with-U');
const publicRoot = path.join(workspace, 'public');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

http.createServer((req, res) => {
  const requested = decodeURIComponent(req.url.split('?')[0]);
  const relative = requested === '/' || requested === '/abebe-wardrobe-preview.html'
    ? 'public/abebe-wardrobe-preview.html'
    : requested.startsWith('/abebe-assets/')
      ? `public${requested}`
      : requested.slice(1);
  const target = path.resolve(workspace, relative);
  if (!target.startsWith(workspace) || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(target).pipe(res);
}).listen(4175, '127.0.0.1', () => console.log('Abebe preview: http://127.0.0.1:4175/abebe-wardrobe-preview.html'));
