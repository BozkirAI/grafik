import type { AngleMode } from "../math/parser";

export interface FunctionSlot {
  id: string;
  expression: string;
  colorIndex: number;
  visible: boolean;
  showDerivative: boolean;
}

export interface ParameterConfig {
  a: number;
  b: number;
  c: number;
}

export interface ViewportBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface GraphPreset {
  id: string;
  name: string;
  category: string;
  angleMode: AngleMode;
  params: ParameterConfig;
  viewport: ViewportBounds;
  functions: Array<{
    expression: string;
    showDerivative?: boolean;
  }>;
}

// High-contrast accessible curve colors paired with light/dark surfaces
export const CURVE_COLORS_LIGHT = [
  "#0f62fe",
  "#d92d20",
  "#097969",
  "#7e22ce",
  "#c2410c",
  "#0e7490",
] as const;

export const CURVE_COLORS_DARK = [
  "#60a5fa",
  "#f87171",
  "#34d399",
  "#c084fc",
  "#fb923c",
  "#22d3ee",
] as const;

export function getCurveColor(index: number, isDark: boolean): string {
  const palette = isDark ? CURVE_COLORS_DARK : CURVE_COLORS_LIGHT;
  return palette[index % palette.length]!;
}

export const GRAPH_PRESETS: readonly GraphPreset[] = [
  {
    id: "parabola-line",
    name: "Parabol ve Doğru",
    category: "Polinom",
    angleMode: "rad",
    params: { a: 1, b: -1, c: -2 },
    viewport: { xMin: -7, xMax: 7, yMin: -5, yMax: 7 },
    functions: [
      { expression: "a*x^2 + b*x + c", showDerivative: false },
      { expression: "x + 1", showDerivative: false },
    ],
  },
  {
    id: "trig-wave",
    name: "Sinüs ve Kosinüs Dalgası",
    category: "Trigonometri",
    angleMode: "rad",
    params: { a: 2, b: 1, c: 0 },
    viewport: { xMin: -6.5, xMax: 6.5, yMin: -4, yMax: 4 },
    functions: [
      { expression: "a*sin(b*x + c)", showDerivative: true },
      { expression: "cos(x)", showDerivative: false },
    ],
  },
  {
    id: "exp-log",
    name: "Üstel ve Logaritma Simetrisi",
    category: "Üstel / Log",
    angleMode: "rad",
    params: { a: 1, b: 1, c: 0 },
    viewport: { xMin: -5, xMax: 6, yMin: -4, yMax: 6 },
    functions: [
      { expression: "exp(x)", showDerivative: false },
      { expression: "ln(x)", showDerivative: false },
      { expression: "x", showDerivative: false },
    ],
  },
  {
    id: "abs-kink",
    name: "Mutlak Değer ve Parabol",
    category: "Mutlak Değer",
    angleMode: "rad",
    params: { a: 1.5, b: 1, c: -2 },
    viewport: { xMin: -7, xMax: 7, yMin: -4, yMax: 7 },
    functions: [
      { expression: "a*|x - b| + c", showDerivative: false },
      { expression: "0.4*x^2 - 1", showDerivative: false },
    ],
  },
  {
    id: "cubic-roots",
    name: "Kübik Polinom ve Türevi",
    category: "Polinom",
    angleMode: "rad",
    params: { a: 0.5, b: -3, c: 0 },
    viewport: { xMin: -5, xMax: 5, yMin: -6, yMax: 6 },
    functions: [{ expression: "a*x^3 + b*x + c", showDerivative: true }],
  },
  {
    id: "damped-osc",
    name: "Sönümlü Salınım (Fizik)",
    category: "Fizik",
    angleMode: "rad",
    params: { a: 3, b: 2.5, c: 0 },
    viewport: { xMin: -1, xMax: 10, yMin: -4, yMax: 4 },
    functions: [
      { expression: "a*exp(-0.3*x)*cos(b*x + c)", showDerivative: false },
      { expression: "a*exp(-0.3*x)", showDerivative: false },
    ],
  },
  {
    id: "tan-asymptote",
    name: "Tanjant Asimptotları",
    category: "Trigonometri",
    angleMode: "rad",
    params: { a: 1, b: 1, c: 0 },
    viewport: { xMin: -6, xMax: 6, yMin: -6, yMax: 6 },
    functions: [
      { expression: "a*tan(b*x)", showDerivative: false },
      { expression: "sin(x)", showDerivative: false },
    ],
  },
];
