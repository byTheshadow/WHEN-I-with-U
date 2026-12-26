import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, mkdirSync, writeFileSync, createReadStream } from 'node:fs';
import path from 'node:path';

const fixtureRoot = process.env.SWEET_FIXTURE_ROOT || 'G:/素材/甜品小街装饰-20261225';
const source = readFileSync('src/apps/sweetstreet/sweetStreetData.js', 'utf8');
const hash = (url) => createHash('sha256').update(url).digest('hex');
const cakeFiles = new Map();
for (const id of ['strawberry', 'matcha', 'choco']) {
  const match = source.match(new RegExp('^  ' + id + ": '(https[^']+)'", 'm'));
  if (match) cakeFiles.set(hash(match[1]), 'cake-' + id + '.webp');
}
const backgroundFiles = new Map();
for (const id of ['frontBackground', 'kitchenBackground']) {
  const match = source.match(new RegExp('^  ' + id + ": '(https[^']+)'", 'm'));
  if (match) backgroundFiles.set(hash(match[1]), id + '.webp');
}
const locate = (key) => {
  if (!/^[a-f0-9]{64}$/.test(key)) return null;
  const cake = cakeFiles.get(key);
  const candidates = [
    ...(cake ? [path.join(fixtureRoot, 'references', cake)] : []),
    ...(backgroundFiles.has(key) ? [path.join(fixtureRoot, 'references', backgroundFiles.get(key))] : []),
    path.join(fixtureRoot, 'test-fixtures', key + '.webp'),
  ];
  return candidates.find(existsSync) || null;
};

export default defineConfig({
  base: '/',
  plugins: [
    {
      name: 'sweet-street-isolated-fixtures',
      enforce: 'pre',
      resolveId(id) {
        if (id === './sweetPlayService') return '\0sweet-test-service';
      },
      load(id) {
        if (id === '\0sweet-test-service') {
          return readFileSync('tests/sweetstreet/serviceStub.js', 'utf8');
        }
      },
      transform(code, id) {
        if (!id.replaceAll('\\', '/').endsWith('/sweetStreetData.js')) return;
        return code.replace(/https:\/\/[^'\s]+/g, (url) => {
          const key = hash(url);
          return locate(key) ? '/__sweet_fixture__/' + key : '';
        });
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = (req.url || '').split('?')[0];
          if (url.startsWith('/__sweet_prop__/')) {
            const name = url.slice('/__sweet_prop__/'.length);
            const allowed = ['oven.png', 'oven-window.png', 'piping-bag.png', 'front-counter-ui.png'];
            if (!allowed.includes(name)) { res.statusCode = 404; res.end(); return; }
            const file = path.join(fixtureRoot, 'prop-samples', name);
            if (!existsSync(file)) { res.statusCode = 404; res.end(); return; }
            res.setHeader('Content-Type', 'image/png');
            createReadStream(file).pipe(res);
            return;
          }
          if (url.startsWith('/__sweet_fixture__/')) {
            const file = locate(url.slice('/__sweet_fixture__/'.length));
            if (!file) { res.statusCode = 404; res.end(); return; }
            res.setHeader('Content-Type', 'image/webp');
            createReadStream(file).pipe(res);
            return;
          }
          if (req.method === 'POST' && /^\/__sweet_capture__\/[a-z-]+\.png$/.test(url)) {
            const dir = path.join(fixtureRoot, 'verification');
            mkdirSync(dir, { recursive: true });
            const chunks = [];
            let size = 0;
            req.on('data', (chunk) => {
              size += chunk.length;
              if (size > 12 * 1024 * 1024) req.destroy();
              else chunks.push(chunk);
            });
            req.on('end', () => {
              writeFileSync(path.join(dir, path.basename(url)), Buffer.concat(chunks));
              res.end('saved');
            });
            return;
          }
          next();
        });
      },
    },
    react(),
  ],
  server: { host: '127.0.0.1', port: 4178, strictPort: true },
});
