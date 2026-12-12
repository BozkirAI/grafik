// Optional Free OpenRouter BYOK (Browser-only API key, live model list, keyless prompt copy)

import { formatNumber, type IntersectionPoint, type RootPoint } from "../math/analysis";
import type { AngleMode } from "../math/parser";
import type { FunctionSlot, ParameterConfig, ViewportBounds } from "../graph/presets";

export interface OpenRouterModelOption {
  id: string;
  label: string;
}

export const DEFAULT_OPENROUTER_MODEL = "openrouter/free";

export const BUILTIN_OPENROUTER_MODELS: readonly OpenRouterModelOption[] = [
  { id: "openrouter/free", label: "openrouter/free (Otomatik ücretsiz yönlendirici)" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", label: "nvidia/nemotron-3-ultra-550b-a55b:free" },
  { id: "google/gemma-4-31b-it:free", label: "google/gemma-4-31b-it:free" },
  { id: "google/gemma-4-26b-a4b-it:free", label: "google/gemma-4-26b-a4b-it:free" },
  { id: "nvidia/nemotron-3.5-lightning:free", label: "nvidia/nemotron-3.5-lightning:free" },
];

const KEY_STORAGE = "bozkiredu-grafik-openrouter-key";
const MODEL_STORAGE = "bozkiredu-grafik-openrouter-model";
const CUSTOM_MODEL_STORAGE = "bozkiredu-grafik-openrouter-custom-model";

export interface OpenRouterConfig {
  apiKey: string;
  selectedModel: string;
  customModel: string;
}

export function loadOpenRouterConfig(): OpenRouterConfig {
  try {
    return {
      apiKey: localStorage.getItem(KEY_STORAGE) ?? "",
      selectedModel: localStorage.getItem(MODEL_STORAGE) || DEFAULT_OPENROUTER_MODEL,
      customModel: localStorage.getItem(CUSTOM_MODEL_STORAGE) ?? "",
    };
  } catch {
    return {
      apiKey: "",
      selectedModel: DEFAULT_OPENROUTER_MODEL,
      customModel: "",
    };
  }
}

export function saveOpenRouterConfig(config: OpenRouterConfig): void {
  try {
    if (config.apiKey.trim()) {
      localStorage.setItem(KEY_STORAGE, config.apiKey.trim());
    } else {
      localStorage.removeItem(KEY_STORAGE);
    }
    localStorage.setItem(MODEL_STORAGE, config.selectedModel || DEFAULT_OPENROUTER_MODEL);
    localStorage.setItem(CUSTOM_MODEL_STORAGE, config.customModel.trim());
  } catch {
    // ignore
  }
}

export function clearOpenRouterKey(): void {
  try {
    localStorage.removeItem(KEY_STORAGE);
  } catch {
    // ignore
  }
}

export interface ExplainContextInput {
  functions: FunctionSlot[];
  params: ParameterConfig;
  angleMode: AngleMode;
  viewport: ViewportBounds;
  roots: RootPoint[];
  intersections: IntersectionPoint[];
  question: string;
}

export function buildExplanationPrompt(ctx: ExplainContextInput): string {
  const activeFns = ctx.functions
    .filter((f) => f.visible && f.expression.trim().length > 0)
    .map((f, idx) => `f_${idx + 1}(x) = ${f.expression}${f.showDerivative ? " (türev eğrisi açık)" : ""}`);

  const rootLines =
    ctx.roots.length > 0
      ? ctx.roots
          .slice(0, 8)
          .map((r) => `${r.fnLabel}: x ≈ ${formatNumber(r.x, 4)}`)
          .join(", ")
      : "Görünen aralıkta tespit edilen reel kök yok";

  const interLines =
    ctx.intersections.length > 0
      ? ctx.intersections
          .slice(0, 8)
          .map((p) => `${p.label}: (${formatNumber(p.x, 4)}, ${formatNumber(p.y, 4)})`)
          .join(", ")
      : "Görünen aralıkta kesişim noktası yok";

  const userQuestion =
    ctx.question.trim() ||
    "Bu grafikteki fonksiyonların davranışını, köklerini, kesişimlerini ve a, b, c parametrelerinin eğriye etkisini lise-üniversite düzeyinde adım adım Türkçe açıkla.";

  return [
    "BozkırEdu Grafik çalışma özeti:",
    `- Fonksiyonlar: ${activeFns.length > 0 ? activeFns.join(" ; ") : "Henüz tanımlı fonksiyon yok"}`,
    `- Parametreler: a = ${formatNumber(ctx.params.a, 3)}, b = ${formatNumber(ctx.params.b, 3)}, c = ${formatNumber(ctx.params.c, 3)}`,
    `- Açı birimi: ${ctx.angleMode === "rad" ? "Radyan" : "Derece"}`,
    `- Görünüm aralığı: x ∈ [${formatNumber(ctx.viewport.xMin, 2)}, ${formatNumber(ctx.viewport.xMax, 2)}], y ∈ [${formatNumber(ctx.viewport.yMin, 2)}, ${formatNumber(ctx.viewport.yMax, 2)}]`,
    `- Kökler: ${rootLines}`,
    `- Kesişim noktaları: ${interLines}`,
    "",
    `İstek: ${userQuestion}`,
    "Lütfen sade, adım adım ve matematiksel olarak doğru Türkçe bir açıklama yaz.",
  ].join("\n");
}

interface RawOpenRouterModelsResponse {
  data?: Array<{
    id?: string;
    name?: string;
    pricing?: { prompt?: string; completion?: string };
  }>;
}

export async function fetchFreeOpenRouterModels(): Promise<OpenRouterModelOption[]> {
  const res = await fetch("https://openrouter.ai/api/v1/models", {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`OpenRouter model listesi alınamadı (HTTP ${res.status}).`);
  }
  const payload = (await res.json()) as RawOpenRouterModelsResponse;
  const rows = Array.isArray(payload.data) ? payload.data : [];

  const merged = new Map<string, OpenRouterModelOption>();
  for (const item of BUILTIN_OPENROUTER_MODELS) {
    merged.set(item.id, item);
  }

  for (const row of rows) {
    if (!row.id) continue;
    const isFreeTag =
      row.id === "openrouter/free" ||
      row.id.endsWith(":free") ||
      (row.pricing?.prompt === "0" && row.pricing?.completion === "0");
    if (!isFreeTag) continue;
    if (!merged.has(row.id)) {
      merged.set(row.id, {
        id: row.id,
        label: row.name ? `${row.id} (${row.name})` : row.id,
      });
    }
  }

  return [...merged.values()];
}

export async function requestOpenRouterExplanation(
  apiKey: string,
  modelId: string,
  prompt: string,
  signal?: AbortSignal
): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error("OpenRouter API anahtarı girilmedi. Anahtarsız kullanım için 'İstemi Kopyala' düğmesini kullanabilirsin.");
  }
  const activeModel = modelId.trim() || DEFAULT_OPENROUTER_MODEL;

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${cleanKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://grafik.bozkiredu.org",
      "X-Title": "BozkirEdu Grafik",
    },
    body: JSON.stringify({
      model: activeModel,
      messages: [
        {
          role: "system",
          content:
            "Sen BozkırEdu Grafik için çalışan net, doğru ve öğrenci dostu bir Türkçe matematik-fizik açıklayıcısısın. Adım adım, sade ve gereksiz süsleme olmadan açıkla.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
    }),
  });

  if (!res.ok) {
    let detail = "";
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      detail = errJson.error?.message ? `: ${errJson.error.message}` : "";
    } catch {
      // ignore
    }
    throw new Error(`OpenRouter isteği başarısız oldu (HTTP ${res.status})${detail}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) {
    throw new Error("Model boş yanıt döndürdü. Farklı bir ücretsiz model seçip tekrar deneyin.");
  }
  return answer;
}
