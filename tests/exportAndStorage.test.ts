import { describe, expect, it } from "vitest";
import { buildExplanationPrompt, BUILTIN_OPENROUTER_MODELS, DEFAULT_OPENROUTER_MODEL } from "../src/ai/openrouter";
import { buildGraphSvg } from "../src/graph/exportGraph";
import { parseBackupJson, serializeBackup, type GraphWorkspaceSnapshot } from "../src/lib/storage";
import { compileExpression } from "../src/math/parser";

const sampleSnapshot: GraphWorkspaceSnapshot = {
  angleMode: "rad",
  params: { a: 1, b: 0, c: -1 },
  viewport: { xMin: -5, xMax: 5, yMin: -5, yMax: 5 },
  showGrid: true,
  showMarkers: true,
  functions: [
    { id: "f1", expression: "a*x^2 + c", colorIndex: 0, visible: true, showDerivative: true },
  ],
};

describe("SVG export, JSON backup and OpenRouter prompt", () => {
  it("builds a valid standalone SVG graph with curves and legend", () => {
    const compiled = compileExpression("x^2 - 1");
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;

    const svg = buildGraphSvg({
      width: 800,
      height: 500,
      viewport: sampleSnapshot.viewport,
      functions: [
        {
          id: "f1",
          label: "f1",
          expression: "x^2 - 1",
          color: "#0f62fe",
          visible: true,
          showDerivative: true,
          evaluate: compiled.evaluate,
        },
      ],
      params: sampleSnapshot.params,
      angleMode: "rad",
      roots: [{ fnId: "f1", fnLabel: "f1", color: "#0f62fe", x: 1, y: 0 }],
      intersections: [],
      showGrid: true,
      showMarkers: true,
      theme: {
        bg: "#ffffff",
        gridMinor: "#eeeeee",
        gridMajor: "#cccccc",
        axis: "#000000",
        label: "#444444",
        border: "#dcdcdc",
        invBg: "#000000",
        invInk: "#ffffff",
      },
    });

    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("<path d=\"M");
    expect(svg).toContain("grafik.bozkiredu.org");
    expect(svg).toContain("stroke-dasharray=\"6 5\"");
  });

  it("serializes and validates .json workspace backups cleanly", () => {
    const raw = serializeBackup(sampleSnapshot, [
      {
        id: "ws-1",
        title: "Deneme",
        updatedAt: "2026-12-12T10:00:00.000Z",
        snapshot: sampleSnapshot,
      },
    ]);
    const parsed = parseBackupJson(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.bundle.savedWorkspaces).toHaveLength(1);
    expect(parsed.bundle.current.functions[0]?.expression).toBe("a*x^2 + c");

    const invalid = parseBackupJson('{"app":"other"}');
    expect(invalid.ok).toBe(false);
  });

  it("includes exact OpenRouter free models and builds keyless prompt", () => {
    expect(DEFAULT_OPENROUTER_MODEL).toBe("openrouter/free");
    const ids = BUILTIN_OPENROUTER_MODELS.map((m) => m.id);
    expect(ids).toContain("openrouter/free");
    expect(ids).toContain("nvidia/nemotron-3-ultra-550b-a55b:free");
    expect(ids).toContain("google/gemma-4-31b-it:free");
    expect(ids).toContain("google/gemma-4-26b-a4b-it:free");
    expect(ids).toContain("nvidia/nemotron-3.5-lightning:free");

    const prompt = buildExplanationPrompt({
      functions: sampleSnapshot.functions,
      params: sampleSnapshot.params,
      angleMode: "rad",
      viewport: sampleSnapshot.viewport,
      roots: [{ fnId: "f1", fnLabel: "f1", color: "#0f62fe", x: 1, y: 0 }],
      intersections: [],
      question: "",
    });
    expect(prompt).toContain("f_1(x) = a*x^2 + c");
    expect(prompt).toContain("x ≈ 1");
  });
});
