import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const paths = JSON.parse(fs.readFileSync(new URL('../src/assets/optimizedStaticImages.json', import.meta.url), 'utf8'));
const publicDir = new URL('../public/', import.meta.url);
function webpSize(data) {
  assert.equal(data.toString('ascii', 0, 4), 'RIFF');
  assert.equal(data.toString('ascii', 8, 12), 'WEBP');
  const type = data.toString('ascii', 12, 16);
  if (type === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
  if (type === 'VP8 ') return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  if (type === 'VP8L') {
    const bits = data.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  }
  throw Error('Unexpected WebP chunk ' + type);
}
test('optimized static images exist, are smaller and retain aspect ratios', () => {
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(paths.length > 0);
  for (const name of paths) {
    const png = fs.readFileSync(new URL(name, publicDir));
    const webp = fs.readFileSync(new URL(name.replace(/\.png$/i, '.webp'), publicDir));
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a', name);
    const ow = png.readUInt32BE(16), oh = png.readUInt32BE(20);
    const [w, h] = webpSize(webp);
    assert.ok(w <= ow && h <= oh, name);
    assert.ok(Math.abs(w / ow - h / oh) < .005, name);
    assert.ok(webp.length < png.length, name);
  }
});
test('display URLs prefer optimized files while preserving legacy and unknown paths', async () => {
  const { createServer } = await import('vite');
  const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
  try {
    const { optimizedStaticImageUrl: resolve } = await server.ssrLoadModule('/src/utils/optimizedStaticImage.js');
    assert.equal(resolve('/abebe-assets/abebe-bunny-blush.png'), '/abebe-assets/abebe-bunny-blush.webp');
    assert.equal(resolve('/app/christmas-assets/02-ingredients/flour.png?v=1'), '/app/christmas-assets/02-ingredients/flour.webp?v=1');
    assert.equal(resolve('/abebe-assets/unknown.png'), '/abebe-assets/unknown.png');
    assert.equal(resolve('https://example.com/abebe-assets/abebe-bunny-blush.png'), 'https://example.com/abebe-assets/abebe-bunny-blush.png');
  } finally { await server.close(); }
});
