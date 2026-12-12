// Lazy-loaded UI views for Quadratic Equation Solver, 2x2/3x3 Matrix Solver, and SI Unit Converter

import { icons } from "../lib/icons";
import { formatNumber } from "../math/analysis";
import { escHtml } from "../ui/dom";
import { solveLinearSystem, type MatrixSize } from "./matrix";
import { solveQuadratic } from "./quadratic";
import { convertSiUnit, SI_CATEGORIES } from "./siUnits";

export interface ToolsBridge {
  plotExpressions: (expressions: string[], params?: { a?: number; b?: number; c?: number }) => void;
  announce: (msg: string) => void;
}

// 1. Quadratic Equation View
export function mountQuadraticView(container: HTMLElement, bridge: ToolsBridge): void {
  let a = 1;
  let b = -3;
  let c = -4;

  const renderResult = () => {
    const sol = solveQuadratic(a, b, c);
    const out = container.querySelector<HTMLElement>("#quad-output");
    if (!out) return;

    const metricsHtml = `
      <div class="metric-strip">
        <div class="metric-box">
          <div class="metric-label">Denklem</div>
          <div class="metric-value">${escHtml(sol.equationText)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Diskriminant (Δ)</div>
          <div class="metric-value tabular-nums">${sol.discriminant !== null ? formatNumber(sol.discriminant) : "—"}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Kökler</div>
          <div class="metric-value tabular-nums">${sol.rootsText.map(escHtml).join("<br/>")}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Tepe Noktası T(r, k)</div>
          <div class="metric-value tabular-nums">${sol.vertex ? `(${formatNumber(sol.vertex.x)}, ${formatNumber(sol.vertex.y)})` : "—"}</div>
        </div>
      </div>
    `;

    const stepsHtml = sol.steps
      .map(
        (step, idx) => `
      <li class="step-item">
        <span class="step-num">${idx + 1}</span>
        <div>
          <div class="step-body-title">${escHtml(step.title)}</div>
          <div class="step-body-formula">${escHtml(step.formula)}</div>
          <p class="step-body-note">${escHtml(step.note)}</p>
        </div>
      </li>`
      )
      .join("");

    out.innerHTML = `
      ${metricsHtml}
      <ol class="step-list">${stepsHtml}</ol>
    `;
  };

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h1 class="view-title">İkinci Derece Denklem Çözücü</h1>
        <p class="view-subtitle">Standart ax² + bx + c = 0 denklemini diskriminant, reel veya karmaşık kökler ve tepe noktasıyla adım adım çözer.</p>
      </div>
    </div>

    <div class="tool-grid">
      <div class="panel-frame tool-card">
        <h2 class="section-card-title">${icons.quadratic(16)} <span>Katsayılar</span></h2>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0.6rem">
          <div>
            <label for="quad-a" class="field-label">a (x²)</label>
            <input id="quad-a" type="number" step="any" class="field-input font-mono tabular-nums" value="${a}" />
          </div>
          <div>
            <label for="quad-b" class="field-label">b (x)</label>
            <input id="quad-b" type="number" step="any" class="field-input font-mono tabular-nums" value="${b}" />
          </div>
          <div>
            <label for="quad-c" class="field-label">c (sabit)</label>
            <input id="quad-c" type="number" step="any" class="field-input font-mono tabular-nums" value="${c}" />
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.4rem">
          <button type="button" class="preset-btn" data-q-sample="1,-3,-4">Δ &gt; 0 (İki kök)</button>
          <button type="button" class="preset-btn" data-q-sample="1,-4,4">Δ = 0 (Çakışık)</button>
          <button type="button" class="preset-btn" data-q-sample="1,2,5">Δ &lt; 0 (Karmaşık)</button>
          <button type="button" class="preset-btn" data-q-sample="0,2,-6">a = 0 (Doğrusal)</button>
        </div>

        <button type="button" class="btn btn-ink" id="quad-plot-btn">
          ${icons.graph(15)} <span>Parabolü Grafiğe Aktar</span>
        </button>
      </div>

      <div class="panel-frame tool-card" id="quad-output" aria-live="polite"></div>
    </div>
  `;

  const syncInputs = () => {
    const iA = container.querySelector<HTMLInputElement>("#quad-a")!;
    const iB = container.querySelector<HTMLInputElement>("#quad-b")!;
    const iC = container.querySelector<HTMLInputElement>("#quad-c")!;
    iA.value = String(a);
    iB.value = String(b);
    iC.value = String(c);
  };

  container.querySelector("#quad-a")?.addEventListener("input", (e) => {
    a = Number((e.target as HTMLInputElement).value);
    renderResult();
  });
  container.querySelector("#quad-b")?.addEventListener("input", (e) => {
    b = Number((e.target as HTMLInputElement).value);
    renderResult();
  });
  container.querySelector("#quad-c")?.addEventListener("input", (e) => {
    c = Number((e.target as HTMLInputElement).value);
    renderResult();
  });

  container.querySelectorAll<HTMLButtonElement>("[data-q-sample]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const parts = (btn.dataset.qSample ?? "").split(",").map(Number);
      a = parts[0] ?? 1;
      b = parts[1] ?? 0;
      c = parts[2] ?? 0;
      syncInputs();
      renderResult();
    });
  });

  container.querySelector("#quad-plot-btn")?.addEventListener("click", () => {
    bridge.plotExpressions(["a*x^2 + b*x + c"], { a, b, c });
    bridge.announce("Parabol grafik çiziciye aktarıldı.");
  });

  renderResult();
}

// 2. 2x2 and 3x3 Matrix Determinant & Linear System View
export function mountMatrixView(container: HTMLElement, bridge: ToolsBridge): void {
  let size: MatrixSize = 2;
  let matA: number[][] = [
    [2, 1, 0],
    [1, -1, 2],
    [0, 3, 1],
  ];
  let vecB: number[] = [5, 1, 7];

  const renderMatrixTable = (m: number[][], caption: string) => `
    <div>
      <div class="field-label">${escHtml(caption)}</div>
      <div class="data-table-wrap">
        <table class="data-table font-mono tabular-nums">
          <tbody>
            ${m
              .map(
                (row) =>
                  `<tr>${row.map((v) => `<td style="text-align:center">${formatNumber(v, 4)}</td>`).join("")}</tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const renderResult = () => {
    const sol = solveLinearSystem(size, matA, vecB);
    const out = container.querySelector<HTMLElement>("#matrix-output");
    if (!out) return;

    const varNames = size === 2 ? ["x", "y"] : ["x", "y", "z"];
    const statusLabel =
      sol.status === "unique"
        ? "Tek çözüm"
        : sol.status === "infinite"
          ? "Sonsuz çözüm"
          : "Çözümsüz";

    const solText = sol.solution
      ? sol.solution.map((v, i) => `${varNames[i]} = ${formatNumber(v, 4)}`).join(", ")
      : statusLabel;

    const stepsHtml = sol.steps
      .map(
        (step, idx) => `
      <li class="step-item">
        <span class="step-num">${idx + 1}</span>
        <div>
          <div class="step-body-title">${escHtml(step.title)}</div>
          <div class="step-body-formula">${escHtml(step.formula)}</div>
          <p class="step-body-note">${escHtml(step.note)}</p>
        </div>
      </li>`
      )
      .join("");

    out.innerHTML = `
      <div class="metric-strip">
        <div class="metric-box">
          <div class="metric-label">Determinant det(A)</div>
          <div class="metric-value tabular-nums">${formatNumber(sol.determinant, 4)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Sistem Durumu</div>
          <div class="metric-value">${escHtml(statusLabel)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Çözüm Vektörü</div>
          <div class="metric-value tabular-nums">${escHtml(solText)}</div>
        </div>
      </div>

      <ol class="step-list">${stepsHtml}</ol>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:0.8rem">
        ${renderMatrixTable(sol.transpose, "Transpoz (Aᵀ)")}
        ${
          sol.inverse
            ? renderMatrixTable(sol.inverse, "Ters Matris (A⁻¹)")
            : `<div class="status-banner">det(A) = 0 olduğu için ters matris (A⁻¹) tanımlı değildir.</div>`
        }
      </div>
    `;
  };

  const renderShell = () => {
    const varNames = size === 2 ? ["x", "y"] : ["x", "y", "z"];
    const cols = `repeat(${size}, minmax(56px, 1fr)) 22px minmax(58px, 1fr)`;

    const headerCells = [
      ...varNames.map((v) => `<div style="text-align:center;font-size:0.74rem;font-weight:700;color:var(--ink-secondary)">${v}</div>`),
      `<div style="text-align:center;font-size:0.74rem;color:var(--ink-muted)">=</div>`,
      `<div style="text-align:center;font-size:0.74rem;font-weight:700;color:var(--ink-secondary)">b</div>`,
    ].join("");

    const rowsHtml = Array.from({ length: size }, (_, r) => {
      const aCells = Array.from(
        { length: size },
        (_, c) =>
          `<input type="number" step="any" class="matrix-cell" value="${matA[r]![c]}" data-mat-a="${r},${c}" aria-label="A matrisi ${r + 1}. satır ${c + 1}. sütun" />`
      ).join("");
      const bCell = `<input type="number" step="any" class="matrix-cell" value="${vecB[r]}" data-vec-b="${r}" aria-label="Sonuç vektörü b ${r + 1}. satır" />`;
      return `${aCells}<div class="matrix-sep">=</div>${bCell}`;
    }).join("");

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">2×2 ve 3×3 Matris Çözücü</h1>
          <p class="view-subtitle">Determinant, Cramer kuralıyla Ax = b lineer denklem sistemi çözümü, transpoz ve ters matris hesabı.</p>
        </div>
      </div>

      <div class="tool-grid">
        <div class="panel-frame tool-card">
          <div class="section-card-head">
            <h2 class="section-card-title">${icons.matrix(16)} <span>Sistem Matrisi [A | b]</span></h2>
            <div style="display:flex;gap:0.3rem" role="group" aria-label="Matris boyutu">
              <button type="button" class="btn btn-sm ${size === 2 ? "btn-ink" : "btn-subtle"}" data-mat-size="2">2×2</button>
              <button type="button" class="btn btn-sm ${size === 3 ? "btn-ink" : "btn-subtle"}" data-mat-size="3">3×3</button>
            </div>
          </div>

          <div class="matrix-table-wrap">
            <div class="matrix-grid" style="grid-template-columns:${cols}">
              ${headerCells}
              ${rowsHtml}
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:0.4rem">
            <button type="button" class="preset-btn" id="mat-sample-ok">Örnek (Tekil olmayan)</button>
            <button type="button" class="preset-btn" id="mat-sample-singular">Örnek (det = 0)</button>
            ${
              size === 2
                ? `<button type="button" class="btn btn-ink btn-sm" id="mat-plot-lines">${icons.graph(14)} <span>Doğruları Grafiğe Aktar</span></button>`
                : ""
            }
          </div>
        </div>

        <div class="panel-frame tool-card" id="matrix-output" aria-live="polite"></div>
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>("[data-mat-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        size = Number(btn.dataset.matSize) as MatrixSize;
        renderShell();
      });
    });

    container.querySelectorAll<HTMLInputElement>("[data-mat-a]").forEach((input) => {
      input.addEventListener("input", () => {
        const [r, c] = (input.dataset.matA ?? "0,0").split(",").map(Number);
        matA[r!]![c!] = Number(input.value) || 0;
        renderResult();
      });
    });

    container.querySelectorAll<HTMLInputElement>("[data-vec-b]").forEach((input) => {
      input.addEventListener("input", () => {
        const r = Number(input.dataset.vecB ?? 0);
        vecB[r] = Number(input.value) || 0;
        renderResult();
      });
    });

    container.querySelector("#mat-sample-ok")?.addEventListener("click", () => {
      if (size === 2) {
        matA = [
          [2, 1, 0],
          [1, -1, 0],
          [0, 0, 1],
        ];
        vecB = [5, 1, 1];
      } else {
        matA = [
          [2, 1, -1],
          [-3, -1, 2],
          [-2, 1, 2],
        ];
        vecB = [8, -11, -3];
      }
      renderShell();
    });

    container.querySelector("#mat-sample-singular")?.addEventListener("click", () => {
      if (size === 2) {
        matA = [
          [2, 4, 0],
          [1, 2, 0],
          [0, 0, 1],
        ];
        vecB = [6, 5, 1];
      } else {
        matA = [
          [1, 2, 3],
          [2, 4, 6],
          [1, 1, 1],
        ];
        vecB = [6, 12, 3];
      }
      renderShell();
    });

    container.querySelector("#mat-plot-lines")?.addEventListener("click", () => {
      const exprs: string[] = [];
      for (let r = 0; r < 2; r += 1) {
        const a1 = matA[r]![0]!;
        const a2 = matA[r]![1]!;
        const rhs = vecB[r]!;
        if (Math.abs(a2) > 1e-10) {
          exprs.push(`(${rhs} - (${a1})*x) / (${a2})`);
        }
      }
      if (exprs.length > 0) {
        bridge.plotExpressions(exprs);
        bridge.announce("2×2 denklem doğruları grafiğe aktarıldı.");
      } else {
        bridge.announce("y katsayıları sıfır olduğu için y(x) biçiminde çizilemedi.");
      }
    });

    renderResult();
  };

  renderShell();
}

// 3. Physics & Chemistry SI Unit Converter View
export function mountSiUnitsView(container: HTMLElement): void {
  let categoryId = SI_CATEGORIES[0]!.id;
  let fromUnitId = SI_CATEGORIES[0]!.units[0]!.id;
  let toUnitId = SI_CATEGORIES[0]!.units[1]!.id;
  let inputValue = 1;

  const renderResult = () => {
    const res = convertSiUnit(categoryId, fromUnitId, toUnitId, inputValue);
    const out = container.querySelector<HTMLElement>("#si-output");
    if (!out || !res) return;

    const rows = res.allConversions
      .map(
        (item) => `
      <tr>
        <td>${escHtml(item.unit.name)}</td>
        <td class="font-mono">${escHtml(item.unit.symbol)}</td>
        <td class="font-mono tabular-nums" style="font-weight:700">${escHtml(item.formatted)}</td>
      </tr>`
      )
      .join("");

    out.innerHTML = `
      <div class="metric-strip">
        <div class="metric-box">
          <div class="metric-label">Dönüşüm Sonucu</div>
          <div class="metric-value tabular-nums">${formatNumber(res.outputValue, 6)} ${escHtml(res.toUnit.symbol)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Temel SI Değeri</div>
          <div class="metric-value tabular-nums">${formatNumber(res.baseValue, 6)} ${escHtml(res.category.baseSymbol)}</div>
        </div>
      </div>

      <div class="status-banner font-mono">${escHtml(res.formulaNote)}</div>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Birim</th>
              <th>Sembol</th>
              <th>Eşdeğer Değer</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  };

  const renderShell = () => {
    const category = SI_CATEGORIES.find((c) => c.id === categoryId) ?? SI_CATEGORIES[0]!;
    if (!category.units.some((u) => u.id === fromUnitId)) {
      fromUnitId = category.units[0]!.id;
    }
    if (!category.units.some((u) => u.id === toUnitId)) {
      toUnitId = category.units[1]?.id ?? category.units[0]!.id;
    }

    const catButtons = SI_CATEGORIES.map(
      (cat) => `
      <button
        type="button"
        class="btn btn-sm ${cat.id === categoryId ? "btn-ink" : "btn-subtle"}"
        data-si-cat="${cat.id}"
      >
        ${escHtml(cat.name)}
      </button>`
    ).join("");

    const unitOpts = (selected: string) =>
      category.units
        .map(
          (u) =>
            `<option value="${u.id}" ${u.id === selected ? "selected" : ""}>${escHtml(u.name)} (${escHtml(u.symbol)})</option>`
        )
        .join("");

    container.innerHTML = `
      <div class="view-header">
        <div>
          <h1 class="view-title">Fizik ve Kimya SI Birim Dönüştürücü</h1>
          <p class="view-subtitle">Uluslararası Birimler Sistemi (SI) ve laboratuvar birimleri arasında çevrimdışı hassas dönüşüm.</p>
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:1rem" role="group" aria-label="Birim kategorileri">
        ${catButtons}
      </div>

      <div class="tool-grid">
        <div class="panel-frame tool-card">
          <h2 class="section-card-title">${icons.units(16)} <span>${escHtml(category.name)}</span></h2>

          <div>
            <label for="si-val-input" class="field-label">Değer</label>
            <input id="si-val-input" type="number" step="any" class="field-input font-mono tabular-nums" value="${inputValue}" />
          </div>

          <div>
            <label for="si-from" class="field-label">Kaynak birim</label>
            <select id="si-from" class="field-select">${unitOpts(fromUnitId)}</select>
          </div>

          <div>
            <label for="si-to" class="field-label">Hedef birim</label>
            <select id="si-to" class="field-select">${unitOpts(toUnitId)}</select>
          </div>

          <button type="button" class="btn btn-subtle" id="si-swap-btn">
            ${icons.refresh(14)} <span>Birimleri Ters Çevir</span>
          </button>
        </div>

        <div class="panel-frame tool-card" id="si-output" aria-live="polite"></div>
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>("[data-si-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        categoryId = btn.dataset.siCat ?? SI_CATEGORIES[0]!.id;
        const nextCat = SI_CATEGORIES.find((c) => c.id === categoryId) ?? SI_CATEGORIES[0]!;
        fromUnitId = nextCat.units[0]!.id;
        toUnitId = nextCat.units[1]?.id ?? nextCat.units[0]!.id;
        renderShell();
      });
    });

    container.querySelector("#si-val-input")?.addEventListener("input", (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      if (Number.isFinite(val)) {
        inputValue = val;
        renderResult();
      }
    });

    container.querySelector("#si-from")?.addEventListener("change", (e) => {
      fromUnitId = (e.target as HTMLSelectElement).value;
      renderResult();
    });

    container.querySelector("#si-to")?.addEventListener("change", (e) => {
      toUnitId = (e.target as HTMLSelectElement).value;
      renderResult();
    });

    container.querySelector("#si-swap-btn")?.addEventListener("click", () => {
      const tmp = fromUnitId;
      fromUnitId = toUnitId;
      toUnitId = tmp;
      renderShell();
    });

    renderResult();
  };

  renderShell();
}
