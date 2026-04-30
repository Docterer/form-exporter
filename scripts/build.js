/* eslint-disable */
const fs = require("fs");
const path = require("path");
const https = require("https");

async function ensureDir(p) {
  await fs.promises.mkdir(p, { recursive: true });
}
async function copy(src, dest) {
  await ensureDir(path.dirname(dest));
  await fs.promises.copyFile(src, dest);
}
async function writeJSON(dest, obj) {
  await ensureDir(path.dirname(dest));
  await fs.promises.writeFile(dest, JSON.stringify(obj, null, 2));
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          return;
        }
        res.pipe(file);
        file.on("finish", () => file.close(resolve));
      })
      .on("error", reject);
  });
}

async function run() {
  const root = path.join(__dirname, "..");
  const dist = path.join(root, "dist");
  await ensureDir(dist);

  const manifest = JSON.parse(
    await fs.promises.readFile(path.join(root, "manifest.json"))
  );
  await writeJSON(path.join(dist, "manifest.json"), manifest);

  await copy(
    path.join(root, "src", "extractor.js"),
    path.join(dist, "src", "extractor.js")
  );
  await copy(
    path.join(root, "src", "tableExtractor.js"),
    path.join(dist, "src", "tableExtractor.js")
  );
  await copy(
    path.join(root, "src", "pageBridge.js"),
    path.join(dist, "src", "pageBridge.js")
  );
  await copy(
    path.join(root, "src", "autoPagination.js"),
    path.join(dist, "src", "autoPagination.js")
  );
  await copy(
    path.join(root, "src", "injectButtons.js"),
    path.join(dist, "src", "injectButtons.js")
  );
  await copy(
    path.join(root, "src", "selectionOverlay.js"),
    path.join(dist, "src", "selectionOverlay.js")
  );
  await copy(
    path.join(root, "src", "content.js"),
    path.join(dist, "src", "content.js")
  );
  await copy(
    path.join(root, "src", "background.js"),
    path.join(dist, "src", "background.js")
  );
  await copy(
    path.join(root, "src", "popup.js"),
    path.join(dist, "src", "popup.js")
  );
  await copy(
    path.join(root, "public", "popup.html"),
    path.join(dist, "popup.html")
  );

  const iconsDir = path.join(root, "icons");
  await ensureDir(path.join(dist, "icons"));
  for (const size of [16, 48, 128]) {
    await copy(
      path.join(iconsDir, `icon${size}.png`),
      path.join(dist, "icons", `icon${size}.png`)
    );
  }

  const xlsxPath = path.join(dist, "xlsx.full.min.js");
  try {
    const stat = await fs.promises.stat(xlsxPath).catch(() => null);
    if (!stat || stat.size === 0) {
      const urls = [
        "https://cdn.jsdelivr.net/npm/xlsx/dist/xlsx.full.min.js",
        "https://unpkg.com/xlsx/dist/xlsx.full.min.js",
        "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js",
      ];
      let ok = false;
      for (const u of urls) {
        try {
          await download(u, xlsxPath);
          ok = true;
          break;
        } catch (e) {
          /* noop */
        }
      }
      if (!ok) throw new Error("Failed to download xlsx.full.min.js from CDN");
    }
  } catch (e) {
    console.error(e.message);
    throw e;
  }

  console.log("build completed at", dist);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
