export type ResolvedTheme = "light" | "dark";

export type ThemePresetId =
  | "bw-light"
  | "bw-dark"
  | "paper"
  | "midnight"
  | "terminal"
  | "nordic"
  | "forest"
  | "latte"
  | "slate"
  | "amber";

export interface ThemeMeta {
  id: ThemePresetId;
  name: string;
  description: string;
  mode: ResolvedTheme;
  themeColor: string;
  swatches: [string, string, string];
}

export const THEME_PRESETS: readonly ThemeMeta[] = [
  {
    id: "bw-light",
    name: "Beyaz / Siyah",
    description: "Saf monokrom aydınlık defter stili",
    mode: "light",
    themeColor: "#ffffff",
    swatches: ["#ffffff", "#f5f5f5", "#000000"],
  },
  {
    id: "bw-dark",
    name: "Siyah / Beyaz",
    description: "Saf OLED siyah zemin ve yüksek kontrast",
    mode: "dark",
    themeColor: "#000000",
    swatches: ["#000000", "#141414", "#ffffff"],
  },
  {
    id: "paper",
    name: "Sıcak Kâğıt",
    description: "Göz yormayan krem kâğıt ve koyu mürekkep",
    mode: "light",
    themeColor: "#f7f4ec",
    swatches: ["#f7f4ec", "#ede8dc", "#171411"],
  },
  {
    id: "midnight",
    name: "Gece Mürekkebi",
    description: "Derin grafit-lacivert zemin ve buz mavisi vurgu",
    mode: "dark",
    themeColor: "#0b0f17",
    swatches: ["#0b0f17", "#141b29", "#e8eef7"],
  },
  {
    id: "terminal",
    name: "Bilişim Atölyesi",
    description: "Kodlama laboratuvarı koyu zemin ve fosforlu vurgu",
    mode: "dark",
    themeColor: "#070c09",
    swatches: ["#070c09", "#101a14", "#6ee7a8"],
  },
  {
    id: "nordic",
    name: "Kuzey Mavisi",
    description: "Arktik mavi-arduvaz zemin ve net okuma",
    mode: "dark",
    themeColor: "#111821",
    swatches: ["#111821", "#18222e", "#8ecae6"],
  },
  {
    id: "forest",
    name: "Çam Atölyesi",
    description: "Derin çam yeşili zemin ve yumuşak adaçayı vurgusu",
    mode: "dark",
    themeColor: "#111a14",
    swatches: ["#111a14", "#18241c", "#a8d5b0"],
  },
  {
    id: "latte",
    name: "Sütlü Kahve",
    description: "Sıcak yulaf-latte yüzeyi ve espresso mürekkebi",
    mode: "light",
    themeColor: "#f5eee6",
    swatches: ["#f5eee6", "#ebe1d5", "#362519"],
  },
  {
    id: "slate",
    name: "Grafit Stüdyo",
    description: "Soğuk teknik çizim kâğıdı ve lacivert kontrast",
    mode: "light",
    themeColor: "#f2f5f8",
    swatches: ["#f2f5f8", "#e6ecf2", "#1c2b3c"],
  },
  {
    id: "amber",
    name: "Gece Kehribarı",
    description: "Mavi ışığı azaltan abanoz zemin ve kehribar vurgusu",
    mode: "dark",
    themeColor: "#14100c",
    swatches: ["#14100c", "#1e1812", "#f0b865"],
  },
];

const PRESET_STORAGE_KEY = "bozkiredu-theme-preset";
const SCHEME_KEY = "color-scheme";

function getSystemMode(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function getThemeMeta(id: ThemePresetId): ThemeMeta {
  return THEME_PRESETS.find((t) => t.id === id) ?? THEME_PRESETS[0]!;
}

export function getInitialThemePreset(): ThemePresetId {
  try {
    const saved = localStorage.getItem(PRESET_STORAGE_KEY) as ThemePresetId | null;
    if (saved && THEME_PRESETS.some((t) => t.id === saved)) {
      return saved;
    }
    const legacy = localStorage.getItem(SCHEME_KEY);
    if (legacy === "dark") return "bw-dark";
    if (legacy === "light") return "bw-light";
  } catch {
    // ignore storage errors
  }
  return getSystemMode() === "dark" ? "bw-dark" : "bw-light";
}

function syncThemeColorMeta(color: string): void {
  const existing = document.getElementById(
    "theme-color-override"
  ) as HTMLMetaElement | null;
  if (existing) {
    existing.content = color;
    return;
  }
  const meta = document.createElement("meta");
  meta.name = "theme-color";
  meta.id = "theme-color-override";
  meta.content = color;
  document.head.appendChild(meta);
}

export function applyThemePreset(
  presetId: ThemePresetId,
  suppressTransitions: boolean
): ThemeMeta {
  const meta = getThemeMeta(presetId);
  const root = document.documentElement;
  const schemeMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );

  if (suppressTransitions) {
    root.setAttribute("data-theme-switching", "");
  }

  root.dataset.theme = meta.mode;
  root.dataset.preset = meta.id;
  if (schemeMeta) {
    schemeMeta.setAttribute("content", meta.mode);
  }
  syncThemeColorMeta(meta.themeColor);

  if (suppressTransitions) {
    void window.getComputedStyle(root).backgroundColor;
    requestAnimationFrame(() => {
      root.removeAttribute("data-theme-switching");
    });
  }

  return meta;
}

export function saveThemePreset(presetId: ThemePresetId): ThemeMeta {
  const meta = applyThemePreset(presetId, true);
  try {
    localStorage.setItem(PRESET_STORAGE_KEY, meta.id);
    localStorage.setItem(SCHEME_KEY, meta.mode);
  } catch {
    // ignore
  }
  return meta;
}

export function toggleLightDarkTheme(currentId: ThemePresetId): ThemeMeta {
  const current = getThemeMeta(currentId);
  const nextId: ThemePresetId = current.mode === "dark" ? "bw-light" : "bw-dark";
  return saveThemePreset(nextId);
}

export function listenThemeStorage(
  onChange: (meta: ThemeMeta) => void
): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key === PRESET_STORAGE_KEY && event.newValue) {
      const next = event.newValue as ThemePresetId;
      if (THEME_PRESETS.some((t) => t.id === next)) {
        const meta = applyThemePreset(next, true);
        onChange(meta);
      }
    }
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}
