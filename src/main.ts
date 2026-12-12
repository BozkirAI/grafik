// BozkırEdu Grafik — Main Entrypoint

import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/plus-jakarta-sans/wght-italic.css";
import "@fontsource-variable/jetbrains-mono";
import "./styles/main.css";

import { GRAPH_PRESETS } from "./graph/presets";
import { icons } from "./lib/icons";
import { registerServiceWorker, subscribeOnlineStatus } from "./lib/pwa";
import {
  deleteSavedWorkspace,
  downloadBackupJson,
  listSavedWorkspaces,
  loadDraftState,
  parseBackupJson,
  putSavedWorkspace,
  saveDraftState,
  type GraphWorkspaceSnapshot,
} from "./lib/storage";
import {
  applyThemePreset,
  getInitialThemePreset,
  listenThemeStorage,
  saveThemePreset,
  toggleLightDarkTheme,
  type ThemePresetId,
} from "./lib/theme";
import { createThemeDialog, createWorkspaceDialog } from "./ui/dialogs";
import { createGraphView } from "./ui/graphView";

type StudioTabId = "grafik" | "denklem" | "matris" | "birimler" | "aciklayici";

interface TabDef {
  id: StudioTabId;
  label: string;
  icon: () => string;
}

const STUDIO_TABS: readonly TabDef[] = [
  { id: "grafik", label: "Grafik Çizici", icon: () => icons.graph(15) },
  { id: "denklem", label: "2. Derece Denklem", icon: () => icons.quadratic(15) },
  { id: "matris", label: "Matris (2×2 / 3×3)", icon: () => icons.matrix(15) },
  { id: "birimler", label: "SI Birimler", icon: () => icons.units(15) },
  { id: "aciklayici", label: "AI Açıklayıcı", icon: () => icons.spark(15) },
];

function createDefaultSnapshot(): GraphWorkspaceSnapshot {
  const first = GRAPH_PRESETS[0]!;
  return {
    angleMode: first.angleMode,
    params: { ...first.params },
    viewport: { ...first.viewport },
    showGrid: true,
    showMarkers: true,
    functions: first.functions.map((f, idx) => ({
      id: `fn-${idx + 1}`,
      expression: f.expression,
      colorIndex: idx,
      visible: true,
      showDerivative: Boolean(f.showDerivative),
    })),
  };
}

function dismissBootCurtain(): void {
  const curtain = document.getElementById("boot-curtain");
  if (!curtain) return;
  requestAnimationFrame(() => {
    curtain.classList.add("boot-done");
    setTimeout(() => {
      curtain.remove();
    }, 260);
  });
}

function bootstrap(): void {
  const root = document.getElementById("app");
  if (!root) return;

  let activePreset: ThemePresetId = getInitialThemePreset();
  applyThemePreset(activePreset, false);

  let activeTab: StudioTabId = "grafik";
  let isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

  const initialSnapshot = loadDraftState() ?? createDefaultSnapshot();

  root.innerHTML = `
    <div class="app-shell">
      <div id="live-announcer" class="sr-only" role="status" aria-live="polite"></div>

      <header class="glass-header no-print">
        <div class="header-inner">
          <button type="button" class="brand-wordmark" id="brand-home-btn" aria-label="BozkırEdu Grafik ana görünüm">
            <span class="brand-text"><span class="brand-light">Bozkır</span><span class="brand-emphasis">Edu</span></span>
            <span class="brand-chip">Grafik</span>
          </button>

          <div class="header-actions">
            <span id="offline-indicator" class="offline-pill" ${isOnline ? "hidden" : ""}>
              ${icons.wifiOff(14)} <span>Çevrimdışı</span>
            </span>
            <button type="button" class="btn btn-subtle" id="open-workspaces-btn" title="Kayıtlı çalışmalar ve JSON yedekleme">
              ${icons.folder(15)} <span class="hide-sm">Çalışmalar</span>
            </button>
            <button type="button" class="btn btn-subtle" id="open-themes-btn" title="10 BozkırEdu teması">
              ${icons.palette(15)} <span class="hide-sm">Temalar</span>
            </button>
            <button type="button" class="btn btn-subtle btn-icon" id="quick-theme-btn" aria-label="Koyu ve açık tema arasında geçiş yap" title="Hızlı koyu / açık tema">
              ${icons.contrast(16)}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" class="main-wrap">
        <div class="studio-nav-wrap no-print">
          <nav class="header-nav" role="tablist" aria-label="Stüdyo modülleri" id="studio-tablist">
            ${STUDIO_TABS.map(
              (tab) => `
              <button
                type="button"
                role="tab"
                class="nav-tab"
                id="tab-${tab.id}"
                aria-selected="${tab.id === activeTab ? "true" : "false"}"
                tabindex="${tab.id === activeTab ? "0" : "-1"}"
                data-tab="${tab.id}"
              >
                ${tab.icon()}
                <span>${tab.label}</span>
              </button>`
            ).join("")}
          </nav>

          <span class="chip font-mono">Sunucusuz · %100 Çevrimdışı PWA</span>
        </div>

        <div id="studio-view" role="tabpanel" aria-labelledby="tab-grafik"></div>
      </main>

      <footer class="app-footer no-print">
        <div class="footer-inner">
          <div class="footer-row">
            <strong style="font-size:0.86rem">BozkırEdu Grafik — Türkçe Bilimsel Grafik Çizici ve Denklem Stüdyosu</strong>
            <div class="footer-links">
              <button type="button" data-footer-tab="grafik">Grafik Çizici</button>
              <button type="button" data-footer-tab="denklem">Denklem Çözücü</button>
              <button type="button" data-footer-tab="matris">Matris Çözücü</button>
              <button type="button" data-footer-tab="birimler">SI Birimler</button>
              <button type="button" data-footer-tab="aciklayici">OpenRouter BYOK</button>
              <a href="https://mtal.bozkiredu.org" target="_blank" rel="noopener noreferrer">BozkırEdu MTAL</a>
              <a href="https://github.com/BozkirAI" target="_blank" rel="noopener noreferrer">BozkırAI GitHub</a>
            </div>
          </div>
          <p class="footer-muted">
            Ücretsiz, reklamsız, açık kaynak (MIT Lisansı). Geliştirici: Deniz Çınar Güven (BozkırAI / BozkırEdu). Tüm hesaplamalar ve kayıtlar yalnızca tarayıcınızda çalışır.
          </p>
        </div>
      </footer>
    </div>
  `;

  const announcerEl = root.querySelector<HTMLElement>("#live-announcer")!;
  const viewContainer = root.querySelector<HTMLElement>("#studio-view")!;
  const tabList = root.querySelector<HTMLElement>("#studio-tablist")!;
  const offlinePill = root.querySelector<HTMLElement>("#offline-indicator")!;

  const announce = (message: string) => {
    announcerEl.textContent = "";
    requestAnimationFrame(() => {
      announcerEl.textContent = message;
    });
  };

  const graphView = createGraphView(
    initialSnapshot,
    (snap) => saveDraftState(snap),
    announce
  );

  const toolsBridge = {
    plotExpressions(expressions: string[], params?: { a?: number; b?: number; c?: number }) {
      graphView.loadFunctionsFromTool(expressions, params);
      void switchTab("grafik");
    },
    announce,
  };

  const switchTab = async (nextTab: StudioTabId) => {
    if (activeTab === "grafik" && nextTab !== "grafik") {
      graphView.unmount();
    }
    activeTab = nextTab;

    tabList.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((btn) => {
      const selected = btn.dataset.tab === nextTab;
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      btn.tabIndex = selected ? 0 : -1;
    });
    viewContainer.setAttribute("aria-labelledby", `tab-${nextTab}`);

    if (nextTab === "grafik") {
      graphView.mount(viewContainer);
      return;
    }

    if (nextTab === "denklem" || nextTab === "matris" || nextTab === "birimler") {
      viewContainer.innerHTML = `<div class="status-banner" role="status" aria-busy="true">Modül yükleniyor...</div>`;
      const mod = await import("./tools/toolsViews");
      if (activeTab !== nextTab) return;
      if (nextTab === "denklem") mod.mountQuadraticView(viewContainer, toolsBridge);
      else if (nextTab === "matris") mod.mountMatrixView(viewContainer, toolsBridge);
      else mod.mountSiUnitsView(viewContainer);
      return;
    }

    if (nextTab === "aciklayici") {
      viewContainer.innerHTML = `<div class="status-banner" role="status" aria-busy="true">OpenRouter modülü yükleniyor...</div>`;
      const mod = await import("./ai/openrouterView");
      if (activeTab !== nextTab) return;
      mod.mountOpenRouterView(viewContainer, {
        getGraphContext: () => ({
          snapshot: graphView.getSnapshot(),
          ...graphView.getAnalysis(),
        }),
        announce,
      });
    }
  };

  // Tab click & roving tabindex keyboard navigation (WCAG APG)
  const tabButtons = [...tabList.querySelectorAll<HTMLButtonElement>("[data-tab]")];
  tabButtons.forEach((btn, index) => {
    btn.addEventListener("click", () => {
      void switchTab(btn.dataset.tab as StudioTabId);
    });
    btn.addEventListener("keydown", (e) => {
      let targetIdx: number | null = null;
      if (e.key === "ArrowRight") targetIdx = (index + 1) % tabButtons.length;
      else if (e.key === "ArrowLeft") targetIdx = (index - 1 + tabButtons.length) % tabButtons.length;
      else if (e.key === "Home") targetIdx = 0;
      else if (e.key === "End") targetIdx = tabButtons.length - 1;

      if (targetIdx !== null) {
        e.preventDefault();
        const nextBtn = tabButtons[targetIdx]!;
        nextBtn.focus();
        void switchTab(nextBtn.dataset.tab as StudioTabId);
      }
    });
  });

  root.querySelector("#brand-home-btn")?.addEventListener("click", () => {
    void switchTab("grafik");
  });

  root.querySelectorAll<HTMLButtonElement>("[data-footer-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      void switchTab(btn.dataset.footerTab as StudioTabId);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  // Theme dialog & quick toggle
  const themeDialog = createThemeDialog((nextPreset) => {
    activePreset = saveThemePreset(nextPreset).id;
    graphView.refreshTheme();
    announce(`Tema değiştirildi: ${nextPreset}`);
  });

  root.querySelector("#open-themes-btn")?.addEventListener("click", () => {
    themeDialog.open(activePreset);
  });

  root.querySelector("#quick-theme-btn")?.addEventListener("click", () => {
    const meta = toggleLightDarkTheme(activePreset);
    activePreset = meta.id;
    graphView.refreshTheme();
    announce(`${meta.mode === "dark" ? "Koyu" : "Açık"} tema etkinleştirildi.`);
  });

  listenThemeStorage((meta) => {
    activePreset = meta.id;
    graphView.refreshTheme();
  });

  // Saved Workspaces & JSON Backup dialog
  const workspaceDialog = createWorkspaceDialog({
    getWorkspaces: () => listSavedWorkspaces(),
    async onSaveCurrent(title) {
      await putSavedWorkspace({
        id: `ws-${Date.now()}`,
        title,
        updatedAt: new Date().toISOString(),
        snapshot: graphView.getSnapshot(),
      });
      announce(`"${title}" çalışması kaydedildi.`);
    },
    onLoadWorkspace(workspace) {
      graphView.loadSnapshot(workspace.snapshot);
      if (activeTab !== "grafik") {
        void switchTab("grafik");
      }
      announce(`"${workspace.title}" çalışması yüklendi.`);
    },
    async onDeleteWorkspace(id) {
      await deleteSavedWorkspace(id);
      announce("Kayıtlı çalışma silindi.");
    },
    async onExportBackup() {
      const saved = await listSavedWorkspaces();
      downloadBackupJson(graphView.getSnapshot(), saved);
      announce("JSON yedek dosyası indirildi.");
    },
    async onImportBackup(file) {
      try {
        const text = await file.text();
        const parsed = parseBackupJson(text);
        if (!parsed.ok) {
          return { ok: false, message: parsed.error };
        }
        for (const ws of parsed.bundle.savedWorkspaces) {
          await putSavedWorkspace(ws);
        }
        graphView.loadSnapshot(parsed.bundle.current);
        if (activeTab !== "grafik") {
          void switchTab("grafik");
        }
        announce("JSON yedek başarıyla içe aktarıldı.");
        return {
          ok: true,
          message: `Yedek yüklendi (${parsed.bundle.savedWorkspaces.length} kayıtlı çalışma geri getirildi).`,
        };
      } catch {
        return { ok: false, message: "Dosya okunurken bir hata oluştu." };
      }
    },
  });

  root.querySelector("#open-workspaces-btn")?.addEventListener("click", () => {
    void workspaceDialog.open();
  });

  // Online/offline banner
  subscribeOnlineStatus((online) => {
    isOnline = online;
    offlinePill.hidden = isOnline;
    if (!isOnline) {
      announce("Çevrimdışı moda geçildi. Tüm yerel hesaplamalar çalışmaya devam eder.");
    }
  });

  // Initial mount
  graphView.mount(viewContainer);
  registerServiceWorker();
  dismissBootCurtain();
}

bootstrap();
