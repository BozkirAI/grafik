// Numerical analysis: central-difference derivatives, root finding, and curve intersections

import type { AngleMode, EvalVars } from "./parser";

export type ScalarFn = (x: number) => number;

export interface RootPoint {
  fnId: string;
  fnLabel: string;
  color: string;
  x: number;
  y: number;
}

export interface IntersectionPoint {
  fnIdA: string;
  fnIdB: string;
  label: string;
  x: number;
  y: number;
}

export function numericalDerivative(fn: ScalarFn, x: number): number {
  const h = Math.max(1e-5, Math.abs(x) * 1e-5);
  const fPlus = fn(x + h);
  const fMinus = fn(x - h);
  if (!Number.isFinite(fPlus) || !Number.isFinite(fMinus)) {
    return Number.NaN;
  }
  const slope = (fPlus - fMinus) / (2 * h);
  // Filter extreme jumps near vertical asymptotes
  if (!Number.isFinite(slope) || Math.abs(slope) > 1e6) {
    return Number.NaN;
  }
  return slope;
}

function refineBisection(fn: ScalarFn, lo: number, hi: number, iterations = 34): number | null {
  let a = lo;
  let b = hi;
  let fa = fn(a);
  let fb = fn(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) return null;
  if (Math.abs(fa) < 1e-11) return a;
  if (Math.abs(fb) < 1e-11) return b;
  if (fa * fb > 0) return null;

  for (let i = 0; i < iterations; i += 1) {
    const mid = 0.5 * (a + b);
    const fm = fn(mid);
    if (!Number.isFinite(fm)) return null;
    if (Math.abs(fm) < 1e-10) {
      return mid;
    }
    if (Math.abs(b - a) < 1e-11) {
      break;
    }
    if (fa * fm <= 0) {
      b = mid;
      fb = fm;
    } else {
      a = mid;
      fa = fm;
    }
  }
  const res = 0.5 * (a + b);
  const fRes = fn(res);
  // Reject vertical asymptotes (e.g., tan(x) changing sign across pi/2)
  if (!Number.isFinite(fRes) || Math.abs(fRes) > 1e-3) {
    return null;
  }
  const probe = Math.max(1e-5, Math.abs(hi - lo) * 0.25);
  const fLeft = fn(res - probe);
  const fRight = fn(res + probe);
  if (!Number.isFinite(fLeft) || !Number.isFinite(fRight) || Math.abs(fLeft) > 25 || Math.abs(fRight) > 25) {
    return null;
  }
  return res;
}

function refineMinimumAbs(fn: ScalarFn, lo: number, hi: number): number | null {
  // Golden-section minimization on |fn(x)| to catch tangent roots like x^2 = 0
  let a = lo;
  let b = hi;
  const phi = (Math.sqrt(5) - 1) / 2;
  let c = b - phi * (b - a);
  let d = a + phi * (b - a);
  let fc = Math.abs(fn(c));
  let fd = Math.abs(fn(d));

  for (let i = 0; i < 32; i += 1) {
    if (!Number.isFinite(fc) || !Number.isFinite(fd)) return null;
    if (fc < fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - phi * (b - a);
      fc = Math.abs(fn(c));
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + phi * (b - a);
      fd = Math.abs(fn(d));
    }
  }
  const mid = 0.5 * (a + b);
  const val = fn(mid);
  if (!Number.isFinite(val) || Math.abs(val) > 1e-4) {
    return null;
  }
  return mid;
}

export function findZerosInRange(
  fn: ScalarFn,
  xMin: number,
  xMax: number,
  samples = 420,
  maxPoints = 12
): number[] {
  if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMax <= xMin) {
    return [];
  }

  const roots: number[] = [];
  const step = (xMax - xMin) / samples;
  const dedupeTol = Math.max(1e-4, (xMax - xMin) * 1e-3);

  const pushUnique = (x: number) => {
    const cleanX = Math.abs(x) < 1e-9 ? 0 : x;
    if (!roots.some((r) => Math.abs(r - cleanX) < dedupeTol)) {
      roots.push(cleanX);
    }
  };

  let prevX = xMin;
  let prevY = fn(prevX);
  let prevPrevY = Number.NaN;

  for (let i = 1; i <= samples && roots.length < maxPoints; i += 1) {
    const x = xMin + i * step;
    const y = fn(x);

    if (Number.isFinite(y) && Math.abs(y) < 1e-9) {
      pushUnique(x);
    } else if (Number.isFinite(prevY) && Number.isFinite(y)) {
      if ((prevY < 0 && y > 0) || (prevY > 0 && y < 0)) {
        // Avoid bracketing across huge asymptote jumps
        const jumpLimit = Math.max(50, 200 / Math.max(step, 1e-4));
        if (Math.abs(y - prevY) < jumpLimit) {
          const root = refineBisection(fn, prevX, x);
          if (root !== null) pushUnique(root);
        }
      } else if (
        i >= 2 &&
        Number.isFinite(prevPrevY) &&
        Math.abs(prevY) <= Math.abs(prevPrevY) &&
        Math.abs(prevY) <= Math.abs(y) &&
        Math.abs(prevY) < Math.max(0.25, step * 2)
      ) {
        const tangentRoot = refineMinimumAbs(fn, prevX - step, x);
        if (tangentRoot !== null) pushUnique(tangentRoot);
      }
    }

    prevPrevY = prevY;
    prevX = x;
    prevY = y;
  }

  return roots.sort((a, b) => a - b);
}

export interface AnalyzableFunction {
  id: string;
  label: string;
  color: string;
  visible: boolean;
  evaluate: (vars: EvalVars, angleMode?: AngleMode) => number;
}

export function analyzeVisibleFunctions(
  functions: AnalyzableFunction[],
  params: { a: number; b: number; c: number },
  angleMode: AngleMode,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number
): { roots: RootPoint[]; intersections: IntersectionPoint[] } {
  const active = functions.filter((f) => f.visible);
  const roots: RootPoint[] = [];
  const intersections: IntersectionPoint[] = [];
  const yMargin = (yMax - yMin) * 0.15;

  const evalMap = new Map<string, ScalarFn>();
  for (const fn of active) {
    const scalar: ScalarFn = (x) =>
      fn.evaluate({ x, a: params.a, b: params.b, c: params.c }, angleMode);
    evalMap.set(fn.id, scalar);

    if (yMin - yMargin <= 0 && yMax + yMargin >= 0) {
      const xs = findZerosInRange(scalar, xMin, xMax, 380, 10);
      for (const rx of xs) {
        roots.push({
          fnId: fn.id,
          fnLabel: fn.label,
          color: fn.color,
          x: rx,
          y: 0,
        });
      }
    }
  }

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const fA = active[i]!;
      const fB = active[j]!;
      const evalA = evalMap.get(fA.id)!;
      const evalB = evalMap.get(fB.id)!;
      const diff: ScalarFn = (x) => evalA(x) - evalB(x);
      const xs = findZerosInRange(diff, xMin, xMax, 360, 8);
      for (const ix of xs) {
        const iy = evalA(ix);
        if (
          Number.isFinite(iy) &&
          iy >= yMin - yMargin &&
          iy <= yMax + yMargin
        ) {
          intersections.push({
            fnIdA: fA.id,
            fnIdB: fB.id,
            label: `${fA.label} ∩ ${fB.label}`,
            x: ix,
            y: Math.abs(iy) < 1e-9 ? 0 : iy,
          });
        }
      }
    }
  }

  return { roots, intersections };
}

export function formatNumber(n: number, maxDecimals = 4): string {
  if (!Number.isFinite(n)) return "Tanımsız";
  const clean = Math.abs(n) < 1e-10 ? 0 : n;
  const abs = Math.abs(clean);
  if (abs !== 0 && (abs >= 1e7 || abs < 1e-4)) {
    return clean.toExponential(3).replace("e+", "×10^").replace("e", "×10^");
  }
  return Number(clean.toFixed(maxDecimals)).toString();
}
