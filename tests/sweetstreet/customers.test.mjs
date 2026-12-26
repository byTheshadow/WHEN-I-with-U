import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SWEET_CUSTOMER_IMAGES } from '../../src/apps/sweetstreet/sweetStreetData.js';

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
try {
  const { CustomerFigure } = await server.ssrLoadModule('/src/apps/sweetstreet/SweetPlayArt.jsx');
  for (const id of ['customer1', 'customer2', 'customer3', 'customer4']) {
    for (const mood of ['normal', 'happy', 'sad']) {
      const url = SWEET_CUSTOMER_IMAGES[id][mood];
      assert.equal(url, '/sweetstreet/customers/' + id + '-' + mood + '.png');
      const path = fileURLToPath(new URL('../../public' + url, import.meta.url));
      const png = readFileSync(path);
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      assert.equal(png.readUInt32BE(16), 320);
      assert.equal(png.readUInt32BE(20), 320);
      assert.equal(png[25], 6, 'RGBA PNG');
      const html = renderToStaticMarkup(React.createElement(CustomerFigure, { designId: id, mood, height: 96 }));
      assert.ok(html.includes(url));
    }
  }
  assert.ok(renderToStaticMarkup(React.createElement(CustomerFigure, { designId: 'missing' })).includes('<svg'));
  console.log('PASS: 12 customer sprites, mappings, RGBA and component rendering');
} finally {
  await server.close();
}