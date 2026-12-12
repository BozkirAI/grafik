import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEMO_GIF_PATH = resolve("docs/assets/demo.gif");
const FRAMES_DIR = resolve("node_modules/.cache/bozkiredu-demo-frames");

function getFreePort() {
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 4189;
      srv.close(() => resolvePort(port));
    });
    srv.on("error", reject);
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Doğrulama başarısız: ${message}`);
  }
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview sunucusu ${url} adresinde başlatılamadı.`);
}

async function main() {
  const port = await getFreePort();
  const BASE_URL = `http://127.0.0.1:${port}/`;
  const server = spawn(
    process.execPath,
    [resolve("node_modules/vite/bin/vite.js"), "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { stdio: "pipe" }
  );

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  try {
    await waitForServer(BASE_URL);

    const browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
    });

    try {
      // 1. Desktop E2E + SEO + Accessibility + Zero Console Errors
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();

      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => {
        pageErrors.push(err.message);
      });
      page.on("requestfailed", (req) => {
        failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? "failed"})`);
      });

      await page.goto(BASE_URL, { waitUntil: "networkidle" });
      await page.waitForTimeout(350);

      // Verify boot curtain dismissed
      const curtainStillPresent = await page.locator("#boot-curtain").count();
      assert(curtainStillPresent === 0, "Boot perdesi yükleme sonrası kapanmalı.");

      // Verify SEO metadata & JSON-LD
      const seo = await page.evaluate(() => {
        const title = document.title;
        const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href");
        const ogImage = document.querySelector('meta[property="og:image"]')?.getAttribute("content");
        const ldScript = document.querySelector('script[type="application/ld+json"]')?.textContent ?? "";
        const ld = JSON.parse(ldScript);
        const h1Count = document.querySelectorAll("h1").length;
        return { title, canonical, ogImage, graphCount: ld["@graph"]?.length ?? 0, h1Count };
      });
      assert(seo.title.includes("BozkırEdu Grafik"), "Sayfa başlığı BozkırEdu Grafik içermeli.");
      assert(seo.canonical === "https://grafik.bozkiredu.org/", "Canonical URL doğru olmalı.");
      assert(seo.ogImage === "https://grafik.bozkiredu.org/brand/og-cover.png", "OG görsel URL'si doğru olmalı.");
      assert(seo.graphCount === 2, "JSON-LD WebApplication ve FAQPage içermeli.");
      assert(seo.h1Count === 1, "Sayfada tam olarak 1 adet h1 olmalı.");

      // Verify canvas rendered non-blank pixels & roots/intersections detected
      const graphChecks = await page.evaluate(() => {
        const canvas = document.querySelector("#graph-canvas");
        const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
        const rootChips = document.querySelectorAll("#roots-list .point-chip").length;
        const interChips = document.querySelectorAll("#intersections-list .point-chip").length;
        return {
          width: canvas?.width ?? 0,
          height: canvas?.height ?? 0,
          overflow,
          rootChips,
          interChips,
        };
      });
      assert(graphChecks.width > 300 && graphChecks.height > 200, "Canvas boyutları geçerli olmalı.");
      assert(!graphChecks.overflow, "Masaüstünde yatay taşma olmamalı.");
      assert(graphChecks.rootChips >= 2, "Başlangıç parabolünün kökleri tespit edilmeli.");
      assert(graphChecks.interChips >= 2, "Parabol ve doğrunun kesişimleri tespit edilmeli.");

      // Test interactive pointer tracer on canvas
      const canvasBox = await page.locator("#graph-canvas").boundingBox();
      assert(canvasBox !== null, "Canvas görünür olmalı.");
      await page.mouse.move(canvasBox.x + canvasBox.width * 0.55, canvasBox.y + canvasBox.height * 0.45);
      await page.waitForTimeout(100);
      const hudText = await page.locator("#canvas-hud").innerText();
      assert(hudText.includes("x =") && /f\d\(x\)/.test(hudText), `Koordinat izleyici x ve f(x) göstermeli (alınan: ${hudText}).`);

      if (process.env.VERIFY_SHOTS_DIR) {
        mkdirSync(process.env.VERIFY_SHOTS_DIR, { recursive: true });
        await page.screenshot({ path: join(process.env.VERIFY_SHOTS_DIR, "desktop-light.png"), fullPage: true });
      }

      // Test derivative toggle & slider
      await page.locator('[data-fn-deriv]').first().click();
      await page.locator('[data-param-range="a"]').fill("1.8");
      await page.locator('[data-param-range="a"]').dispatchEvent("input");
      await page.waitForTimeout(100);

      // Test theme toggle light <-> dark
      const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme);
      await page.locator("#quick-theme-btn").click();
      const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme);
      assert(themeBefore !== themeAfter, "Tema değiştir düğmesi koyu/açık geçişi yapmalı.");

      if (process.env.VERIFY_SHOTS_DIR) {
        await page.screenshot({ path: join(process.env.VERIFY_SHOTS_DIR, "desktop-dark.png"), fullPage: true });
      }

      // Test Quadratic Solver tab & plot transfer
      await page.locator("#tab-denklem").click();
      await page.waitForSelector("#quad-output .step-item");
      const quadText = await page.locator("#quad-output").innerText();
      assert(quadText.includes("Diskriminant") && quadText.includes("25"), "İkinci derece denklem çözücü diskriminantı hesaplamalı.");

      // Test Matrix 2x2 & 3x3 tab
      await page.locator("#tab-matris").click();
      await page.waitForSelector("#matrix-output .step-item");
      await page.locator('[data-mat-size="3"]').click();
      await page.waitForTimeout(100);
      const matText = await page.locator("#matrix-output").innerText();
      assert(matText.includes("3×3 Determinant"), "3x3 matris adımları görünmeli.");

      // Test SI Units tab
      await page.locator("#tab-birimler").click();
      await page.waitForSelector("#si-output");
      await page.locator('[data-si-cat="temperature"]').click();
      await page.locator("#si-from").selectOption("C");
      await page.locator("#si-to").selectOption("F");
      await page.locator("#si-val-input").fill("100");
      await page.locator("#si-val-input").dispatchEvent("input");
      const siText = await page.locator("#si-output").innerText();
      assert(siText.includes("373.15") && siText.includes("212"), `SI birim dönüştürücü sıcaklık hesabı doğru olmalı (alınan: ${siText}).`);

      // Test OpenRouter BYOK tab
      await page.locator("#tab-aciklayici").click();
      await page.waitForSelector("#or-model-select");
      const orModels = await page.evaluate(() =>
        [...document.querySelectorAll("#or-model-select option")].map((o) => o.value)
      );
      assert(orModels.includes("openrouter/free"), "Varsayılan openrouter/free modeli listede olmalı.");
      assert(orModels.includes("nvidia/nemotron-3-ultra-550b-a55b:free"), "Nemotron Ultra modeli listede olmalı.");
      assert(orModels.includes("google/gemma-4-31b-it:free"), "Gemma 4 31B modeli listede olmalı.");
      assert(orModels.includes("google/gemma-4-26b-a4b-it:free"), "Gemma 4 26B modeli listede olmalı.");
      assert(orModels.includes("nvidia/nemotron-3.5-lightning:free"), "Nemotron 3.5 Lightning modeli listede olmalı.");

      // Test IndexedDB workspace save dialog
      await page.locator("#tab-grafik").click();
      await page.locator("#open-workspaces-btn").click();
      await page.locator("#ws-title-input").fill("Test Parabol Çalışması");
      await page.locator('#ws-save-form button[type="submit"]').click();
      await page.waitForTimeout(200);
      const wsDialogText = await page.locator("dialog[open]").innerText();
      assert(wsDialogText.includes("Test Parabol Çalışması"), "Çalışma IndexedDB deposuna kaydedilmeli.");
      await page.locator("dialog[open] [data-close-dialog]").click();

      // 2. Responsive Overflow Checks (Tablet 768x1024, Mobile 390x844, Narrow Mobile 320x568)
      for (const vp of [
        { name: "Tablet 768x1024", width: 768, height: 1024 },
        { name: "Mobile 390x844", width: 390, height: 844 },
        { name: "Narrow 320x568", width: 320, height: 568 },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(150);
        const overflowInfo = await page.evaluate(() => {
          const cw = document.documentElement.clientWidth;
          const sw = document.documentElement.scrollWidth;
          const offenders = [];
          if (sw > cw) {
            for (const el of document.querySelectorAll("*")) {
              const r = el.getBoundingClientRect();
              if (r.right > cw + 1) {
                offenders.push(`${el.tagName}.${el.className}#${el.id} (right=${Math.round(r.right)} > ${cw})`);
              }
            }
          }
          return { sw, cw, offenders: offenders.slice(0, 6) };
        });
        assert(
          overflowInfo.sw <= overflowInfo.cw,
          `${vp.name} görünümünde yatay taşma olmamalı (sw=${overflowInfo.sw}, cw=${overflowInfo.cw}, offenders=${overflowInfo.offenders.join(", ")}).`
        );
        if (process.env.VERIFY_SHOTS_DIR && vp.width === 390) {
          await page.screenshot({ path: join(process.env.VERIFY_SHOTS_DIR, "mobile-390.png"), fullPage: true });
        }
      }

      await context.close();

      // 3. Record crisp 960x540 docs/assets/demo.gif
      rmSync(FRAMES_DIR, { recursive: true, force: true });
      mkdirSync(FRAMES_DIR, { recursive: true });
      mkdirSync(resolve("docs/assets"), { recursive: true });

      const demoCtx = await browser.newContext({
        viewport: { width: 960, height: 540 },
        deviceScaleFactor: 1,
        colorScheme: "light",
      });
      const demoPage = await demoCtx.newPage();
      demoPage.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      demoPage.on("pageerror", (err) => pageErrors.push(err.message));

      await demoPage.goto(BASE_URL, { waitUntil: "networkidle" });
      await demoPage.waitForTimeout(350);

      let frameIdx = 0;
      const snap = async (repeat = 1) => {
        const firstPath = join(FRAMES_DIR, `frame_${String(frameIdx).padStart(4, "0")}.png`);
        await demoPage.screenshot({ path: firstPath, type: "png" });
        frameIdx += 1;
        for (let r = 1; r < repeat; r += 1) {
          const dupPath = join(FRAMES_DIR, `frame_${String(frameIdx).padStart(4, "0")}.png`);
          await demoPage.screenshot({ path: dupPath, type: "png" });
          frameIdx += 1;
        }
      };

      // Scene 1: Initial parabola & line in crisp light mode (hold)
      await snap(4);

      // Scene 2: Move mouse tracer across canvas
      const box = await demoPage.locator("#graph-canvas").boundingBox();
      if (box) {
        for (const frac of [0.35, 0.48, 0.62]) {
          await demoPage.mouse.move(box.x + box.width * frac, box.y + box.height * 0.45);
          await demoPage.waitForTimeout(60);
          await snap(2);
        }
      }

      // Scene 3: Switch to Trig Wave preset (includes derivative dashed curve!)
      await demoPage.locator('[data-preset-id="trig-wave"]').click();
      await demoPage.waitForTimeout(120);
      await snap(4);

      // Scene 4: Animate parameter a slider live
      for (const val of ["2.6", "3.2", "1.4", "2.2"]) {
        await demoPage.locator('[data-param-range="a"]').fill(val);
        await demoPage.locator('[data-param-range="a"]').dispatchEvent("input");
        await demoPage.waitForTimeout(70);
        await snap(2);
      }

      // Scene 5: Toggle Dark OLED Theme
      await demoPage.locator("#quick-theme-btn").click();
      await demoPage.waitForTimeout(120);
      await snap(4);

      // Scene 6: Damped physics oscillation in dark mode
      await demoPage.locator('[data-preset-id="damped-osc"]').click();
      await demoPage.waitForTimeout(120);
      await snap(4);

      // Scene 7: Quadratic Step-by-Step Solver
      await demoPage.locator("#tab-denklem").click();
      await demoPage.waitForSelector("#quad-output .step-item");
      await demoPage.waitForTimeout(120);
      await snap(5);

      // Scene 8: 3x3 Matrix Solver
      await demoPage.locator("#tab-matris").click();
      await demoPage.waitForSelector("#matrix-output .step-item");
      await demoPage.locator('[data-mat-size="3"]').click();
      await demoPage.waitForTimeout(120);
      await snap(5);

      // Scene 9: SI Units Converter
      await demoPage.locator("#tab-birimler").click();
      await demoPage.waitForSelector("#si-output");
      await demoPage.locator('[data-si-cat="energy"]').click();
      await demoPage.waitForTimeout(120);
      await snap(4);

      await demoCtx.close();

      // Encode 960x540 crisp GIF with ffmpeg palettegen + paletteuse
      const palettePath = join(FRAMES_DIR, "palette.png");
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-framerate",
          "5",
          "-i",
          join(FRAMES_DIR, "frame_%04d.png"),
          "-vf",
          "scale=960:540:flags=lanczos,palettegen=stats_mode=diff",
          palettePath,
        ],
        { stdio: "pipe" }
      );
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-framerate",
          "5",
          "-i",
          join(FRAMES_DIR, "frame_%04d.png"),
          "-i",
          palettePath,
          "-lavfi",
          "scale=960:540:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3",
          DEMO_GIF_PATH,
        ],
        { stdio: "pipe" }
      );

      rmSync(FRAMES_DIR, { recursive: true, force: true });

      const gifSizeKb = (statSync(DEMO_GIF_PATH).size / 1024).toFixed(1);
      assert(consoleErrors.length === 0, `Konsol hataları bulundu: ${consoleErrors.join(" | ")}`);
      assert(pageErrors.length === 0, `Sayfa hataları bulundu: ${pageErrors.join(" | ")}`);
      assert(failedRequests.length === 0, `Başarısız ağ istekleri: ${failedRequests.join(" | ")}`);

      console.log("Playwright doğrulaması BAŞARILI:");
      console.log("  - Konsol hatası: 0");
      console.log("  - Sayfa hatası: 0");
      console.log("  - Başarısız istek: 0");
      console.log("  - Masaüstü (1280x800), Tablet (768x1024), Mobil (390x844, 320x568): taşma yok");
      console.log(`  - Demo GIF üretildi: docs/assets/demo.gif (960x540, ${gifSizeKb} kB)`);
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
