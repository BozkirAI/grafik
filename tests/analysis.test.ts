import { describe, expect, it } from "vitest";
import {
  analyzeVisibleFunctions,
  findZerosInRange,
  numericalDerivative,
} from "../src/math/analysis";
import { compileExpression } from "../src/math/parser";

describe("Numerical analysis (derivatives, roots, intersections)", () => {
  it("computes accurate central-difference derivatives", () => {
    const slopeSin = numericalDerivative((x) => Math.sin(x), 0.7);
    expect(slopeSin).toBeCloseTo(Math.cos(0.7), 5);

    const slopeCubic = numericalDerivative((x) => x * x * x - 2 * x, 2);
    expect(slopeCubic).toBeCloseTo(10, 4);
  });

  it("finds simple roots and even-multiplicity tangent roots", () => {
    const simpleRoots = findZerosInRange((x) => x * x - 4, -5, 5);
    expect(simpleRoots).toHaveLength(2);
    expect(simpleRoots[0]).toBeCloseTo(-2, 4);
    expect(simpleRoots[1]).toBeCloseTo(2, 4);

    const tangentRoots = findZerosInRange((x) => (x - 1.5) * (x - 1.5), -3, 5);
    expect(tangentRoots).toHaveLength(1);
    expect(tangentRoots[0]).toBeCloseTo(1.5, 3);
  });

  it("does not misidentify tan(x) vertical asymptotes as roots", () => {
    const tanExpr = compileExpression("tan(x)");
    expect(tanExpr.ok).toBe(true);
    if (!tanExpr.ok) return;
    const roots = findZerosInRange(
      (x) => tanExpr.evaluate({ x, a: 1, b: 1, c: 0 }, "rad"),
      -3.5,
      3.5
    );
    // Expected zeros near -pi, 0, +pi — NOT +/- pi/2!
    for (const r of roots) {
      expect(Math.abs(Math.abs(r) - Math.PI / 2)).toBeGreaterThan(0.1);
    }
    expect(roots.some((r) => Math.abs(r) < 1e-3)).toBe(true);
  });

  it("finds pairwise intersections between visible functions", () => {
    const f1 = compileExpression("x^2 - 2");
    const f2 = compileExpression("x");
    expect(f1.ok && f2.ok).toBe(true);
    if (!f1.ok || !f2.ok) return;

    const { roots, intersections } = analyzeVisibleFunctions(
      [
        { id: "1", label: "f1", color: "#0f62fe", visible: true, evaluate: f1.evaluate },
        { id: "2", label: "f2", color: "#d92d20", visible: true, evaluate: f2.evaluate },
      ],
      { a: 1, b: 1, c: 0 },
      "rad",
      -5,
      5,
      -5,
      5
    );

    expect(roots.length).toBeGreaterThanOrEqual(3); // -sqrt(2), 0, +sqrt(2)
    expect(intersections).toHaveLength(2);
    expect(intersections[0]!.x).toBeCloseTo(-1, 3);
    expect(intersections[0]!.y).toBeCloseTo(-1, 3);
    expect(intersections[1]!.x).toBeCloseTo(2, 3);
    expect(intersections[1]!.y).toBeCloseTo(2, 3);
  });
});
