import { describe, expect, it } from "vitest";
import { solveLinearSystem } from "../src/tools/matrix";
import { solveQuadratic } from "../src/tools/quadratic";
import { convertSiUnit } from "../src/tools/siUnits";

describe("Quadratic solver", () => {
  it("solves two real roots, double root, complex roots and linear fallback", () => {
    const two = solveQuadratic(1, -3, -4);
    expect(two.kind).toBe("two-real");
    expect(two.discriminant).toBe(25);
    expect(two.realRoots[0]).toBeCloseTo(-1, 8);
    expect(two.realRoots[1]).toBeCloseTo(4, 8);
    expect(two.vertex?.x).toBeCloseTo(1.5, 8);

    const dbl = solveQuadratic(1, -4, 4);
    expect(dbl.kind).toBe("double-real");
    expect(dbl.discriminant).toBe(0);
    expect(dbl.realRoots[0]).toBeCloseTo(2, 8);

    const cplx = solveQuadratic(1, 2, 5);
    expect(cplx.kind).toBe("complex");
    expect(cplx.discriminant).toBe(-16);
    expect(cplx.realRoots).toHaveLength(0);

    const lin = solveQuadratic(0, 2, -6);
    expect(lin.kind).toBe("linear");
    expect(lin.realRoots[0]).toBeCloseTo(3, 8);
  });
});

describe("2x2 and 3x3 Matrix solver", () => {
  it("solves unique 2x2 and 3x3 systems and computes inverse", () => {
    const s2 = solveLinearSystem(
      2,
      [
        [2, 1],
        [1, -1],
      ],
      [5, 1]
    );
    expect(s2.status).toBe("unique");
    expect(s2.determinant).toBeCloseTo(-3, 8);
    expect(s2.solution?.[0]).toBeCloseTo(2, 8);
    expect(s2.solution?.[1]).toBeCloseTo(1, 8);
    expect(s2.inverse).not.toBeNull();

    const s3 = solveLinearSystem(
      3,
      [
        [2, 1, -1],
        [-3, -1, 2],
        [-2, 1, 2],
      ],
      [8, -11, -3]
    );
    expect(s3.status).toBe("unique");
    expect(s3.determinant).toBeCloseTo(-1, 8);
    expect(s3.solution?.[0]).toBeCloseTo(2, 6);
    expect(s3.solution?.[1]).toBeCloseTo(3, 6);
    expect(s3.solution?.[2]).toBeCloseTo(-1, 6);
  });

  it("distinguishes inconsistent and infinite-solution singular systems", () => {
    const inconsistent = solveLinearSystem(
      2,
      [
        [2, 4],
        [1, 2],
      ],
      [6, 5]
    );
    expect(inconsistent.determinant).toBe(0);
    expect(inconsistent.status).toBe("inconsistent");
    expect(inconsistent.inverse).toBeNull();

    const infinite = solveLinearSystem(
      2,
      [
        [2, 4],
        [1, 2],
      ],
      [6, 3]
    );
    expect(infinite.determinant).toBe(0);
    expect(infinite.status).toBe("infinite");
  });
});

describe("Physics & Chemistry SI Unit Converter", () => {
  it("converts linear and affine temperature units accurately", () => {
    const temp = convertSiUnit("temperature", "C", "F", 100);
    expect(temp?.outputValue).toBeCloseTo(212, 8);
    expect(temp?.baseValue).toBeCloseTo(373.15, 8);

    const pressure = convertSiUnit("pressure", "atm", "kPa", 1);
    expect(pressure?.outputValue).toBeCloseTo(101.325, 6);

    const energy = convertSiUnit("energy", "kcal", "J", 1);
    expect(energy?.outputValue).toBeCloseTo(4184, 6);

    const speed = convertSiUnit("speed", "kmh", "mps", 72);
    expect(speed?.outputValue).toBeCloseTo(20, 8);
  });
});
