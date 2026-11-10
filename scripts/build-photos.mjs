// Resizes our own photos (photos/ folder, referenced as data-wix="photos/<file>")
// into the WebP variants index.html needs, written to public/img.
// Cropping matches the Wix CDN's "fill" mode: scale to cover, centred.
// Uses a local Chrome for decoding/encoding (no native image deps). Set CHROME=<path> to override.
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { collect, localName, isPhoto } from '../image-config.mjs';

const CHROME = process.env.CHROME
  || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));

const root = new URL('../', import.meta.url);
const outDir = new URL('public/img/', root);
fs.mkdirSync(outDir, { recursive: true });

const html = fs.readFileSync(new URL('index.html', root), 'utf8');
const needed = collect(html).filter((v) => isPhoto(v.id));

// remove photo variants the page no longer uses
const keep = new Set(needed.map((v) => localName(v.id, v.w, v.h, v.q)));
const stale = fs.readdirSync(outDir).filter((f) => f.startsWith('photos_') && f.endsWith('.webp') && !keep.has(f));
stale.forEach((f) => fs.unlinkSync(new URL(f, outDir)));
if (stale.length) console.log(`removed ${stale.length} unused photo variants`);

const todo = needed.filter((v) => !fs.existsSync(new URL(localName(v.id, v.w, v.h, v.q), outDir)));
console.log(`${todo.length} photo variants to build`);
if (!todo.length) process.exit(0);

const missing = [...new Set(todo.map((v) => v.id))].filter((id) => !fs.existsSync(new URL(id, root)));
if (missing.length) {
  console.error(`missing source photos: ${missing.join(', ')}`);
  process.exit(1);
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage();
const mime = (id) => ({ png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' })[id.split('.').pop().toLowerCase()];

for (const id of new Set(todo.map((v) => v.id))) {
  const src = `data:${mime(id)};base64,${fs.readFileSync(new URL(id, root)).toString('base64')}`;
  const sizes = todo.filter((v) => v.id === id);
  const results = await page.evaluate(async (src, sizes) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return sizes.map(({ w, h, q }) => {
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const sw = w / s, sh = h / s;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, w, h);
      return { up: s > 1.02, data: c.toDataURL('image/webp', q / 100).split(',')[1] };
    });
  }, src, sizes.map(({ w, h, q }) => ({ w, h, q })));
  sizes.forEach((v, i) => {
    fs.writeFileSync(new URL(localName(v.id, v.w, v.h, v.q), outDir), Buffer.from(results[i].data, 'base64'));
    if (results[i].up) console.warn(`  upscaled: ${id} → ${v.w}×${v.h} (source is smaller; lower data-max)`);
  });
  console.log(`  ${id}: ${sizes.length} variants`);
}
await browser.close();
