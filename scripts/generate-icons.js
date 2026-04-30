/* eslint-disable */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function ensureDir(p) {
  await fs.promises.mkdir(p, { recursive: true });
}

async function run() {
  const src = path.join(__dirname, '..', 'assets', 'icon.svg');
  const outDir = path.join(__dirname, '..', 'icons');
  await ensureDir(outDir);
  const sizes = [16, 48, 128];
  for (const size of sizes) {
    const out = path.join(outDir, `icon${size}.png`);
    await sharp(src).resize(size, size).png().toFile(out);
  }
  console.log('icons generated:', sizes.map(s => `icon${s}.png`).join(', '));
}

run().catch(err => { console.error(err); process.exit(1); });