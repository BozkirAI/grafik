// Local persistence: localStorage for live draft + IndexedDB for saved studies + .json backup

import type { FunctionSlot, ParameterConfig, ViewportBounds } from "../graph/presets";
import type { AngleMode } from "../math/parser";

export interface GraphWorkspaceSnapshot {
  angleMode: AngleMode;
  params: ParameterConfig;
  viewport: ViewportBounds;
  functions: FunctionSlot[];
  showGrid: boolean;
  showMarkers: boolean;
}

export interface SavedWorkspace {
  id: string;
  title: string;
  updatedAt: string;
  snapshot: GraphWorkspaceSnapshot;
}

export interface BackupBundle {
  app: "bozkiredu-grafik";
  schemaVersion: 1;
  exportedAt: string;
  current: GraphWorkspaceSnapshot;
  savedWorkspaces: SavedWorkspace[];
}

const DRAFT_KEY = "bozkiredu-grafik-state-v1";
const FALLBACK_SAVED_KEY = "bozkiredu-grafik-saved-fallback-v1";
const IDB_NAME = "bozkiredu-grafik-db";
const IDB_STORE = "workspaces";
const IDB_VERSION = 1;

export function saveDraftState(snapshot: GraphWorkspaceSnapshot): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

export function loadDraftState(): GraphWorkspaceSnapshot | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function isValidSnapshot(value: unknown): value is GraphWorkspaceSnapshot {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (obj.angleMode !== "rad" && obj.angleMode !== "deg") return false;
  if (!obj.params || typeof obj.params !== "object") return false;
  const p = obj.params as Record<string, unknown>;
  if (
    typeof p.a !== "number" ||
    typeof p.b !== "number" ||
    typeof p.c !== "number" ||
    !Number.isFinite(p.a) ||
    !Number.isFinite(p.b) ||
    !Number.isFinite(p.c)
  ) {
    return false;
  }
  if (!obj.viewport || typeof obj.viewport !== "object") return false;
  const vp = obj.viewport as Record<string, unknown>;
  if (
    typeof vp.xMin !== "number" ||
    typeof vp.xMax !== "number" ||
    typeof vp.yMin !== "number" ||
    typeof vp.yMax !== "number" ||
    vp.xMax <= vp.xMin ||
    vp.yMax <= vp.yMin
  ) {
    return false;
  }
  if (!Array.isArray(obj.functions) || obj.functions.length === 0) return false;
  for (const fn of obj.functions) {
    if (!fn || typeof fn !== "object") return false;
    const f = fn as Record<string, unknown>;
    if (
      typeof f.id !== "string" ||
      typeof f.expression !== "string" ||
      typeof f.colorIndex !== "number" ||
      typeof f.visible !== "boolean" ||
      typeof f.showDerivative !== "boolean"
    ) {
      return false;
    }
  }
  return true;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB kullanılamıyor"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB açılamadı"));
  });
}

function loadFallbackList(): SavedWorkspace[] {
  try {
    const raw = localStorage.getItem(FALLBACK_SAVED_KEY);
    if (!raw) return [];
    const arr: unknown = JSON.parse(raw);
    return Array.isArray(arr)
      ? arr.filter(
          (item): item is SavedWorkspace =>
            Boolean(item && typeof item === "object" && isValidSnapshot((item as SavedWorkspace).snapshot))
        )
      : [];
  } catch {
    return [];
  }
}

function saveFallbackList(list: SavedWorkspace[]): void {
  try {
    localStorage.setItem(FALLBACK_SAVED_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export async function listSavedWorkspaces(): Promise<SavedWorkspace[]> {
  try {
    const db = await openDb();
    return await new Promise<SavedWorkspace[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedWorkspace[]).filter((w) =>
          isValidSnapshot(w.snapshot)
        );
        items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        db.close();
        resolve(items);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return loadFallbackList();
  }
}

export async function putSavedWorkspace(workspace: SavedWorkspace): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(workspace);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    const list = loadFallbackList().filter((item) => item.id !== workspace.id);
    list.unshift(workspace);
    saveFallbackList(list);
  }
}

export async function deleteSavedWorkspace(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    saveFallbackList(loadFallbackList().filter((item) => item.id !== id));
  }
}

export function serializeBackup(
  current: GraphWorkspaceSnapshot,
  savedWorkspaces: SavedWorkspace[]
): string {
  const bundle: BackupBundle = {
    app: "bozkiredu-grafik",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    current,
    savedWorkspaces,
  };
  return JSON.stringify(bundle, null, 2);
}

export function parseBackupJson(rawText: string): { ok: true; bundle: BackupBundle } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "JSON dosyası geçerli bir nesne içermiyor." };
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.app !== "bozkiredu-grafik" || obj.schemaVersion !== 1) {
      return {
        ok: false,
        error: "Bu dosya geçerli bir BozkırEdu Grafik yedek dosyası değil.",
      };
    }
    if (!isValidSnapshot(obj.current)) {
      return {
        ok: false,
        error: "Yedek dosyasındaki aktif grafik verisi bozuk veya eksik.",
      };
    }
    const savedWorkspaces: SavedWorkspace[] = [];
    if (Array.isArray(obj.savedWorkspaces)) {
      for (const item of obj.savedWorkspaces) {
        if (
          item &&
          typeof item === "object" &&
          typeof (item as SavedWorkspace).id === "string" &&
          typeof (item as SavedWorkspace).title === "string" &&
          typeof (item as SavedWorkspace).updatedAt === "string" &&
          isValidSnapshot((item as SavedWorkspace).snapshot)
        ) {
          savedWorkspaces.push(item as SavedWorkspace);
        }
      }
    }
    return {
      ok: true,
      bundle: {
        app: "bozkiredu-grafik",
        schemaVersion: 1,
        exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : new Date().toISOString(),
        current: obj.current,
        savedWorkspaces,
      },
    };
  } catch {
    return { ok: false, error: "JSON biçimi okunamadı. Dosyanın geçerli olduğundan emin olun." };
  }
}

export function downloadBackupJson(
  current: GraphWorkspaceSnapshot,
  savedWorkspaces: SavedWorkspace[]
): void {
  const content = serializeBackup(current, savedWorkspaces);
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const dateTag = new Date().toISOString().slice(0, 10);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bozkiredu-grafik-yedek-${dateTag}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
