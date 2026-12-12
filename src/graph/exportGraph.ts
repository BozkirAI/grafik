// Pure vector SVG and crisp 2x PNG graph exporters

import {
  formatNumber,
  numericalDerivative,
  type IntersectionPoint,
  type RootPoint,
} from "../math/analysis";
import type { AngleMode } from "../math/parser";
import { computeNiceStep, formatTickLabel, type PlottableFunction } from "./canvasEngine";
import type { ParameterConfig, ViewportBounds } from "./presets";

export interface ExportGraphOptions {
  width: number;
  height: number;
  viewport: ViewportBounds;
  functions: PlottableFunction[];
  params: ParameterConfig;
  angleMode: AngleMode;
  roots: RootPoint[];
  intersections: IntersectionPoint[];
  showGrid: boolean;
  showMarkers: boolean;
  theme: {
    bg: string;
    gridMinor: string;
    gridMajor: string;
    axis: string;
    label: string;
    border: string;
    invBg: string;
    invInk: string;
  };
}

function escXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildCurvePath(
  fnEval: (x: number) => number,
  width: number,
  height: number,
  viewport: ViewportBounds
): string {
  const samples = Math.min(1200, Math.max(420, Math.round(width * 1.4)));
  const xSpan = viewport.xMax - viewport.xMin;
  const ySpan = viewport.yMax - viewport.yMin;
  const jumpThreshold = height * 1.3;

  const segments: string[] = [];
  let current: string[] = [];
  let prevSy = 0;

  for (let i = 0; i <= samples; i += 1) {
    const sx = (i / samples) * width;
    const wx = viewport.xMin + (sx / width) * xSpan;
    const wy = fnEval(wx);

    if (!Number.isFinite(wy)) {
      if (current.length >= 2) segments.push(`M${current.join("L")}`);
      current = [];
      continue;
    }
    const sy = ((viewport.yMax - wy) / ySpan) * height;
    if (!Number.isFinite(sy) || sy < -height * 3 || sy > height * 4) {
      if (current.length >= 2) segments.push(`M${current.join("L")}`);
      current = [];
      continue;
    }
    if (current.length > 0 && Math.abs(sy - prevSy) > jumpThreshold) {
      if (current.length >= 2) segments.push(`M${current.join("L")}`);
      current = [];
    }
    current.push(`${sx.toFixed(2)},${sy.toFixed(2)}`);
    prevSy = sy;
  }
  if (current.length >= 2) segments.push(`M${current.join("L")}`);
  return segments.join(" ");
}

export function buildGraphSvg(opts: ExportGraphOptions): string {
  const { width, height, viewport, functions, params, angleMode, roots, intersections, showGrid, showMarkers, theme } =
    opts;
  const xSpan = viewport.xMax - viewport.xMin;
  const ySpan = viewport.yMax - viewport.yMin;
  const toSx = (x: number) => ((x - viewport.xMin) / xSpan) * width;
  const toSy = (y: number) => ((viewport.yMax - y) / ySpan) * height;

  const xStep = computeNiceStep(xSpan, Math.max(4, Math.floor(width / 90)));
  const yStep = computeNiceStep(ySpan, Math.max(4, Math.floor(height / 75)));

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
  );
  lines.push(`<defs><clipPath id="plot-clip"><rect x="0" y="0" width="${width}" height="${height}"/></clipPath></defs>`);
  lines.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="${escXml(theme.bg)}"/>`);

  if (showGrid) {
    const gridParts: string[] = [];
    for (let x = Math.ceil(viewport.xMin / xStep) * xStep; x <= viewport.xMax; x += xStep) {
      const sx = toSx(x).toFixed(1);
      gridParts.push(`<line x1="${sx}" y1="0" x2="${sx}" y2="${height}"/>`);
    }
    for (let y = Math.ceil(viewport.yMin / yStep) * yStep; y <= viewport.yMax; y += yStep) {
      const sy = toSy(y).toFixed(1);
      gridParts.push(`<line x1="0" y1="${sy}" x2="${width}" y2="${sy}"/>`);
    }
    lines.push(`<g stroke="${escXml(theme.gridMajor)}" stroke-width="1">${gridParts.join("")}</g>`);
  }

  const zeroX = toSx(0);
  const zeroY = toSy(0);
  lines.push(`<g stroke="${escXml(theme.axis)}" stroke-width="1.5">`);
  if (zeroY >= 0 && zeroY <= height) {
    lines.push(`<line x1="0" y1="${zeroY.toFixed(1)}" x2="${width}" y2="${zeroY.toFixed(1)}"/>`);
  }
  if (zeroX >= 0 && zeroX <= width) {
    lines.push(`<line x1="${zeroX.toFixed(1)}" y1="0" x2="${zeroX.toFixed(1)}" y2="${height}"/>`);
  }
  lines.push(`</g>`);

  // Tick labels
  const labelYPos = zeroY >= 12 && zeroY <= height - 22 ? zeroY + 15 : zeroY < 12 ? 15 : height - 8;
  lines.push(
    `<g fill="${escXml(theme.label)}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600">`
  );
  for (let x = Math.ceil(viewport.xMin / xStep) * xStep; x <= viewport.xMax; x += xStep) {
    if (Math.abs(x) < xStep * 1e-4) continue;
    const sx = toSx(x);
    if (sx < 18 || sx > width - 18) continue;
    lines.push(`<text x="${sx.toFixed(1)}" y="${labelYPos.toFixed(1)}" text-anchor="middle">${escXml(formatTickLabel(x, xStep))}</text>`);
  }
  const placeLeft = zeroX > 44 && zeroX <= width - 8;
  const labelXPos = placeLeft ? zeroX - 7 : Math.max(6, Math.min(width - 42, zeroX + 7));
  const anchor = placeLeft ? "end" : "start";
  for (let y = Math.ceil(viewport.yMin / yStep) * yStep; y <= viewport.yMax; y += yStep) {
    if (Math.abs(y) < yStep * 1e-4) continue;
    const sy = toSy(y);
    if (sy < 14 || sy > height - 14) continue;
    lines.push(`<text x="${labelXPos.toFixed(1)}" y="${(sy + 4).toFixed(1)}" text-anchor="${anchor}">${escXml(formatTickLabel(y, yStep))}</text>`);
  }
  lines.push(`</g>`);

  // Curves
  lines.push(`<g clip-path="url(#plot-clip)" fill="none" stroke-linecap="round" stroke-linejoin="round">`);
  for (const fn of functions) {
    if (!fn.visible || !fn.evaluate) continue;
    const evalX = (x: number) => fn.evaluate!({ x, ...params }, angleMode);
    const d = buildCurvePath(evalX, width, height, viewport);
    if (d) {
      lines.push(`<path d="${d}" stroke="${escXml(fn.color)}" stroke-width="2.4"/>`);
    }
    if (fn.showDerivative) {
      const dd = buildCurvePath((x) => numericalDerivative(evalX, x), width, height, viewport);
      if (dd) {
        lines.push(`<path d="${dd}" stroke="${escXml(fn.color)}" stroke-width="1.6" stroke-dasharray="6 5"/>`);
      }
    }
  }
  lines.push(`</g>`);

  if (showMarkers) {
    for (const root of roots) {
      const sx = toSx(root.x);
      const sy = toSy(0);
      if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
      lines.push(
        `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.5" fill="${escXml(theme.bg)}" stroke="${escXml(root.color)}" stroke-width="2"/>`
      );
    }
    for (const pt of intersections) {
      const sx = toSx(pt.x);
      const sy = toSy(pt.y);
      if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
      lines.push(
        `<polygon points="${sx.toFixed(1)},${(sy - 5.5).toFixed(1)} ${(sx + 5.5).toFixed(1)},${sy.toFixed(1)} ${sx.toFixed(1)},${(sy + 5.5).toFixed(1)} ${(sx - 5.5).toFixed(1)},${sy.toFixed(1)}" fill="${escXml(theme.invBg)}" stroke="${escXml(theme.bg)}" stroke-width="1.4"/>`
      );
    }
  }

  // Legend card
  const activeFns = functions.filter((f) => f.visible && f.evaluate);
  if (activeFns.length > 0) {
    const boxW = Math.min(280, Math.round(width * 0.42));
    const boxH = 18 + activeFns.length * 20;
    const bx = width - boxW - 12;
    const by = 12;
    lines.push(
      `<g><rect x="${bx}" y="${by}" width="${boxW}" height="${boxH}" rx="8" fill="${escXml(theme.bg)}" fill-opacity="0.92" stroke="${escXml(theme.border)}" stroke-width="1"/>`
    );
    activeFns.forEach((fn, idx) => {
      const cy = by + 18 + idx * 20;
      lines.push(`<line x1="${bx + 10}" y1="${cy - 4}" x2="${bx + 26}" y2="${cy - 4}" stroke="${escXml(fn.color)}" stroke-width="2.5"/>`);
      const text = `${fn.label}(x) = ${fn.expression}`.slice(0, 30);
      lines.push(
        `<text x="${bx + 32}" y="${cy}" fill="${escXml(theme.axis)}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600">${escXml(text)}</text>`
      );
    });
    lines.push(`</g>`);
  }

  // Footer attribution
  const paramSummary = `a=${formatNumber(params.a, 2)}  b=${formatNumber(params.b, 2)}  c=${formatNumber(params.c, 2)}  |  grafik.bozkiredu.org`;
  lines.push(
    `<text x="${width - 12}" y="${height - 10}" text-anchor="end" fill="${escXml(theme.label)}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5">${escXml(paramSummary)}</text>`
  );

  lines.push(`</svg>`);
  return lines.join("\n");
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadGraphSvg(opts: ExportGraphOptions, filename = "bozkiredu-grafik.svg"): void {
  const svgStr = buildGraphSvg(opts);
  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  triggerDownload(blob, filename);
}

export function downloadGraphPng(opts: ExportGraphOptions, filename = "bozkiredu-grafik.png"): Promise<void> {
  const svgStr = buildGraphSvg(opts);
  const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = opts.width * scale;
      canvas.height = opts.height * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("PNG çizim bağlamı oluşturulamadı."));
        return;
      }
      ctx.scale(scale, scale);
      ctx.fillStyle = opts.theme.bg;
      ctx.fillRect(0, 0, opts.width, opts.height);
      ctx.drawImage(img, 0, 0, opts.width, opts.height);
      URL.revokeObjectURL(url);

      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          reject(new Error("PNG dosyası üretilemedi."));
          return;
        }
        triggerDownload(pngBlob, filename);
        resolve();
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("SVG görüntüsü PNG'ye dönüştürülemedi."));
    };
    img.src = url;
  });
}
