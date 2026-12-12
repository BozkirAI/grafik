// Native <dialog> modals for 10 BozkırEdu themes and IndexedDB / JSON workspaces

import { icons } from "../lib/icons";
import {
  THEME_PRESETS,
  type ThemePresetId,
} from "../lib/theme";
import type { SavedWorkspace } from "../lib/storage";
import { escHtml, formatDateTr } from "./dom";

export interface ThemeDialogController {
  open: (activePreset: ThemePresetId) => void;
  close: () => void;
}

export function createThemeDialog(
  onSelect: (preset: ThemePresetId) => void
): ThemeDialogController {
  const dialog = document.createElement("dialog");
  dialog.className = "studio-dialog";
  dialog.setAttribute("aria-labelledby", "theme-dialog-title");
  document.body.appendChild(dialog);

  const render = (activePreset: ThemePresetId) => {
    const cards = THEME_PRESETS.map(
      (preset) => `
      <button
        type="button"
        class="theme-option"
        data-theme-preset="${preset.id}"
        aria-pressed="${preset.id === activePreset ? "true" : "false"}"
      >
        <div class="theme-swatches" aria-hidden="true">
          ${preset.swatches.map((s) => `<span class="theme-swatch-dot" style="background:${s}"></span>`).join("")}
        </div>
        <strong style="font-size:0.84rem">${escHtml(preset.name)}</strong>
        <span style="font-size:0.74rem;color:var(--ink-secondary)">${escHtml(preset.description)}</span>
      </button>`
    ).join("");

    dialog.innerHTML = `
      <div class="dialog-head">
        <div>
          <h2 id="theme-dialog-title" style="font-size:1rem;font-weight:800">Okuma ve Çalışma Temaları</h2>
          <p style="margin:0.15rem 0 0;font-size:0.78rem;color:var(--ink-secondary)">BozkırEdu ekosistemindeki 10 yüksek kontrastlı temadan birini seçin.</p>
        </div>
        <button type="button" class="btn btn-subtle btn-icon" data-close-dialog aria-label="Tema penceresini kapat">
          ${icons.x(16)}
        </button>
      </div>
      <div class="dialog-body">
        <div class="theme-grid">${cards}</div>
      </div>
    `;

    dialog.querySelector("[data-close-dialog]")?.addEventListener("click", () => {
      dialog.close();
    });
    dialog.querySelectorAll<HTMLButtonElement>("[data-theme-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.themePreset as ThemePresetId;
        onSelect(next);
        render(next);
      });
    });
  };

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  return {
    open(activePreset: ThemePresetId) {
      render(activePreset);
      if (!dialog.open) dialog.showModal();
    },
    close() {
      if (dialog.open) dialog.close();
    },
  };
}

export interface WorkspaceDialogCallbacks {
  getWorkspaces: () => Promise<SavedWorkspace[]>;
  onSaveCurrent: (title: string) => Promise<void>;
  onLoadWorkspace: (workspace: SavedWorkspace) => void;
  onDeleteWorkspace: (id: string) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
}

export interface WorkspaceDialogController {
  open: () => Promise<void>;
  close: () => void;
}

export function createWorkspaceDialog(
  callbacks: WorkspaceDialogCallbacks
): WorkspaceDialogController {
  const dialog = document.createElement("dialog");
  dialog.className = "studio-dialog";
  dialog.setAttribute("aria-labelledby", "workspace-dialog-title");
  document.body.appendChild(dialog);

  let feedbackMsg: { kind: "ok" | "error"; text: string } | null = null;

  const render = async () => {
    const list = await callbacks.getWorkspaces();
    const listHtml =
      list.length === 0
        ? `<div class="status-banner">Henüz kayıtlı çalışma yok. Yukarıdan aktif grafiğe bir ad verip tarayıcı deposuna (IndexedDB) kaydedebilirsin.</div>`
        : `<ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:0.5rem">
            ${list
              .map(
                (w) => `
              <li class="surface-card" style="padding:0.7rem 0.85rem;display:flex;align-items:center;justify-content:space-between;gap:0.6rem;flex-wrap:wrap">
                <div style="min-width:0;flex:1">
                  <div style="font-size:0.86rem;font-weight:700">${escHtml(w.title)}</div>
                  <div style="font-size:0.74rem;color:var(--ink-muted)" class="font-mono">
                    ${w.snapshot.functions.length} fonksiyon · ${escHtml(formatDateTr(w.updatedAt))}
                  </div>
                </div>
                <div style="display:flex;gap:0.35rem">
                  <button type="button" class="btn btn-ink btn-sm" data-load-ws="${escHtml(w.id)}">Yükle</button>
                  <button type="button" class="btn btn-danger btn-sm" data-delete-ws="${escHtml(w.id)}" aria-label="${escHtml(w.title)} çalışmasını sil">${icons.trash(14)}</button>
                </div>
              </li>`
              )
              .join("")}
          </ul>`;

    const bannerHtml = feedbackMsg
      ? `<div class="status-banner ${feedbackMsg.kind === "error" ? "status-banner-error" : "status-banner-ok"}" role="status">${escHtml(feedbackMsg.text)}</div>`
      : "";

    dialog.innerHTML = `
      <div class="dialog-head">
        <div>
          <h2 id="workspace-dialog-title" style="font-size:1rem;font-weight:800">Çalışmalarım ve JSON Yedekleme</h2>
          <p style="margin:0.15rem 0 0;font-size:0.78rem;color:var(--ink-secondary)">Tüm kayıtlar yalnızca tarayıcında (IndexedDB / localStorage) saklanır.</p>
        </div>
        <button type="button" class="btn btn-subtle btn-icon" data-close-dialog aria-label="Çalışmalar penceresini kapat">
          ${icons.x(16)}
        </button>
      </div>
      <div class="dialog-body">
        ${bannerHtml}
        <form id="ws-save-form" style="display:flex;gap:0.5rem;flex-wrap:wrap">
          <label for="ws-title-input" class="sr-only">Çalışma adı</label>
          <input
            id="ws-title-input"
            name="title"
            type="text"
            class="field-input"
            style="flex:1;min-width:180px"
            placeholder="Örn: Parabol ve türev analizi"
            maxlength="80"
            required
          />
          <button type="submit" class="btn btn-ink">
            ${icons.save(15)} <span>Çalışmayı Kaydet</span>
          </button>
        </form>

        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;padding-top:0.25rem;border-top:1px solid var(--border-hairline)">
          <button type="button" class="btn btn-subtle" id="ws-export-json">
            ${icons.download(15)} <span>.json Yedek İndir</span>
          </button>
          <button type="button" class="btn btn-subtle" id="ws-import-trigger">
            ${icons.upload(15)} <span>.json Yedek Yükle</span>
          </button>
          <input type="file" id="ws-import-file" accept=".json,application/json" class="sr-only" aria-label="JSON yedek dosyası seç" />
        </div>

        <div>
          <h3 style="font-size:0.84rem;font-weight:700;margin-bottom:0.5rem">Kayıtlı Çalışmalar (${list.length})</h3>
          ${listHtml}
        </div>
      </div>
    `;

    dialog.querySelector("[data-close-dialog]")?.addEventListener("click", () => dialog.close());

    dialog.querySelector<HTMLFormElement>("#ws-save-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = dialog.querySelector<HTMLInputElement>("#ws-title-input");
      const title = input?.value.trim() ?? "";
      if (!title) return;
      await callbacks.onSaveCurrent(title);
      feedbackMsg = { kind: "ok", text: `"${title}" tarayıcı deposuna kaydedildi.` };
      await render();
    });

    dialog.querySelector("#ws-export-json")?.addEventListener("click", async () => {
      await callbacks.onExportBackup();
      feedbackMsg = { kind: "ok", text: "JSON yedek dosyası indirildi." };
      await render();
    });

    const fileInput = dialog.querySelector<HTMLInputElement>("#ws-import-file");
    dialog.querySelector("#ws-import-trigger")?.addEventListener("click", () => {
      fileInput?.click();
    });
    fileInput?.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const result = await callbacks.onImportBackup(file);
      feedbackMsg = { kind: result.ok ? "ok" : "error", text: result.message };
      await render();
    });

    dialog.querySelectorAll<HTMLButtonElement>("[data-load-ws]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = list.find((w) => w.id === btn.dataset.loadWs);
        if (found) {
          callbacks.onLoadWorkspace(found);
          dialog.close();
        }
      });
    });

    dialog.querySelectorAll<HTMLButtonElement>("[data-delete-ws]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.deleteWs;
        if (!id) return;
        await callbacks.onDeleteWorkspace(id);
        feedbackMsg = { kind: "ok", text: "Kayıtlı çalışma silindi." };
        await render();
      });
    });
  };

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  return {
    async open() {
      feedbackMsg = null;
      await render();
      if (!dialog.open) dialog.showModal();
    },
    close() {
      if (dialog.open) dialog.close();
    },
  };
}
