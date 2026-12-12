// Lazy-loaded UI view for optional Free OpenRouter BYOK + keyless prompt copy

import { icons } from "../lib/icons";
import type { GraphWorkspaceSnapshot } from "../lib/storage";
import type { IntersectionPoint, RootPoint } from "../math/analysis";
import { escHtml } from "../ui/dom";
import {
  BUILTIN_OPENROUTER_MODELS,
  buildExplanationPrompt,
  clearOpenRouterKey,
  DEFAULT_OPENROUTER_MODEL,
  fetchFreeOpenRouterModels,
  loadOpenRouterConfig,
  requestOpenRouterExplanation,
  saveOpenRouterConfig,
  type OpenRouterModelOption,
} from "./openrouter";

export interface OpenRouterViewBridge {
  getGraphContext: () => {
    snapshot: GraphWorkspaceSnapshot;
    roots: RootPoint[];
    intersections: IntersectionPoint[];
  };
  announce: (msg: string) => void;
}

export function mountOpenRouterView(
  container: HTMLElement,
  bridge: OpenRouterViewBridge
): void {
  let config = loadOpenRouterConfig();
  let models: OpenRouterModelOption[] = [...BUILTIN_OPENROUTER_MODELS];
  let question = "";
  let responseText = "";
  let statusMsg: { kind: "info" | "ok" | "error"; text: string } | null = null;
  let isLoadingModels = false;
  let isGenerating = false;
  let activeAbort: AbortController | null = null;

  const getCurrentPrompt = () => {
    const { snapshot, roots, intersections } = bridge.getGraphContext();
    return buildExplanationPrompt({
      functions: snapshot.functions,
      params: snapshot.params,
      angleMode: snapshot.angleMode,
      viewport: snapshot.viewport,
      roots,
      intersections,
      question,
    });
  };

  const renderStatus = () => {
    const box = container.querySelector<HTMLElement>("#or-status");
    if (!box) return;
    if (!statusMsg) {
      box.innerHTML = "";
      return;
    }
    const cls =
      statusMsg.kind === "error"
        ? "status-banner status-banner-error"
        : statusMsg.kind === "ok"
          ? "status-banner status-banner-ok"
          : "status-banner";
    box.innerHTML = `<div class="${cls}" role="status">${escHtml(statusMsg.text)}</div>`;
  };

  const renderPromptPreview = () => {
    const pre = container.querySelector<HTMLElement>("#or-prompt-preview");
    if (pre) {
      pre.textContent = getCurrentPrompt();
    }
  };

  const renderModelOptions = () => {
    const select = container.querySelector<HTMLSelectElement>("#or-model-select");
    if (!select) return;
    select.innerHTML = models
      .map(
        (m) =>
          `<option value="${escHtml(m.id)}" ${m.id === config.selectedModel ? "selected" : ""}>${escHtml(m.label)}</option>`
      )
      .join("");
  };

  const renderResponse = () => {
    const out = container.querySelector<HTMLElement>("#or-response-area");
    if (!out) return;
    if (isGenerating) {
      out.innerHTML = `<div class="status-banner" role="status" aria-busy="true">OpenRouter yanıtı hazırlanıyor...</div>`;
      return;
    }
    if (!responseText) {
      out.innerHTML = `<div class="status-banner">Henüz bir açıklama üretilmedi. Anahtarın varsa "Açıklama Üret" düğmesini kullanabilir ya da anahtar olmadan "İstemi Kopyala" ile herhangi bir yapay zekâ sohbetine yapıştırabilirsin.</div>`;
      return;
    }
    out.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.5rem">
        <strong style="font-size:0.84rem">Model Açıklaması</strong>
        <button type="button" class="btn btn-subtle btn-sm" id="or-copy-answer">${icons.copy(14)} <span>Yanıtı Kopyala</span></button>
      </div>
      <div class="ai-response-box">${escHtml(responseText)}</div>
    `;
    out.querySelector("#or-copy-answer")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(responseText);
        statusMsg = { kind: "ok", text: "Model açıklaması panoya kopyalandı." };
        renderStatus();
        bridge.announce("Model açıklaması panoya kopyalandı.");
      } catch {
        statusMsg = { kind: "error", text: "Panoya erişilemedi. Metni elle seçip kopyalayabilirsiniz." };
        renderStatus();
      }
    });
  };

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h1 class="view-title">Ücretsiz OpenRouter BYOK Açıklayıcı</h1>
        <p class="view-subtitle">İsteğe bağlı grafik ve adım açıklayıcı. API anahtarınız yalnızca bu tarayıcıda saklanır; anahtarsız kullanıcılar hazır istemi tek tıkla kopyalayabilir.</p>
      </div>
    </div>

    <div class="tool-grid">
      <div class="panel-frame tool-card">
        <h2 class="section-card-title">${icons.key(16)} <span>OpenRouter Bağlantı Ayarları</span></h2>

        <div>
          <label for="or-api-key" class="field-label">OpenRouter API Anahtarı (isteğe bağlı, sadece tarayıcıda saklanır)</label>
          <div style="display:flex;gap:0.4rem">
            <input
              id="or-api-key"
              type="password"
              class="field-input font-mono"
              placeholder="sk-or-v1-..."
              autocomplete="off"
              value="${escHtml(config.apiKey)}"
            />
            <button type="button" class="btn btn-subtle btn-sm" id="or-clear-key" title="Tarayıcıdan anahtarı sil">Temizle</button>
          </div>
        </div>

        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;margin-bottom:0.3rem">
            <label for="or-model-select" class="field-label" style="margin:0">Ücretsiz Model Seçimi</label>
            <button type="button" class="btn btn-subtle btn-sm" id="or-refresh-models">
              ${icons.refresh(13)} <span>Canlı Yenile</span>
            </button>
          </div>
          <select id="or-model-select" class="field-select font-mono"></select>
        </div>

        <div>
          <label for="or-custom-model" class="field-label">Özel Model Kimliği (doldurulursa üstteki seçimi geçersiz kılar)</label>
          <input
            id="or-custom-model"
            type="text"
            class="field-input font-mono"
            placeholder="Örn: openrouter/free veya model-adi:free"
            value="${escHtml(config.customModel)}"
          />
        </div>

        <div>
          <label for="or-question" class="field-label">Özel Soru (isteğe bağlı)</label>
          <textarea
            id="or-question"
            class="field-textarea"
            placeholder="Örn: Bu fonksiyonların türevini ve kesişim noktalarının geometrik anlamını açıkla."
          ></textarea>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.5rem">
          <button type="button" class="btn btn-ink" id="or-run-btn">
            ${icons.spark(15)} <span>Açıklama Üret</span>
          </button>
          <button type="button" class="btn btn-outline" id="or-copy-prompt">
            ${icons.copy(15)} <span>İstemi Kopyala (Anahtarsız)</span>
          </button>
        </div>

        <div id="or-status"></div>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.9rem;min-width:0">
        <div class="panel-frame tool-card">
          <div class="section-card-head">
            <h2 class="section-card-title">${icons.copy(15)} <span>Hazır Grafik İstemi Önizlemesi</span></h2>
            <span class="chip font-mono">Çevrimdışı hazır</span>
          </div>
          <pre id="or-prompt-preview" class="ai-response-box font-mono" style="margin:0;font-size:0.78rem"></pre>
        </div>

        <div class="panel-frame tool-card">
          <h2 class="section-card-title">${icons.spark(15)} <span>Açıklama Çıktısı</span></h2>
          <div id="or-response-area" aria-live="polite"></div>
        </div>
      </div>
    </div>
  `;

  renderModelOptions();
  renderPromptPreview();
  renderResponse();

  const keyInput = container.querySelector<HTMLInputElement>("#or-api-key")!;
  const modelSelect = container.querySelector<HTMLSelectElement>("#or-model-select")!;
  const customInput = container.querySelector<HTMLInputElement>("#or-custom-model")!;
  const questionInput = container.querySelector<HTMLTextAreaElement>("#or-question")!;
  const refreshBtn = container.querySelector<HTMLButtonElement>("#or-refresh-models")!;
  const runBtn = container.querySelector<HTMLButtonElement>("#or-run-btn")!;

  const persist = () => saveOpenRouterConfig(config);

  keyInput.addEventListener("input", () => {
    config.apiKey = keyInput.value;
    persist();
  });

  container.querySelector("#or-clear-key")?.addEventListener("click", () => {
    config.apiKey = "";
    keyInput.value = "";
    clearOpenRouterKey();
    statusMsg = { kind: "ok", text: "API anahtarı tarayıcıdan silindi." };
    renderStatus();
    bridge.announce("API anahtarı tarayıcıdan silindi.");
  });

  modelSelect.addEventListener("change", () => {
    config.selectedModel = modelSelect.value || DEFAULT_OPENROUTER_MODEL;
    persist();
  });

  customInput.addEventListener("input", () => {
    config.customModel = customInput.value;
    persist();
  });

  questionInput.addEventListener("input", () => {
    question = questionInput.value;
    renderPromptPreview();
  });

  refreshBtn.addEventListener("click", async () => {
    if (isLoadingModels) return;
    isLoadingModels = true;
    refreshBtn.disabled = true;
    statusMsg = { kind: "info", text: "openrouter.ai/api/v1/models üzerinden ücretsiz modeller alınıyor..." };
    renderStatus();
    try {
      const live = await fetchFreeOpenRouterModels();
      models = live;
      renderModelOptions();
      statusMsg = {
        kind: "ok",
        text: `Canlı liste güncellendi: ${models.length} ücretsiz model hazır.`,
      };
      bridge.announce(`${models.length} ücretsiz OpenRouter modeli yüklendi.`);
    } catch (err) {
      statusMsg = {
        kind: "error",
        text: err instanceof Error ? err.message : "Model listesi yenilenemedi.",
      };
    } finally {
      isLoadingModels = false;
      refreshBtn.disabled = false;
      renderStatus();
    }
  });

  container.querySelector("#or-copy-prompt")?.addEventListener("click", async () => {
    const prompt = getCurrentPrompt();
    try {
      await navigator.clipboard.writeText(prompt);
      statusMsg = {
        kind: "ok",
        text: "Grafik açıklama istemi panoya kopyalandı. İstediğiniz yapay zekâya yapıştırabilirsiniz.",
      };
      bridge.announce("Grafik açıklama istemi panoya kopyalandı.");
    } catch {
      statusMsg = {
        kind: "error",
        text: "Panoya otomatik kopyalanamadı. Sağdaki önizleme kutusundan metni seçip kopyalayın.",
      };
    }
    renderStatus();
  });

  runBtn.addEventListener("click", async () => {
    if (isGenerating) {
      activeAbort?.abort();
      return;
    }
    const modelId = config.customModel.trim() || config.selectedModel || DEFAULT_OPENROUTER_MODEL;
    const prompt = getCurrentPrompt();

    if (!config.apiKey.trim()) {
      statusMsg = {
        kind: "error",
        text: "API anahtarı girilmedi. Anahtarsız kullanım için 'İstemi Kopyala (Anahtarsız)' düğmesini kullanabilirsin.",
      };
      renderStatus();
      keyInput.focus();
      return;
    }

    isGenerating = true;
    activeAbort = new AbortController();
    runBtn.innerHTML = `${icons.x(15)} <span>İptal Et</span>`;
    statusMsg = { kind: "info", text: `${modelId} modelinden açıklama alınıyor...` };
    renderStatus();
    renderResponse();

    try {
      responseText = await requestOpenRouterExplanation(
        config.apiKey,
        modelId,
        prompt,
        activeAbort.signal
      );
      statusMsg = { kind: "ok", text: `Açıklama ${modelId} ile tamamlandı.` };
      bridge.announce("Yapay zekâ açıklaması hazır.");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        statusMsg = { kind: "info", text: "İstek iptal edildi." };
      } else {
        statusMsg = {
          kind: "error",
          text: err instanceof Error ? err.message : "Açıklama üretilirken hata oluştu.",
        };
      }
    } finally {
      isGenerating = false;
      activeAbort = null;
      runBtn.innerHTML = `${icons.spark(15)} <span>Açıklama Üret</span>`;
      renderStatus();
      renderResponse();
    }
  });
}
