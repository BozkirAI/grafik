import { describe, expect, it } from "vitest";
import { compileExpression } from "../src/math/parser";

describe("Safe local math parser", () => {
  it("evaluates polynomials, operator precedence, right-associative powers and unary minus", () => {
    const p1 = compileExpression("2*x^2 - 3*x + 5");
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    expect(p1.evaluate({ x: 3, a: 1, b: 1, c: 0 })).toBeCloseTo(14, 10);

    const p2 = compileExpression("-x^2");
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    expect(p2.evaluate({ x: 3, a: 1, b: 1, c: 0 })).toBe(-9);

    const p3 = compileExpression("2^3^2");
    expect(p3.ok).toBe(true);
    if (!p3.ok) return;
    expect(p3.evaluate({ x: 0, a: 1, b: 1, c: 0 })).toBe(512);
  });

  it("supports implicit multiplication, live parameters a,b,c and absolute value bars", () => {
    const expr = compileExpression("a|x - b| + c");
    expect(expr.ok).toBe(true);
    if (!expr.ok) return;
    expect(expr.evaluate({ x: -1, a: 2, b: 3, c: -5 })).toBeCloseTo(3, 10);

    const poly = compileExpression("ax^2 + bx + c");
    expect(poly.ok).toBe(true);
    if (!poly.ok) return;
    expect(poly.evaluate({ x: 2, a: 3, b: -1, c: 4 })).toBeCloseTo(14, 10);

    const parenMul = compileExpression("(x+1)(x-1)");
    expect(parenMul.ok).toBe(true);
    if (!parenMul.ok) return;
    expect(parenMul.evaluate({ x: 4, a: 1, b: 1, c: 0 })).toBeCloseTo(15, 10);
  });

  it("handles trigonometric functions in rad and deg modes, plus log, ln, exp", () => {
    const trig = compileExpression("sin(x) + cos(x)");
    expect(trig.ok).toBe(true);
    if (!trig.ok) return;
    expect(trig.evaluate({ x: Math.PI / 2, a: 1, b: 1, c: 0 }, "rad")).toBeCloseTo(1, 10);
    expect(trig.evaluate({ x: 90, a: 1, b: 1, c: 0 }, "deg")).toBeCloseTo(1, 10);

    const expLog = compileExpression("ln(exp(x)) + log(100)");
    expect(expLog.ok).toBe(true);
    if (!expLog.ok) return;
    expect(expLog.evaluate({ x: 3.5, a: 1, b: 1, c: 0 })).toBeCloseTo(5.5, 10);
  });

  it("returns NaN on out-of-domain inputs and rejects unsafe / invalid syntax without throwing", () => {
    const lnExpr = compileExpression("ln(x)");
    expect(lnExpr.ok).toBe(true);
    if (lnExpr.ok) {
      expect(Number.isNaN(lnExpr.evaluate({ x: -2, a: 1, b: 1, c: 0 }))).toBe(true);
    }

    const malicious = compileExpression("window.alert(1)");
    expect(malicious.ok).toBe(false);

    const unclosed = compileExpression("sin(x + 2");
    expect(unclosed.ok).toBe(false);

    const empty = compileExpression("   ");
    expect(empty.ok).toBe(false);
  });
});
