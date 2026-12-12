// Pure 60 FPS HiDPI Canvas graphing engine

import {
  formatNumber,
  numericalDerivative,
  type IntersectionPoint,
  type RootPoint,
} from "../math/analysis";
import type { AngleMode, EvalVars } from "../math/parser";
import type { ParameterConfig, ViewportBounds } from "./presets";

export interface PlottableFunction {
  id: string;
  label: string;
  expression: string;
  color: string;
  visible: boolean;
  showDerivative: boolean;
  evaluate: ((vars: EvalVars, angleMode?: AngleMode) => number) | null;
}

export interface TracerReadout {
  worldX: number;
  worldY: number;
  snappedFnLabel: string | null;
  snappedY: number | null;
  snappedSlope: number | null;
  snappedColor: string | null;
}

export interface CanvasRenderState {
  viewport: ViewportBounds;
  functions: PlottableFunction[];
  params: ParameterConfig;
  angleMode: AngleMode;
  roots: RootPoint[];
  intersections: IntersectionPoint[];
  showGrid: boolean;
  showMarkers: boolean;
  activeFnId: string | null;
  focusedPoint: { x: number; y: number; label: string } | null;
}

export interface GraphCanvasCallbacks {
  onViewportChange: (next: ViewportBounds) => void;
  onTracerChange: (readout: TracerReadout | null) => void;
}

export function computeNiceStep(span: number, targetTicks: number): number {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const rough = span / Math.max(2, targetTicks);
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  if (norm < 1.5) return 1 * mag;
  if (norm < 3.2) return 2 * mag;
  if (norm < 7.2) return 5 * mag;
  return 10 * mag;
}

export function formatTickLabel(val: number, step: number): string {
  const clean = Math.abs(val) < step * 1e-6 ? 0 : val;
  if (clean === 0) return "0";
  const abs = Math.abs(clean);
  if (abs >= 1e5 || abs < 1e-3) {
    return clean.toExponential(1).replace("e+", "e");
  }
  const decimals = Math.max(0, Math.min(5, -Math.floor(Math.log10(step)) + 1));
  return Number(clean.toFixed(decimals)).toString();
}

export class GraphCanvasEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly host: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: GraphCanvasCallbacks;
  private state: CanvasRenderState;

  private width = 640;
  private height = 420;
  private dpr = 1;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver;

  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartViewport: ViewportBounds | null = null;
  private pointerScreenX: number | null = null;
  private pointerScreenY: number | null = null;

  // Multi-touch pinch state
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartViewport: ViewportBounds | null = null;
  private pinchCenterFracX = 0.5;
  private pinchCenterFracY = 0.5;

  constructor(
    canvas: HTMLCanvasElement,
    host: HTMLElement,
    initialState: CanvasRenderState,
    callbacks: GraphCanvasCallbacks
  ) {
    this.canvas = canvas;
    this.host = host;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      throw new Error("Canvas 2D bağlamı oluşturulamadı.");
    }
    this.ctx = ctx;
    this.state = initialState;
    this.callbacks = callbacks;

    this.resizeObserver = new ResizeObserver(() => {
      this.syncDimensions();
      this.scheduleRender();
    });
    this.resizeObserver.observe(this.host);
    this.syncDimensions();
    this.bindEvents();
    this.scheduleRender();
  }

  public setState(next: CanvasRenderState): void {
    this.state = next;
    this.scheduleRender();
    if (this.pointerScreenX !== null && this.pointerScreenY !== null) {
      this.emitTracer(this.pointerScreenX, this.pointerScreenY);
    }
  }

  public getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  public scheduleRender(): void {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.render();
    });
  }

  public zoomBy(factor: number, centerFracX = 0.5, centerFracY = 0.5): void {
    const vp = this.state.viewport;
    const xSpan = vp.xMax - vp.xMin;
    const ySpan = vp.yMax - vp.yMin;
    const nextXSpan = Math.min(2000, Math.max(0.02, xSpan * factor));
    const nextYSpan = Math.min(2000, Math.max(0.02, ySpan * factor));

    const cx = vp.xMin + xSpan * centerFracX;
    const cy = vp.yMax - ySpan * centerFracY;

    this.callbacks.onViewportChange({
      xMin: cx - nextXSpan * centerFracX,
      xMax: cx + nextXSpan * (1 - centerFracX),
      yMin: cy - nextYSpan * (1 - centerFracY),
      yMax: cy + nextYSpan * centerFracY,
    });
  }

  public panByFraction(dxFrac: number, dyFrac: number): void {
    const vp = this.state.viewport;
    const dx = (vp.xMax - vp.xMin) * dxFrac;
    const dy = (vp.yMax - vp.yMin) * dyFrac;
    this.callbacks.onViewportChange({
      xMin: vp.xMin + dx,
      xMax: vp.xMax + dx,
      yMin: vp.yMin + dy,
      yMax: vp.yMax + dy,
    });
  }

  public equalizeAspect(): void {
    const vp = this.state.viewport;
    const xSpan = vp.xMax - vp.xMin;
    const aspect = this.height / Math.max(1, this.width);
    const desiredYSpan = xSpan * aspect;
    const yMid = 0.5 * (vp.yMin + vp.yMax);
    this.callbacks.onViewportChange({
      xMin: vp.xMin,
      xMax: vp.xMax,
      yMin: yMid - desiredYSpan / 2,
      yMax: yMid + desiredYSpan / 2,
    });
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
  }

  private syncDimensions(): void {
    const rect = this.host.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w !== this.width || h !== this.height || dpr !== this.dpr) {
      this.width = w;
      this.height = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
  }

  private bindEvents(): void {
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
  }

  private toScreenX(x: number): number {
    const { xMin, xMax } = this.state.viewport;
    return ((x - xMin) / (xMax - xMin)) * this.width;
  }

  private toScreenY(y: number): number {
    const { yMin, yMax } = this.state.viewport;
    return ((yMax - y) / (yMax - yMin)) * this.height;
  }

  private toWorldX(sx: number): number {
    const { xMin, xMax } = this.state.viewport;
    return xMin + (sx / this.width) * (xMax - xMin);
  }

  private toWorldY(sy: number): number {
    const { yMin, yMax } = this.state.viewport;
    return yMax - (sy / this.height) * (yMax - yMin);
  }

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const fx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const fy = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    const factor = event.deltaY > 0 ? 1.14 : 1 / 1.14;
    this.zoomBy(factor, fx, fy);
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    this.canvas.setPointerCapture(event.pointerId);
    const rect = this.canvas.getBoundingClientRect();
    const lx = event.clientX - rect.left;
    const ly = event.clientY - rect.top;
    this.activePointers.set(event.pointerId, { x: lx, y: ly });

    if (this.activePointers.size === 2) {
      const pts = [...this.activePointers.values()];
      const p0 = pts[0]!;
      const p1 = pts[1]!;
      this.pinchStartDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      this.pinchStartViewport = { ...this.state.viewport };
      this.pinchCenterFracX = (p0.x + p1.x) / (2 * this.width);
      this.pinchCenterFracY = (p0.y + p1.y) / (2 * this.height);
      this.isDragging = false;
      return;
    }

    this.isDragging = true;
    this.dragStartX = lx;
    this.dragStartY = ly;
    this.dragStartViewport = { ...this.state.viewport };
    this.host.classList.add("is-dragging");
  };

  private onPointerMove = (event: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const lx = event.clientX - rect.left;
    const ly = event.clientY - rect.top;
    this.pointerScreenX = lx;
    this.pointerScreenY = ly;

    if (this.activePointers.has(event.pointerId)) {
      this.activePointers.set(event.pointerId, { x: lx, y: ly });
    }

    if (this.activePointers.size === 2 && this.pinchStartViewport && this.pinchStartDist > 8) {
      const pts = [...this.activePointers.values()];
      const p0 = pts[0]!;
      const p1 = pts[1]!;
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (dist > 8) {
        const scale = this.pinchStartDist / dist;
        const vp = this.pinchStartViewport;
        const xSpan = vp.xMax - vp.xMin;
        const ySpan = vp.yMax - vp.yMin;
        const nextX = Math.min(2000, Math.max(0.02, xSpan * scale));
        const nextY = Math.min(2000, Math.max(0.02, ySpan * scale));
        const cx = vp.xMin + xSpan * this.pinchCenterFracX;
        const cy = vp.yMax - ySpan * this.pinchCenterFracY;
        this.callbacks.onViewportChange({
          xMin: cx - nextX * this.pinchCenterFracX,
          xMax: cx + nextX * (1 - this.pinchCenterFracX),
          yMin: cy - nextY * (1 - this.pinchCenterFracY),
          yMax: cy + nextY * this.pinchCenterFracY,
        });
      }
      return;
    }

    if (this.isDragging && this.dragStartViewport) {
      const dxPx = lx - this.dragStartX;
      const dyPx = ly - this.dragStartY;
      const vp = this.dragStartViewport;
      const dxWorld = (dxPx / this.width) * (vp.xMax - vp.xMin);
      const dyWorld = (dyPx / this.height) * (vp.yMax - vp.yMin);
      this.callbacks.onViewportChange({
        xMin: vp.xMin - dxWorld,
        xMax: vp.xMax - dxWorld,
        yMin: vp.yMin + dyWorld,
        yMax: vp.yMax + dyWorld,
      });
    }

    this.emitTracer(lx, ly);
    this.scheduleRender();
  };

  private onPointerUp = (event: PointerEvent): void => {
    this.activePointers.delete(event.pointerId);
    if (this.activePointers.size < 2) {
      this.pinchStartViewport = null;
    }
    if (this.activePointers.size === 0) {
      this.isDragging = false;
      this.dragStartViewport = null;
      this.host.classList.remove("is-dragging");
    }
  };

  private onPointerLeave = (): void => {
    if (!this.isDragging) {
      this.pointerScreenX = null;
      this.pointerScreenY = null;
      this.callbacks.onTracerChange(null);
      this.scheduleRender();
    }
  };

  private computeTracerAt(sx: number, sy: number): TracerReadout {
    const worldX = this.toWorldX(sx);
    const worldY = this.toWorldY(sy);
    const { functions, params, angleMode } = this.state;

    let bestDistPx = 42;
    let bestFn: PlottableFunction | null = null;
    let bestY: number | null = null;

    for (const fn of functions) {
      if (!fn.visible || !fn.evaluate) continue;
      const y = fn.evaluate({ x: worldX, ...params }, angleMode);
      if (!Number.isFinite(y)) continue;
      const curveSy = this.toScreenY(y);
      const dist = Math.abs(curveSy - sy);
      if (dist < bestDistPx) {
        bestDistPx = dist;
        bestFn = fn;
        bestY = y;
      }
    }

    // Fallback to active or first visible function so cursor always traces a function cleanly
    if (!bestFn) {
      const candidate =
        functions.find((f) => f.id === this.state.activeFnId && f.visible && f.evaluate) ??
        functions.find((f) => f.visible && f.evaluate);
      if (candidate?.evaluate) {
        const y = candidate.evaluate({ x: worldX, ...params }, angleMode);
        if (Number.isFinite(y)) {
          bestFn = candidate;
          bestY = y;
        }
      }
    }

    let snappedSlope: number | null = null;
    if (bestFn?.evaluate && bestY !== null) {
      const slope = numericalDerivative(
        (x) => bestFn!.evaluate!({ x, ...params }, angleMode),
        worldX
      );
      snappedSlope = Number.isFinite(slope) ? slope : null;
    }

    return {
      worldX,
      worldY,
      snappedFnLabel: bestFn ? bestFn.label : null,
      snappedY: bestY,
      snappedSlope,
      snappedColor: bestFn ? bestFn.color : null,
    };
  }

  private emitTracer(sx: number, sy: number): void {
    this.callbacks.onTracerChange(this.computeTracerAt(sx, sy));
  }

  private readThemeColors() {
    const styles = getComputedStyle(document.documentElement);
    return {
      bg: styles.getPropertyValue("--canvas-bg").trim() || "#ffffff",
      gridMinor: styles.getPropertyValue("--canvas-grid-minor").trim() || "rgba(0,0,0,0.06)",
      gridMajor: styles.getPropertyValue("--canvas-grid-major").trim() || "rgba(0,0,0,0.14)",
      axis: styles.getPropertyValue("--canvas-axis").trim() || "#000000",
      label: styles.getPropertyValue("--canvas-label").trim() || "#4a4a4a",
      invBg: styles.getPropertyValue("--inv-bg").trim() || "#000000",
      invInk: styles.getPropertyValue("--inv-ink").trim() || "#ffffff",
    };
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const colors = this.readThemeColors();
    const { viewport, functions, params, angleMode, showGrid, showMarkers, roots, intersections, focusedPoint } =
      this.state;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Background
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, w, h);

    const xSpan = viewport.xMax - viewport.xMin;
    const ySpan = viewport.yMax - viewport.yMin;
    const xStep = computeNiceStep(xSpan, Math.max(4, Math.floor(w / 85)));
    const yStep = computeNiceStep(ySpan, Math.max(4, Math.floor(h / 72)));

    // 2. Gridlines (minor + major)
    if (showGrid) {
      const minorX = xStep / 4;
      const minorY = yStep / 4;
      ctx.strokeStyle = colors.gridMinor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = Math.ceil(viewport.xMin / minorX) * minorX; x <= viewport.xMax; x += minorX) {
        const sx = Math.round(this.toScreenX(x)) + 0.5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
      }
      for (let y = Math.ceil(viewport.yMin / minorY) * minorY; y <= viewport.yMax; y += minorY) {
        const sy = Math.round(this.toScreenY(y)) + 0.5;
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
      }
      ctx.stroke();

      ctx.strokeStyle = colors.gridMajor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = Math.ceil(viewport.xMin / xStep) * xStep; x <= viewport.xMax; x += xStep) {
        const sx = Math.round(this.toScreenX(x)) + 0.5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
      }
      for (let y = Math.ceil(viewport.yMin / yStep) * yStep; y <= viewport.yMax; y += yStep) {
        const sy = Math.round(this.toScreenY(y)) + 0.5;
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
      }
      ctx.stroke();
    }

    // 3. Axes & Tick Labels
    const zeroX = this.toScreenX(0);
    const zeroY = this.toScreenY(0);
    const axisX = Math.max(0, Math.min(w, zeroX));
    const axisY = Math.max(0, Math.min(h, zeroY));

    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (zeroY >= 0 && zeroY <= h) {
      ctx.moveTo(0, Math.round(zeroY) + 0.5);
      ctx.lineTo(w, Math.round(zeroY) + 0.5);
    }
    if (zeroX >= 0 && zeroX <= w) {
      ctx.moveTo(Math.round(zeroX) + 0.5, 0);
      ctx.lineTo(Math.round(zeroX) + 0.5, h);
    }
    ctx.stroke();

    // Tick numbers
    ctx.fillStyle = colors.label;
    ctx.font = '600 11px "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = "top";
    ctx.textAlign = "center";

    const labelYPos = zeroY >= 10 && zeroY <= h - 22 ? zeroY + 6 : zeroY < 10 ? 6 : h - 18;
    for (let x = Math.ceil(viewport.xMin / xStep) * xStep; x <= viewport.xMax; x += xStep) {
      if (Math.abs(x) < xStep * 1e-4) continue;
      const sx = this.toScreenX(x);
      if (sx < 18 || sx > w - 18) continue;
      ctx.fillText(formatTickLabel(x, xStep), sx, labelYPos);
    }

    ctx.textBaseline = "middle";
    const placeLeft = zeroX > 44 && zeroX <= w - 8;
    ctx.textAlign = placeLeft ? "right" : "left";
    const labelXPos = placeLeft ? zeroX - 7 : Math.max(6, Math.min(w - 42, zeroX + 7));
    for (let y = Math.ceil(viewport.yMin / yStep) * yStep; y <= viewport.yMax; y += yStep) {
      if (Math.abs(y) < yStep * 1e-4) continue;
      const sy = this.toScreenY(y);
      if (sy < 14 || sy > h - 14) continue;
      ctx.fillText(formatTickLabel(y, yStep), labelXPos, sy);
    }

    // Axis letters x / y
    ctx.fillStyle = colors.axis;
    ctx.font = '700 12px "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("x", w - 8, Math.max(18, Math.min(h - 6, axisY - 6)));
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("y", Math.max(8, Math.min(w - 18, axisX + 8)), 8);

    // 4. Curves & Derivatives
    const sampleCount = Math.min(1800, Math.max(480, Math.round(w * 2)));
    const jumpThreshold = h * 1.4;

    const plotCurve = (
      fnEval: (x: number) => number,
      color: string,
      dashed: boolean,
      lineWidth: number
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.setLineDash(dashed ? [6, 5] : []);
      ctx.beginPath();

      let penDown = false;
      let prevSy = 0;

      for (let i = 0; i <= sampleCount; i += 1) {
        const sx = (i / sampleCount) * w;
        const wx = this.toWorldX(sx);
        const wy = fnEval(wx);

        if (!Number.isFinite(wy)) {
          penDown = false;
          continue;
        }
        const sy = this.toScreenY(wy);
        if (!Number.isFinite(sy) || sy < -h * 4 || sy > h * 5) {
          penDown = false;
          continue;
        }
        if (penDown && Math.abs(sy - prevSy) > jumpThreshold) {
          penDown = false;
        }
        if (!penDown) {
          ctx.moveTo(sx, sy);
          penDown = true;
        } else {
          ctx.lineTo(sx, sy);
        }
        prevSy = sy;
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const fn of functions) {
      if (!fn.visible || !fn.evaluate) continue;
      const evalX = (x: number) => fn.evaluate!({ x, ...params }, angleMode);
      plotCurve(evalX, fn.color, false, 2.4);

      if (fn.showDerivative) {
        plotCurve(
          (x) => numericalDerivative(evalX, x),
          fn.color,
          true,
          1.6
        );
      }
    }

    // 5. Roots & Intersections markers
    if (showMarkers) {
      for (const root of roots) {
        const sx = this.toScreenX(root.x);
        const sy = this.toScreenY(0);
        if (sx < -8 || sx > w + 8 || sy < -8 || sy > h + 8) continue;
        ctx.fillStyle = colors.bg;
        ctx.strokeStyle = root.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      for (const pt of intersections) {
        const sx = this.toScreenX(pt.x);
        const sy = this.toScreenY(pt.y);
        if (sx < -8 || sx > w + 8 || sy < -8 || sy > h + 8) continue;
        ctx.fillStyle = colors.invBg;
        ctx.strokeStyle = colors.bg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 6);
        ctx.lineTo(sx + 6, sy);
        ctx.lineTo(sx, sy + 6);
        ctx.lineTo(sx - 6, sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 6. Focused Point highlight
    if (focusedPoint) {
      const sx = this.toScreenX(focusedPoint.x);
      const sy = this.toScreenY(focusedPoint.y);
      if (sx >= 0 && sx <= w && sy >= 0 && sy <= h) {
        ctx.save();
        ctx.strokeStyle = colors.axis;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sx, sy, 9, 0, Math.PI * 2);
        ctx.stroke();

        const tag = `${focusedPoint.label}: (${formatNumber(focusedPoint.x, 3)}, ${formatNumber(focusedPoint.y, 3)})`;
        ctx.font = '700 11px "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';
        const tw = ctx.measureText(tag).width + 12;
        const bx = Math.max(8, Math.min(w - tw - 8, sx + 12));
        const by = Math.max(8, Math.min(h - 28, sy - 26));
        ctx.fillStyle = colors.invBg;
        ctx.fillRect(bx, by, tw, 22);
        ctx.fillStyle = colors.invInk;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(tag, bx + 6, by + 11);
        ctx.restore();
      }
    }

    // 7. Interactive Coordinate Tracer crosshair & snapped dot
    if (this.pointerScreenX !== null && this.pointerScreenY !== null && !this.isDragging) {
      const tracer = this.computeTracerAt(this.pointerScreenX, this.pointerScreenY);
      const sx = this.pointerScreenX;
      ctx.save();
      ctx.strokeStyle = colors.gridMajor;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      if (tracer.snappedY !== null) {
        const snapSy = this.toScreenY(tracer.snappedY);
        if (snapSy >= 0 && snapSy <= h) {
          ctx.moveTo(0, snapSy);
          ctx.lineTo(w, snapSy);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);

      if (tracer.snappedY !== null && tracer.snappedColor) {
        const snapSy = this.toScreenY(tracer.snappedY);
        if (snapSy >= -6 && snapSy <= h + 6) {
          ctx.fillStyle = tracer.snappedColor;
          ctx.strokeStyle = colors.bg;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sx, snapSy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
