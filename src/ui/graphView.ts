// Interactive Graphing Studio View (Canvas + Functions + Sliders + Presets + Roots/Intersections)

import {
  GraphCanvasEngine,
  type PlottableFunction,
  type TracerReadout,
} from "../graph/canvasEngine";
import { downloadGraphPng, downloadGraphSvg } from "../graph/exportGraph";
import {
  GRAPH_PRESETS,
  getCurveColor,
  type FunctionSlot,
  type GraphPreset,
  type ParameterConfig,
} from "../graph/presets";
import { icons } from "../lib/icons";
import type { GraphWorkspaceSnapshot } from "../lib/storage";
import {
  analyzeVisibleFunctions,
  formatNumber,
  type AnalyzableFunction,
  type IntersectionPoint,
  type RootPoint,
} from "../math/analysis";
import { compileExpression, type AngleMode } from "../math/parser";
import { escHtml } from "./dom";

export interface GraphViewController {
  mount: (container: HTMLElement) => void;
  unmount: () => void;
  getSnapshot: () => GraphWorkspaceSnapshot;
  getAnalysis: () => { roots: RootPoint[]; intersections: IntersectionPoint[] };
  loadSnapshot: (snapshot: GraphWorkspaceSnapshot) => void;
  loadFunctionsFromTool: (expressions: string[], params?: Partial<ParameterConfig>) => void;
  refreshTheme: () => void;
}

export function createGraphView(
  initial: GraphWorkspaceSnapshot,
  onStatePersist: (snap: GraphWorkspaceSnapshot) => void,
  onAnnounce: (msg: string) => void
): GraphViewController {
  let state: GraphWorkspaceSnapshot = structuredClone(initial);
  let activeFnId: string | null = state.functions[0]?.id ?? null;
  let focusedPoint: { x: number; y: number; label: string } | null = null;
  let roots: RootPoint[] = [];
  let intersections: IntersectionPoint[] = [];
  let compiledCache = new Map<string, ReturnType<typeof compileExpression>>();

  let containerEl: HTMLElement | null = null;
  let engine: GraphCanvasEngine | null = null;
  let animParam: keyof ParameterConfig | null = null;
  let animRaf: number | null = null;
  let animDir = 1;
  let animLastTs = 0;

  let hudEl: HTMLElement | null = null;
  let boundsEl: HTMLElement | null = null;
  let rootsListEl: HTMLElement | null = null;
  let interListEl: HTMLElement | null = null;
  let fnListEl: HTMLElement | null = null;

  const isDarkTheme = () => document.documentElement.dataset.theme === "dark";

  const compileAll = (): {
    plottable: PlottableFunction[];
    analyzable: AnalyzableFunction[];
    errors: Map<string, string>;
  } => {
    const dark = isDarkTheme();
    const plottable: PlottableFunction[] = [];
    const analyzable: AnalyzableFunction[] = [];
    const errors = new Map<string, string>();

    state.functions.forEach((slot, idx) => {
      const label = `f${idx + 1}`;
      const color = getCurveColor(slot.colorIndex, dark);
      const expr = slot.expression.trim();
      let res = compiledCache.get(expr);
      if (!res) {
        res = compileExpression(expr);
        if (compiledCache.size > 120) compiledCache.clear();
        compiledCache.set(expr, res);
      }

      if (res.ok) {
        plottable.push({
          id: slot.id,
          label,
          expression: slot.expression,
          color,
          visible: slot.visible,
          showDerivative: slot.showDerivative,
          evaluate: res.evaluate,
        });
        analyzable.push({
          id: slot.id,
          label,
          color,
          visible: slot.visible,
          evaluate: res.evaluate,
        });
      } else {
        errors.set(slot.id, res.error);
        plottable.push({
          id: slot.id,
          label,
          expression: slot.expression,
          color,
          visible: slot.visible,
          showDerivative: slot.showDerivative,
          evaluate: null,
        });
      }
    });

    return { plottable, analyzable, errors };
  };

  const renderAnalysisLists = () => {
    if (rootsListEl) {
      if (roots.length === 0) {
        rootsListEl.innerHTML = `<li style="font-size:0.78rem;color:var(--ink-muted)">Görünen aralıkta reel kök bulunamadı.</li>`;
      } else {
        rootsListEl.innerHTML = roots
          .map(
            (r, i) => `
          <li>
            <button type="button" class="point-chip" data-focus-root="${i}">
              <span style="width:8px;height:8px;border-radius:50%;background:${r.color};display:inline-block" aria-hidden="true"></span>
              <span>${escHtml(r.fnLabel)}: x = ${formatNumber(r.x, 3)}</span>
            </button>
          </li>`
          )
          .join("");

        rootsListEl.querySelectorAll<HTMLButtonElement>("[data-focus-root]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const r = roots[Number(btn.dataset.focusRoot)];
            if (!r) return;
            focusedPoint = { x: r.x, y: 0, label: `${r.fnLabel} kökü` };
            syncCanvasOnly();
            onAnnounce(`${r.fnLabel} kökü seçildi: x eşittir ${formatNumber(r.x, 3)}`);
          });
        });
      }
    }

    if (interListEl) {
      if (intersections.length === 0) {
        interListEl.innerHTML = `<li style="font-size:0.78rem;color:var(--ink-muted)">Görünür kesişim noktası yok.</li>`;
      } else {
        interListEl.innerHTML = intersections
          .map(
            (pt, i) => `
          <li>
            <button type="button" class="point-chip" data-focus-inter="${i}">
              <span aria-hidden="true">◆</span>
              <span>${escHtml(pt.label)}: (${formatNumber(pt.x, 3)}, ${formatNumber(pt.y, 3)})</span>
            </button>
          </li>`
          )
          .join("");

        interListEl.querySelectorAll<HTMLButtonElement>("[data-focus-inter]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const pt = intersections[Number(btn.dataset.focusInter)];
            if (!pt) return;
            focusedPoint = { x: pt.x, y: pt.y, label: pt.label };
            syncCanvasOnly();
            onAnnounce(`Kesişim noktası seçildi: ${formatNumber(pt.x, 3)}, ${formatNumber(pt.y, 3)}`);
          });
        });
      }
    }
  };

  const renderTracerHud = (readout: TracerReadout | null) => {
    if (!hudEl) return;
    if (!readout) {
      hudEl.innerHTML = `<span>İmleci grafik üzerinde gezdirerek koordinat ve eğim ölç</span>`;
      return;
    }
    const parts: string[] = [`<span>x = ${formatNumber(readout.worldX, 3)}</span>`];
    if (readout.snappedFnLabel && readout.snappedY !== null) {
      parts.push(
        `<span style="display:inline-flex;align-items:center;gap:0.3rem"><span style="width:8px;height:8px;border-radius:50%;background:${readout.snappedColor};display:inline-block"></span>${escHtml(readout.snappedFnLabel)}(x) = ${formatNumber(readout.snappedY, 4)}</span>`
      );
      if (readout.snappedSlope !== null) {
        parts.push(`<span>${escHtml(readout.snappedFnLabel)}'(x) ≈ ${formatNumber(readout.snappedSlope, 3)}</span>`);
      }
    } else {
      parts.push(`<span>y = ${formatNumber(readout.worldY, 3)}</span>`);
    }
    hudEl.innerHTML = parts.join("");
  };

  const syncBoundsText = () => {
    if (!boundsEl) return;
    const { xMin, xMax, yMin, yMax } = state.viewport;
    boundsEl.textContent = `x: [${formatNumber(xMin, 2)}, ${formatNumber(xMax, 2)}] · y: [${formatNumber(yMin, 2)}, ${formatNumber(yMax, 2)}]`;
  };

  const syncCanvasOnly = () => {
    const { plottable, analyzable } = compileAll();
    const res = analyzeVisibleFunctions(
      analyzable,
      state.params,
      state.angleMode,
      state.viewport.xMin,
      state.viewport.xMax,
      state.viewport.yMin,
      state.viewport.yMax
    );
    roots = res.roots;
    intersections = res.intersections;

    engine?.setState({
      viewport: state.viewport,
      functions: plottable,
      params: state.params,
      angleMode: state.angleMode,
      roots,
      intersections,
      showGrid: state.showGrid,
      showMarkers: state.showMarkers,
      activeFnId,
      focusedPoint,
    });
    renderAnalysisLists();
    syncBoundsText();
  };

  const persistAndSync = () => {
    onStatePersist(structuredClone(state));
    syncCanvasOnly();
  };

  const renderFunctionRows = () => {
    if (!fnListEl) return;
    const dark = isDarkTheme();
    const { errors } = compileAll();

    fnListEl.innerHTML = state.functions
      .map((slot, idx) => {
        const label = `f${idx + 1}`;
        const color = getCurveColor(slot.colorIndex, dark);
        const err = errors.get(slot.id);
        const errId = `fn-err-${slot.id}`;
        const inputId = `fn-expr-${slot.id}`;
        return `
        <div class="fn-row ${slot.id === activeFnId ? "fn-row-active" : ""}" data-fn-row="${slot.id}">
          <div class="fn-row-top">
            <span class="fn-swatch" style="background:${color}" title="${label}(x)">${label}</span>
            <label for="${inputId}" class="sr-only">${label}(x) fonksiyon ifadesi</label>
            <input
              id="${inputId}"
              type="text"
              class="fn-input"
              value="${escHtml(slot.expression)}"
              placeholder="Örn: a*sin(b*x) + c"
              spellcheck="false"
              autocomplete="off"
              aria-invalid="${err ? "true" : "false"}"
              ${err ? `aria-describedby="${errId}"` : ""}
              data-fn-input="${slot.id}"
            />
            <button
              type="button"
              class="btn btn-subtle btn-icon-sm"
              data-fn-visible="${slot.id}"
              aria-label="${label} eğrisini ${slot.visible ? "gizle" : "göster"}"
              aria-pressed="${slot.visible ? "true" : "false"}"
              title="${slot.visible ? "Gizle" : "Göster"}"
            >
              ${slot.visible ? icons.eye(14) : icons.eyeOff(14)}
            </button>
            ${
              state.functions.length > 1
                ? `<button type="button" class="btn btn-subtle btn-icon-sm" data-fn-remove="${slot.id}" aria-label="${label} fonksiyonunu sil" title="Sil">${icons.trash(14)}</button>`
                : ""
            }
          </div>
          <div class="fn-row-meta">
            <button
              type="button"
              class="fn-toggle-pill"
              data-fn-deriv="${slot.id}"
              aria-pressed="${slot.showDerivative ? "true" : "false"}"
            >
              <span>${label}'(x) Türev</span>
            </button>
            ${err ? `<span id="${errId}" class="fn-error" role="alert">${escHtml(err)}</span>` : `<span style="font-size:0.72rem;color:var(--ink-muted)" class="font-mono">${slot.showDerivative ? "Kesikli eğri aktif" : "Hazır"}</span>`}
          </div>
        </div>`;
      })
      .join("");

    fnListEl.querySelectorAll<HTMLInputElement>("[data-fn-input]").forEach((input) => {
      input.addEventListener("focus", () => {
        activeFnId = input.dataset.fnInput ?? null;
      });
      input.addEventListener("input", () => {
        const id = input.dataset.fnInput!;
        const slot = state.functions.find((f) => f.id === id);
        if (!slot) return;
        slot.expression = input.value;
        focusedPoint = null;
        const compiled = compileExpression(slot.expression);
        const row = input.closest("[data-fn-row]");
        const meta = row?.querySelector(".fn-row-meta");
        const errSpan = meta?.querySelector(".fn-error, span:last-child");
        if (!compiled.ok) {
          input.setAttribute("aria-invalid", "true");
          if (errSpan) {
            errSpan.className = "fn-error";
            errSpan.textContent = compiled.error;
          }
        } else {
          input.setAttribute("aria-invalid", "false");
          if (errSpan) {
            errSpan.className = "font-mono";
            errSpan.setAttribute("style", "font-size:0.72rem;color:var(--ink-muted)");
            errSpan.textContent = slot.showDerivative ? "Kesikli eğri aktif" : "Hazır";
          }
        }
        persistAndSync();
      });
    });

    fnListEl.querySelectorAll<HTMLButtonElement>("[data-fn-visible]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slot = state.functions.find((f) => f.id === btn.dataset.fnVisible);
        if (!slot) return;
        slot.visible = !slot.visible;
        renderFunctionRows();
        persistAndSync();
      });
    });

    fnListEl.querySelectorAll<HTMLButtonElement>("[data-fn-deriv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slot = state.functions.find((f) => f.id === btn.dataset.fnDeriv);
        if (!slot) return;
        slot.showDerivative = !slot.showDerivative;
        renderFunctionRows();
        persistAndSync();
      });
    });

    fnListEl.querySelectorAll<HTMLButtonElement>("[data-fn-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.functions.length <= 1) return;
        state.functions = state.functions.filter((f) => f.id !== btn.dataset.fnRemove);
        activeFnId = state.functions[0]?.id ?? null;
        focusedPoint = null;
        renderFunctionRows();
        persistAndSync();
      });
    });
  };

  const stopParamAnim = () => {
    animParam = null;
    if (animRaf !== null) {
      cancelAnimationFrame(animRaf);
      animRaf = null;
    }
    containerEl?.querySelectorAll<HTMLButtonElement>("[data-param-play]").forEach((btn) => {
      btn.setAttribute("aria-pressed", "false");
      btn.innerHTML = icons.play(13);
      btn.setAttribute("aria-label", `${btn.dataset.paramPlay} parametresini oynat`);
    });
  };

  const startParamAnim = (key: keyof ParameterConfig) => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      onAnnounce("Azaltılmış hareket tercihi açık olduğu için sürgü animasyonu kapalı.");
      return;
    }
    if (animParam === key) {
      stopParamAnim();
      return;
    }
    stopParamAnim();
    animParam = key;
    animLastTs = performance.now();

    const playBtn = containerEl?.querySelector<HTMLButtonElement>(`[data-param-play="${key}"]`);
    if (playBtn) {
      playBtn.setAttribute("aria-pressed", "true");
      playBtn.innerHTML = icons.pause(13);
      playBtn.setAttribute("aria-label", `${key} parametresini duraklat`);
    }

    const tick = (now: number) => {
      if (animParam !== key) return;
      const dt = Math.min(0.05, (now - animLastTs) / 1000);
      animLastTs = now;
      let next = state.params[key] + animDir * dt * 2.2;
      if (next >= 5) {
        next = 5;
        animDir = -1;
      } else if (next <= -5) {
        next = -5;
        animDir = 1;
      }
      const rounded = Math.round(next * 20) / 20;
      state.params[key] = rounded;
      const range = containerEl?.querySelector<HTMLInputElement>(`[data-param-range="${key}"]`);
      const num = containerEl?.querySelector<HTMLInputElement>(`[data-param-num="${key}"]`);
      if (range) range.value = String(rounded);
      if (num) num.value = String(rounded);
      syncCanvasOnly();
      animRaf = requestAnimationFrame(tick);
    };
    animRaf = requestAnimationFrame(tick);
  };

  const applyPreset = (preset: GraphPreset) => {
    stopParamAnim();
    state = {
      angleMode: preset.angleMode,
      params: { ...preset.params },
      viewport: { ...preset.viewport },
      showGrid: state.showGrid,
      showMarkers: state.showMarkers,
      functions: preset.functions.map((f, idx) => ({
        id: `fn-${idx + 1}-${Date.now()}`,
        expression: f.expression,
        colorIndex: idx,
        visible: true,
        showDerivative: Boolean(f.showDerivative),
      })),
    };
    activeFnId = state.functions[0]?.id ?? null;
    focusedPoint = null;
    if (containerEl) {
      mount(containerEl);
    }
    onStatePersist(structuredClone(state));
    onAnnounce(`"${preset.name}" ön ayarı yüklendi.`);
  };

  const getExportOptions = () => {
    const { plottable } = compileAll();
    const styles = getComputedStyle(document.documentElement);
    const size = engine?.getSize() ?? { width: 960, height: 540 };
    return {
      width: Math.max(800, size.width),
      height: Math.max(500, size.height),
      viewport: state.viewport,
      functions: plottable,
      params: state.params,
      angleMode: state.angleMode,
      roots,
      intersections,
      showGrid: state.showGrid,
      showMarkers: state.showMarkers,
      theme: {
        bg: styles.getPropertyValue("--canvas-bg").trim() || "#ffffff",
        gridMinor: styles.getPropertyValue("--canvas-grid-minor").trim() || "rgba(0,0,0,0.06)",
        gridMajor: styles.getPropertyValue("--canvas-grid-major").trim() || "rgba(0,0,0,0.14)",
        axis: styles.getPropertyValue("--canvas-axis").trim() || "#000000",
        label: styles.getPropertyValue("--canvas-label").trim() || "#4a4a4a",
        border: styles.getPropertyValue("--border-hairline").trim() || "#dcdcdc",
        invBg: styles.getPropertyValue("--inv-bg").trim() || "#000000",
        invInk: styles.getPropertyValue("--inv-ink").trim() || "#ffffff",
      },
    };
  };

  const mount = (container: HTMLElement) => {
    unmount();
    containerEl = container;

    const paramRows = (["a", "b", "c"] as const)
      .map(
        (key) => `
      <div class="param-item">
        <div class="param-head">
          <label for="param-range-${key}" class="param-name">${key} parametresi</label>
          <div style="display:flex;align-items:center;gap:0.35rem">
            <button
              type="button"
              class="btn btn-subtle btn-icon-sm"
              data-param-play="${key}"
              aria-label="${key} parametresini oynat"
              aria-pressed="false"
              title="Canlı oynat / duraklat"
            >
              ${icons.play(13)}
            </button>
            <input
              type="number"
              class="param-num-input"
              step="0.1"
              min="-20"
              max="20"
              value="${state.params[key]}"
              data-param-num="${key}"
              aria-label="${key} sayısal değeri"
            />
          </div>
        </div>
        <input
          id="param-range-${key}"
          type="range"
          class="param-range"
          min="-5"
          max="5"
          step="0.1"
          value="${Math.max(-5, Math.min(5, state.params[key]))}"
          data-param-range="${key}"
        />
      </div>`
      )
      .join("");

    const presetButtons = GRAPH_PRESETS.map(
      (p) => `
      <button type="button" class="preset-btn" data-preset-id="${p.id}">
        ${escHtml(p.name)}
      </button>`
    ).join("");

    container.innerHTML = `
      <h1 class="sr-only">BozkırEdu Grafik — Bilimsel Grafik Çizici</h1>
      <section class="graph-studio" aria-label="Bilimsel Grafik Çizici">
        <div class="graph-stage-col">
          <div class="panel-frame canvas-panel">
            <div class="canvas-toolbar" role="toolbar" aria-label="Grafik kontrolleri">
              <div class="canvas-toolbar-group">
                <button type="button" class="btn btn-subtle btn-sm" id="btn-zoom-in" aria-label="Yakınlaştır" title="Yakınlaştır (+)">${icons.plus(14)}<span class="hide-sm">Yaklaş</span></button>
                <button type="button" class="btn btn-subtle btn-sm" id="btn-zoom-out" aria-label="Uzaklaştır" title="Uzaklaştır (-)">${icons.minus(14)}<span class="hide-sm">Uzaklaş</span></button>
                <button type="button" class="btn btn-subtle btn-sm" id="btn-zoom-reset" aria-label="Görünümü sıfırla" title="Görünümü sıfırla (0)">${icons.reset(14)}<span class="hide-sm">Sıfırla</span></button>
                <button type="button" class="btn btn-subtle btn-sm" id="btn-aspect-11" title="Eşit eksen ölçeği (1:1)">1:1</button>
              </div>
              <div class="canvas-toolbar-group">
                <button type="button" class="btn btn-subtle btn-sm font-mono" id="btn-angle-mode" aria-pressed="${state.angleMode === "deg" ? "true" : "false"}" title="Trigonometrik açı birimi">${state.angleMode.toUpperCase()}</button>
                <button type="button" class="btn btn-subtle btn-sm" id="btn-toggle-grid" aria-pressed="${state.showGrid ? "true" : "false"}">Izgara</button>
                <button type="button" class="btn btn-subtle btn-sm" id="btn-toggle-markers" aria-pressed="${state.showMarkers ? "true" : "false"}">Noktalar</button>
                <button type="button" class="btn btn-subtle btn-sm" id="btn-export-svg">${icons.download(14)}<span>SVG</span></button>
                <button type="button" class="btn btn-ink btn-sm" id="btn-export-png">${icons.download(14)}<span>PNG</span></button>
              </div>
            </div>

            <div class="canvas-viewport" id="canvas-viewport" tabindex="0" role="application" aria-label="Etkileşimli koordinat düzlemi. Ok tuşlarıyla kaydırın, artı ve eksi tuşlarıyla yakınlaştırın.">
              <canvas id="graph-canvas" class="graph-canvas"></canvas>
              <div class="canvas-hud" id="canvas-hud" aria-live="off">
                <span>İmleci grafik üzerinde gezdirerek koordinat ve eğim ölç</span>
              </div>
            </div>

            <div class="canvas-statusbar">
              <span id="canvas-bounds" class="font-mono tabular-nums"></span>
              <span>Sürükle: kaydır · Tekerlek: yakınlaştır · <span class="kbd-cap">+</span> <span class="kbd-cap">-</span> <span class="kbd-cap">0</span></span>
            </div>
          </div>

          <div class="analysis-grid">
            <div class="surface-card section-card">
              <div class="section-card-head">
                <h2 class="section-card-title">${icons.crosshair(15)} <span>Kökler (f(x) = 0)</span></h2>
                <span class="chip font-mono">Otomatik</span>
              </div>
              <ul class="point-list" id="roots-list"></ul>
            </div>

            <div class="surface-card section-card">
              <div class="section-card-head">
                <h2 class="section-card-title">${icons.graph(15)} <span>Kesişim Noktaları</span></h2>
                <span class="chip font-mono">fᵢ ∩ fⱼ</span>
              </div>
              <ul class="point-list" id="intersections-list"></ul>
            </div>
          </div>
        </div>

        <aside class="graph-sidebar" aria-label="Fonksiyon ve parametre kontrolleri">
          <div class="panel-frame section-card">
            <div class="section-card-head">
              <h2 class="section-card-title">${icons.graph(15)} <span>Fonksiyonlar</span></h2>
              <button type="button" class="btn btn-ink btn-sm" id="btn-add-fn">
                ${icons.plus(14)} <span>Ekle</span>
              </button>
            </div>
            <div class="fn-list" id="fn-list"></div>
            <p style="margin:0;font-size:0.74rem;color:var(--ink-muted)">
              Örnekler: <code>sin(x)</code>, <code>cos(2x)</code>, <code>tan(x)</code>, <code>ln(x)</code>, <code>exp(-x)</code>, <code>|x-a|</code>, <code>a*x^2+b*x+c</code>
            </p>
          </div>

          <div class="surface-card section-card">
            <div class="section-card-head">
              <h2 class="section-card-title">${icons.sliders(15)} <span>Canlı Parametreler (a, b, c)</span></h2>
              <button type="button" class="btn btn-subtle btn-sm" id="btn-reset-params">Sıfırla</button>
            </div>
            <div class="param-list">${paramRows}</div>
          </div>

          <div class="surface-card section-card">
            <div class="section-card-head">
              <h2 class="section-card-title">Hazır Grafik Presetleri</h2>
            </div>
            <div class="preset-grid">${presetButtons}</div>
          </div>
        </aside>
      </section>
    `;

    hudEl = container.querySelector("#canvas-hud");
    boundsEl = container.querySelector("#canvas-bounds");
    rootsListEl = container.querySelector("#roots-list");
    interListEl = container.querySelector("#intersections-list");
    fnListEl = container.querySelector("#fn-list");

    const canvas = container.querySelector<HTMLCanvasElement>("#graph-canvas")!;
    const viewportEl = container.querySelector<HTMLElement>("#canvas-viewport")!;

    const { plottable } = compileAll();
    engine = new GraphCanvasEngine(
      canvas,
      viewportEl,
      {
        viewport: state.viewport,
        functions: plottable,
        params: state.params,
        angleMode: state.angleMode,
        roots,
        intersections,
        showGrid: state.showGrid,
        showMarkers: state.showMarkers,
        activeFnId,
        focusedPoint,
      },
      {
        onViewportChange: (next) => {
          state.viewport = next;
          syncCanvasOnly();
          onStatePersist(structuredClone(state));
        },
        onTracerChange: (readout) => {
          renderTracerHud(readout);
        },
      }
    );

    renderFunctionRows();
    syncCanvasOnly();

    // Keyboard navigation for canvas accessibility
    viewportEl.addEventListener("keydown", (e) => {
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        engine?.zoomBy(0.82);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        engine?.zoomBy(1.22);
      } else if (e.key === "0") {
        e.preventDefault();
        state.viewport = { xMin: -8, xMax: 8, yMin: -5.5, yMax: 5.5 };
        focusedPoint = null;
        persistAndSync();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        engine?.panByFraction(-0.1, 0);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        engine?.panByFraction(0.1, 0);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        engine?.panByFraction(0, 0.1);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        engine?.panByFraction(0, -0.1);
      }
    });

    container.querySelector("#btn-zoom-in")?.addEventListener("click", () => engine?.zoomBy(0.78));
    container.querySelector("#btn-zoom-out")?.addEventListener("click", () => engine?.zoomBy(1.28));
    container.querySelector("#btn-zoom-reset")?.addEventListener("click", () => {
      state.viewport = { xMin: -8, xMax: 8, yMin: -5.5, yMax: 5.5 };
      focusedPoint = null;
      persistAndSync();
      onAnnounce("Koordinat düzlemi sıfırlandı.");
    });
    container.querySelector("#btn-aspect-11")?.addEventListener("click", () => {
      engine?.equalizeAspect();
      onAnnounce("Eksen ölçeği 1:1 eşitlendi.");
    });

    container.querySelector<HTMLButtonElement>("#btn-angle-mode")?.addEventListener("click", (e) => {
      const nextMode: AngleMode = state.angleMode === "rad" ? "deg" : "rad";
      state.angleMode = nextMode;
      const btn = e.currentTarget as HTMLButtonElement;
      btn.textContent = nextMode.toUpperCase();
      btn.setAttribute("aria-pressed", nextMode === "deg" ? "true" : "false");
      persistAndSync();
      onAnnounce(`Açı birimi ${nextMode === "rad" ? "radyan" : "derece"} yapıldı.`);
    });

    container.querySelector<HTMLButtonElement>("#btn-toggle-grid")?.addEventListener("click", (e) => {
      state.showGrid = !state.showGrid;
      (e.currentTarget as HTMLButtonElement).setAttribute("aria-pressed", String(state.showGrid));
      persistAndSync();
    });

    container.querySelector<HTMLButtonElement>("#btn-toggle-markers")?.addEventListener("click", (e) => {
      state.showMarkers = !state.showMarkers;
      (e.currentTarget as HTMLButtonElement).setAttribute("aria-pressed", String(state.showMarkers));
      persistAndSync();
    });

    container.querySelector("#btn-export-svg")?.addEventListener("click", () => {
      downloadGraphSvg(getExportOptions());
      onAnnounce("Grafik SVG olarak indirildi.");
    });

    container.querySelector("#btn-export-png")?.addEventListener("click", () => {
      downloadGraphPng(getExportOptions())
        .then(() => onAnnounce("Grafik PNG olarak indirildi."))
        .catch(() => onAnnounce("PNG dışa aktarma başarısız oldu."));
    });

    container.querySelector("#btn-add-fn")?.addEventListener("click", () => {
      if (state.functions.length >= 6) {
        onAnnounce("En fazla 6 fonksiyon aynı anda çizilebilir.");
        return;
      }
      const nextSlot: FunctionSlot = {
        id: `fn-${Date.now()}`,
        expression: state.functions.length % 2 === 0 ? "sin(x)" : "0.5*x",
        colorIndex: state.functions.length,
        visible: true,
        showDerivative: false,
      };
      state.functions.push(nextSlot);
      activeFnId = nextSlot.id;
      renderFunctionRows();
      persistAndSync();
      const input = container.querySelector<HTMLInputElement>(`[data-fn-input="${nextSlot.id}"]`);
      input?.focus();
    });

    // Parameter bindings
    (["a", "b", "c"] as const).forEach((key) => {
      const range = container.querySelector<HTMLInputElement>(`[data-param-range="${key}"]`);
      const num = container.querySelector<HTMLInputElement>(`[data-param-num="${key}"]`);
      const playBtn = container.querySelector<HTMLButtonElement>(`[data-param-play="${key}"]`);

      range?.addEventListener("input", () => {
        const val = Number(range.value);
        if (!Number.isFinite(val)) return;
        state.params[key] = val;
        if (num) num.value = String(val);
        focusedPoint = null;
        persistAndSync();
      });

      num?.addEventListener("input", () => {
        const val = Number(num.value);
        if (!Number.isFinite(val)) return;
        state.params[key] = val;
        if (range) range.value = String(Math.max(-5, Math.min(5, val)));
        focusedPoint = null;
        persistAndSync();
      });

      playBtn?.addEventListener("click", () => startParamAnim(key));
    });

    container.querySelector("#btn-reset-params")?.addEventListener("click", () => {
      stopParamAnim();
      state.params = { a: 1, b: 1, c: 0 };
      (["a", "b", "c"] as const).forEach((key) => {
        const range = container.querySelector<HTMLInputElement>(`[data-param-range="${key}"]`);
        const num = container.querySelector<HTMLInputElement>(`[data-param-num="${key}"]`);
        if (range) range.value = String(state.params[key]);
        if (num) num.value = String(state.params[key]);
      });
      focusedPoint = null;
      persistAndSync();
      onAnnounce("Parametreler varsayılan değerlere döndürüldü.");
    });

    container.querySelectorAll<HTMLButtonElement>("[data-preset-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = GRAPH_PRESETS.find((p) => p.id === btn.dataset.presetId);
        if (preset) applyPreset(preset);
      });
    });
  };

  const unmount = () => {
    stopParamAnim();
    engine?.destroy();
    engine = null;
    containerEl = null;
  };

  return {
    mount,
    unmount,
    getSnapshot: () => structuredClone(state),
    getAnalysis: () => ({ roots, intersections }),
    loadSnapshot(snapshot: GraphWorkspaceSnapshot) {
      stopParamAnim();
      state = structuredClone(snapshot);
      activeFnId = state.functions[0]?.id ?? null;
      focusedPoint = null;
      if (containerEl) mount(containerEl);
      onStatePersist(structuredClone(state));
    },
    loadFunctionsFromTool(expressions: string[], params?: Partial<ParameterConfig>) {
      stopParamAnim();
      state.functions = expressions.map((expression, idx) => ({
        id: `tool-fn-${idx + 1}-${Date.now()}`,
        expression,
        colorIndex: idx,
        visible: true,
        showDerivative: false,
      }));
      if (params) {
        state.params = { ...state.params, ...params };
      }
      state.viewport = { xMin: -8, xMax: 8, yMin: -6, yMax: 6 };
      activeFnId = state.functions[0]?.id ?? null;
      focusedPoint = null;
      onStatePersist(structuredClone(state));
    },
    refreshTheme() {
      if (containerEl) {
        renderFunctionRows();
        syncCanvasOnly();
      }
    },
  };
}
