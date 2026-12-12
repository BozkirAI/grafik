// 2x2 and 3x3 matrix determinant, linear system (Ax = b), transpose & inverse solver

import { formatNumber } from "../math/analysis";
import type { SolutionStep } from "./quadratic";

export type MatrixSize = 2 | 3;

export interface MatrixSolution {
  size: MatrixSize;
  determinant: number;
  status: "unique" | "infinite" | "inconsistent";
  cramerDets: number[];
  solution: number[] | null;
  transpose: number[][];
  inverse: number[][] | null;
  steps: SolutionStep[];
}

export function det2(m: number[][]): number {
  return m[0]![0]! * m[1]![1]! - m[0]![1]! * m[1]![0]!;
}

export function det3(m: number[][]): number {
  const [r0, r1, r2] = [m[0]!, m[1]!, m[2]!];
  return (
    r0[0]! * (r1[1]! * r2[2]! - r1[2]! * r2[1]!) -
    r0[1]! * (r1[0]! * r2[2]! - r1[2]! * r2[0]!) +
    r0[2]! * (r1[0]! * r2[1]! - r1[1]! * r2[0]!)
  );
}

function replaceColumn(a: number[][], col: number, vec: number[]): number[][] {
  return a.map((row, rIdx) =>
    row.map((val, cIdx) => (cIdx === col ? vec[rIdx]! : val))
  );
}

function matrixRank(mat: number[][]): number {
  const rows = mat.length;
  const cols = mat[0]?.length ?? 0;
  const work = mat.map((r) => [...r]);
  let rank = 0;

  for (let col = 0; col < cols && rank < rows; col += 1) {
    let pivotRow = rank;
    for (let r = rank + 1; r < rows; r += 1) {
      if (Math.abs(work[r]![col]!) > Math.abs(work[pivotRow]![col]!)) {
        pivotRow = r;
      }
    }
    if (Math.abs(work[pivotRow]![col]!) < 1e-10) continue;

    [work[rank], work[pivotRow]] = [work[pivotRow]!, work[rank]!];
    const pivotVal = work[rank]![col]!;
    for (let c = col; c < cols; c += 1) {
      work[rank]![c] = work[rank]![c]! / pivotVal;
    }
    for (let r = 0; r < rows; r += 1) {
      if (r === rank) continue;
      const factor = work[r]![col]!;
      for (let c = col; c < cols; c += 1) {
        work[r]![c] = work[r]![c]! - factor * work[rank]![c]!;
      }
    }
    rank += 1;
  }
  return rank;
}

function transposeMatrix(a: number[][]): number[][] {
  const n = a.length;
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => a[c]![r]!)
  );
}

function inverseMatrix(a: number[][], determinant: number): number[][] | null {
  if (Math.abs(determinant) < 1e-11) return null;
  if (a.length === 2) {
    return [
      [a[1]![1]! / determinant, -a[0]![1]! / determinant],
      [-a[1]![0]! / determinant, a[0]![0]! / determinant],
    ];
  }
  // 3x3 adjugate / det
  const cofactor = (row: number, col: number): number => {
    const sub: number[][] = [];
    for (let r = 0; r < 3; r += 1) {
      if (r === row) continue;
      const line: number[] = [];
      for (let c = 0; c < 3; c += 1) {
        if (c === col) continue;
        line.push(a[r]![c]!);
      }
      sub.push(line);
    }
    const sign = (row + col) % 2 === 0 ? 1 : -1;
    return sign * det2(sub);
  };
  const inv: number[][] = Array.from({ length: 3 }, () => [0, 0, 0]);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      inv[c]![r] = cofactor(r, c) / determinant;
    }
  }
  return inv;
}

export function solveLinearSystem(
  size: MatrixSize,
  matrixA: number[][],
  vectorB: number[]
): MatrixSolution {
  const a = matrixA.slice(0, size).map((row) => row.slice(0, size));
  const b = vectorB.slice(0, size);
  const calcDet = size === 2 ? det2 : det3;
  const detRaw = calcDet(a);
  const determinant = Math.abs(detRaw) < 1e-11 ? 0 : detRaw;
  const varNames = size === 2 ? ["x", "y"] : ["x", "y", "z"];

  const cramerDets = Array.from({ length: size }, (_, col) => {
    const d = calcDet(replaceColumn(a, col, b));
    return Math.abs(d) < 1e-11 ? 0 : d;
  });

  const steps: SolutionStep[] = [];

  if (size === 2) {
    steps.push({
      title: "2×2 Determinant hesabı",
      formula: `det(A) = (${formatNumber(a[0]![0]!)})·(${formatNumber(a[1]![1]!)}) - (${formatNumber(a[0]![1]!)})·(${formatNumber(a[1]![0]!)}) = ${formatNumber(determinant)}`,
      note: "Ana köşegen çarpımından yardımcı köşegen çarpımı çıkarılır.",
    });
  } else {
    const m0 = a[1]![1]! * a[2]![2]! - a[1]![2]! * a[2]![1]!;
    const m1 = a[1]![0]! * a[2]![2]! - a[1]![2]! * a[2]![0]!;
    const m2 = a[1]![0]! * a[2]![1]! - a[1]![1]! * a[2]![0]!;
    steps.push({
      title: "3×3 Determinant (1. satır kofaktör açılımı)",
      formula: `det(A) = ${formatNumber(a[0]![0]!)}·(${formatNumber(m0)}) - ${formatNumber(a[0]![1]!)}·(${formatNumber(m1)}) + ${formatNumber(a[0]![2]!)}·(${formatNumber(m2)}) = ${formatNumber(determinant)}`,
      note: "İlk satır elemanları 2×2 alt determinantlarıyla işaretli olarak toplanır.",
    });
  }

  const cramerSummary = cramerDets
    .map((d, idx) => `D_${varNames[idx]} = ${formatNumber(d)}`)
    .join(",  ");

  steps.push({
    title: "Cramer yardımcı determinantları",
    formula: cramerSummary,
    note: "Her değişken için ilgili sütun b sonuç vektörüyle değiştirilerek determinant hesaplanır.",
  });

  const transpose = transposeMatrix(a);

  if (determinant !== 0) {
    const sol = cramerDets.map((d) => {
      const val = d / determinant;
      return Math.abs(val) < 1e-11 ? 0 : val;
    });
    const solFormula = sol
      .map((v, i) => `${varNames[i]} = ${formatNumber(cramerDets[i]!)} / ${formatNumber(determinant)} = ${formatNumber(v)}`)
      .join("  |  ");
    steps.push({
      title: "Tek çözüm kümesi (Cramer kuralı)",
      formula: solFormula,
      note: "det(A) ≠ 0 olduğu için katsayı matrisi tersinirdir ve sistemin benzersiz tek çözümü vardır.",
    });
    return {
      size,
      determinant,
      status: "unique",
      cramerDets,
      solution: sol,
      transpose,
      inverse: inverseMatrix(a, determinant),
      steps,
    };
  }

  // Singular case: compare rank(A) vs rank([A|b])
  const aug = a.map((row, i) => [...row, b[i]!]);
  const rA = matrixRank(a);
  const rAug = matrixRank(aug);
  const isInfinite = rA === rAug;

  steps.push({
    title: isInfinite ? "Sonsuz çözüm (bağımlı sistem)" : "Çözümsüz sistem (tutarsız)",
    formula: `det(A) = 0,  rank(A) = ${rA},  rank([A|b]) = ${rAug}`,
    note: isInfinite
      ? "Katsayı matrisi ve genişletilmiş matrisin rankı eşit olduğundan sistem sonsuz çoklukta çözüme sahiptir."
      : "Genişletilmiş matrisin rankı daha büyük olduğu için denklemler çelişir; çözüm kümesi boştur.",
  });

  return {
    size,
    determinant: 0,
    status: isInfinite ? "infinite" : "inconsistent",
    cramerDets,
    solution: null,
    transpose,
    inverse: null,
    steps,
  };
}
