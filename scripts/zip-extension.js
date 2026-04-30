/* eslint-disable */
const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

function zipDir(srcDir, outPath) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outPath);
    const archive = archiver('zip', { zlib: { level: 9 } });
    output.on('close', () => resolve());
    archive.on('error', err => reject(err));
    archive.pipe(output);
    archive.directory(srcDir, false);
    archive.finalize();
  });
}

async function run() {
  const root = path.join(__dirname, '..');
  const dist = path.join(root, 'dist');
  const out = path.join(root, 'form-exporter.zip');
  await zipDir(dist, out);
  console.log('zip created:', out);
}

run().catch(err => { console.error(err); process.exit(1); });