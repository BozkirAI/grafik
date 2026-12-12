import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

async function main() {
  mkdirSync(resolve("public/brand"), { recursive: true });
  const faviconSvg = readFileSync(resolve("public/brand/favicon.svg"), "utf8");

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  try {
    // 1. Render 192x192 and 512x512 PWA icons from favicon.svg
    for (const size of [192, 512]) {
      const page = await browser.newPage({ viewport: { width: size, height: size } });
      await page.setContent(`<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;background:#000">${faviconSvg.replace('width="64" height="64"', `width="${size}" height="${size}"`)}</body></html>`);
      await page.screenshot({ path: resolve(`public/brand/icon-${size}.png`), type: "png" });
      await page.close();
    }

    // 2. Render 1200x630 Open Graph cover card matching BozkırEdu monochrome notebook aesthetic
    const ogPage = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await ogPage.setContent(`<!doctype html>
      <html lang="tr">
      <head>
        <meta charset="UTF-8" />
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0;
            width: 1200px;
            height: 630px;
            background-color: #ffffff;
            background-image:
              radial-gradient(ellipse 80% 45% at 50% -10%, rgba(0,0,0,0.06), transparent 70%),
              radial-gradient(rgba(0,0,0,0.08) 1px, transparent 1px);
            background-size: 100% 100%, 24px 24px;
            color: #000000;
            font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif;
            display: flex;
            padding: 54px 64px;
            gap: 44px;
            align-items: center;
          }
          .left { flex: 1.1; display: flex; flex-direction: column; gap: 22px; }
          .brand { display: flex; align-items: baseline; gap: 12px; font-size: 40px; letter-spacing: -0.03em; }
          .light { font-weight: 300; }
          .emph { font-weight: 800; font-style: italic; }
          .chip { font-size: 18px; font-weight: 700; padding: 4px 14px; border: 2px solid #000; border-radius: 8px; }
          h1 { margin: 0; font-size: 48px; line-height: 1.08; letter-spacing: -0.03em; font-weight: 800; }
          p { margin: 0; font-size: 21px; line-height: 1.48; color: #4a4a4a; }
          .tags { display: flex; flex-wrap: wrap; gap: 10px; }
          .tag { padding: 7px 14px; border-radius: 8px; border: 1px solid #d4d4d4; background: #f5f5f5; font-size: 15px; font-weight: 700; }
          .meta { font-size: 15px; color: #555; font-family: Consolas, monospace; margin-top: 8px; }
          .right {
            flex: 0.95;
            height: 490px;
            background: #ffffff;
            border: 1.5px solid #d8d8d8;
            border-radius: 18px;
            box-shadow: 0 22px 48px rgba(0,0,0,0.11);
            padding: 20px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
          .bar { display: flex; justify-content: space-between; align-items: center; font-family: Consolas, monospace; font-size: 14px; color: #444; padding-bottom: 12px; border-bottom: 1px solid #e4e4e4; }
        </style>
      </head>
      <body>
        <div class="left">
          <div class="brand">
            <span><span class="light">Bozkır</span><span class="emph">Edu</span></span>
            <span class="chip">Grafik</span>
          </div>
          <h1>Türkçe Bilimsel Grafik Çizici ve Denklem Stüdyosu</h1>
          <p>Ücretsiz, reklamsız, sunucusuz ve çevrimdışı PWA. Çoklu fonksiyon, türev, kök/kesişim, denklem, matris ve SI birim dönüştürücü.</p>
          <div class="tags">
            <span class="tag">60 FPS Canvas</span>
            <span class="tag">%100 Çevrimdışı</span>
            <span class="tag">SVG / PNG İndir</span>
            <span class="tag">MIT Lisansı</span>
          </div>
          <div class="meta">grafik.bozkiredu.org · Deniz Çınar Güven (BozkırAI / BozkırEdu)</div>
        </div>
        <div class="right">
          <div class="bar">
            <span>f₁(x) = a·sin(b·x) &nbsp;|&nbsp; f₂(x) = 0.25x² - 1</span>
            <span>RAD · 60 FPS</span>
          </div>
          <svg viewBox="0 0 460 390" width="100%" height="390">
            <g stroke="#e6e6e6" stroke-width="1">
              <line x1="76" y1="0" x2="76" y2="390"/><line x1="153" y1="0" x2="153" y2="390"/>
              <line x1="230" y1="0" x2="230" y2="390"/><line x1="307" y1="0" x2="307" y2="390"/>
              <line x1="384" y1="0" x2="384" y2="390"/>
              <line x1="0" y1="65" x2="460" y2="65"/><line x1="0" y1="130" x2="460" y2="130"/>
              <line x1="0" y1="195" x2="460" y2="195"/><line x1="0" y1="260" x2="460" y2="260"/>
              <line x1="0" y1="325" x2="460" y2="325"/>
            </g>
            <line x1="0" y1="195" x2="460" y2="195" stroke="#000" stroke-width="1.8"/>
            <line x1="230" y1="0" x2="230" y2="390" stroke="#000" stroke-width="1.8"/>
            <path d="M 10 260 C 60 65, 110 65, 160 195 S 260 325, 310 195 S 410 65, 450 165" fill="none" stroke="#0f62fe" stroke-width="3.6" stroke-linecap="round"/>
            <path d="M 10 195 C 60 320, 110 320, 160 195 S 260 70, 310 195 S 410 320, 450 220" fill="none" stroke="#0f62fe" stroke-width="2" stroke-dasharray="7 6"/>
            <path d="M 45 45 Q 230 390, 415 45" fill="none" stroke="#d92d20" stroke-width="3.4" stroke-linecap="round"/>
            <circle cx="160" cy="195" r="5.5" fill="#fff" stroke="#0f62fe" stroke-width="2.5"/>
            <circle cx="310" cy="195" r="5.5" fill="#fff" stroke="#0f62fe" stroke-width="2.5"/>
            <polygon points="145,156 152,163 145,170 138,163" fill="#000" stroke="#fff" stroke-width="1.5"/>
            <polygon points="348,144 355,151 348,158 341,151" fill="#000" stroke="#fff" stroke-width="1.5"/>
          </svg>
        </div>
      </body>
      </html>`);
    await ogPage.screenshot({ path: resolve("public/brand/og-cover.png"), type: "png" });
    await ogPage.close();

    console.log("Brand PNG assets generated: icon-192.png, icon-512.png, og-cover.png");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
