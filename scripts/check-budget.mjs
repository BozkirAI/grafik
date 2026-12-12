import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const MAX_INITIAL_JS_GZIP_BYTES = 65 * 1024;
const DIST_DIR = resolve("dist");

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} kB`;
}

function collectInitialJsPaths(indexHtml) {
  const paths = new Set();
  const scriptRe = /<script[^>]+type="module"[^>]+src="([^"]+)"/g;
  const preloadRe = /<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g;

  for (const re of [scriptRe, preloadRe]) {
    let match;
    while ((match = re.exec(indexHtml)) !== null) {
      const raw = match[1].replace(/^\.\//, "").replace(/^\//, "");
      if (raw.endsWith(".js")) {
        paths.add(raw);
      }
    }
  }
  return [...paths];
}

function main() {
  const indexHtmlPath = join(DIST_DIR, "index.html");
  const indexHtml = readFileSync(indexHtmlPath, "utf8");
  const initialJsFiles = collectInitialJsPaths(indexHtml);

  if (initialJsFiles.length === 0) {
    console.error("Hata: dist/index.html içinde başlangıç JS modülü bulunamadı.");
    process.exit(1);
  }

  let totalInitialRaw = 0;
  let totalInitialGzip = 0;

  console.log("BozkırEdu Grafik — Performans Bütçesi Raporu");
  console.log("--------------------------------------------------");
  console.log("Başlangıç JS dosyaları (ilk yükleme):");

  for (const relPath of initialJsFiles) {
    const abs = join(DIST_DIR, relPath);
    const buf = readFileSync(abs);
    const gz = gzipSync(buf, { level: 9 }).length;
    totalInitialRaw += buf.length;
    totalInitialGzip += gz;
    console.log(`  - ${relPath}: raw ${formatKb(buf.length)} | gzip ${formatKb(gz)}`);
  }

  const assetsDir = join(DIST_DIR, "assets");
  const lazyJsFiles = readdirSync(assetsDir)
    .filter((f) => f.endsWith(".js"))
    .map((f) => `assets/${f}`)
    .filter((p) => !initialJsFiles.includes(p));

  if (lazyJsFiles.length > 0) {
    console.log("\nTembel yüklenen (lazy) JS parçaları:");
    for (const relPath of lazyJsFiles) {
      const buf = readFileSync(join(DIST_DIR, relPath));
      const gz = gzipSync(buf, { level: 9 }).length;
      console.log(`  - ${relPath}: raw ${formatKb(buf.length)} | gzip ${formatKb(gz)}`);
    }
  }

  const cssFiles = readdirSync(assetsDir)
    .filter((f) => f.endsWith(".css"))
    .map((f) => `assets/${f}`);
  if (cssFiles.length > 0) {
    console.log("\nCSS dosyaları:");
    for (const relPath of cssFiles) {
      const buf = readFileSync(join(DIST_DIR, relPath));
      const gz = gzipSync(buf, { level: 9 }).length;
      console.log(`  - ${relPath}: raw ${formatKb(buf.length)} | gzip ${formatKb(gz)}`);
    }
  }

  const requiredFiles = [
    "robots.txt",
    "sitemap.xml",
    "manifest.webmanifest",
    "sw.js",
    "_headers",
  ];
  for (const reqFile of requiredFiles) {
    const p = join(DIST_DIR, reqFile);
    if (!statSync(p).isFile()) {
      console.error(`Hata: Gerekli dağıtım dosyası eksik: dist/${reqFile}`);
      process.exit(1);
    }
  }

  console.log("--------------------------------------------------");
  console.log(
    `Toplam Başlangıç JS: raw ${formatKb(totalInitialRaw)} | gzip ${formatKb(totalInitialGzip)} (Limit: ${formatKb(MAX_INITIAL_JS_GZIP_BYTES)})`
  );

  if (totalInitialGzip > MAX_INITIAL_JS_GZIP_BYTES) {
    console.error(
      `BAŞARISIZ: Başlangıç JS gzip boyutu (${formatKb(totalInitialGzip)}) 65 kB sınırını aştı.`
    );
    process.exit(1);
  }

  console.log("BAŞARILI: Başlangıç JS gzip bütçesi 65 kB sınırının altında.");
}

main();
