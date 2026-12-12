// Step-by-step quadratic equation solver (ax^2 + bx + c = 0)

import { formatNumber } from "../math/analysis";

export interface SolutionStep {
  title: string;
  formula: string;
  note: string;
}

export interface QuadraticSolution {
  equationText: string;
  kind: "two-real" | "double-real" | "complex" | "linear" | "identity" | "contradiction";
  discriminant: number | null;
  rootsText: string[];
  realRoots: number[];
  vertex: { x: number; y: number } | null;
  sumOfRoots: number | null;
  productOfRoots: number | null;
  concavity: string | null;
  steps: SolutionStep[];
}

function signedTerm(coef: number, suffix: string, isFirst: boolean): string {
  if (Math.abs(coef) < 1e-12) return "";
  const sign = coef < 0 ? (isFirst ? "-" : " - ") : isFirst ? "" : " + ";
  const absVal = Math.abs(coef);
  const coefStr = suffix && Math.abs(absVal - 1) < 1e-12 ? "" : formatNumber(absVal, 4);
  return `${sign}${coefStr}${suffix}`;
}

export function formatQuadraticEquation(a: number, b: number, c: number): string {
  const parts: string[] = [];
  const tA = signedTerm(a, "x²", parts.length === 0);
  if (tA) parts.push(tA);
  const tB = signedTerm(b, "x", parts.length === 0);
  if (tB) parts.push(tB);
  const tC = signedTerm(c, "", parts.length === 0);
  if (tC) parts.push(tC);
  return `${parts.length > 0 ? parts.join("") : "0"} = 0`;
}

export function solveQuadratic(a: number, b: number, c: number): QuadraticSolution {
  const equationText = formatQuadraticEquation(a, b, c);
  const steps: SolutionStep[] = [];

  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) {
    return {
      equationText: "Geçersiz katsayı",
      kind: "contradiction",
      discriminant: null,
      rootsText: ["Sayısal katsayı giriniz"],
      realRoots: [],
      vertex: null,
      sumOfRoots: null,
      productOfRoots: null,
      concavity: null,
      steps: [
        {
          title: "Katsayı doğrulama",
          formula: "a, b, c ∈ ℝ",
          note: "Tüm katsayılar geçerli reel sayılar olmalıdır.",
        },
      ],
    };
  }

  // Degenerate linear case: a = 0
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) < 1e-12) {
      if (Math.abs(c) < 1e-12) {
        steps.push({
          title: "Özdeşlik durumu",
          formula: "0 = 0",
          note: "Tüm katsayılar sıfır olduğundan her reel x sayısı denklemi sağlar.",
        });
        return {
          equationText,
          kind: "identity",
          discriminant: null,
          rootsText: ["x ∈ ℝ (Sonsuz çözüm)"],
          realRoots: [],
          vertex: null,
          sumOfRoots: null,
          productOfRoots: null,
          concavity: null,
          steps,
        };
      }
      steps.push({
        title: "Çelişki durumu",
        formula: `${formatNumber(c)} = 0`,
        note: "a = 0 ve b = 0 iken sabit terim sıfırdan farklı olduğu için çözüm kümesi boştur.",
      });
      return {
        equationText,
        kind: "contradiction",
        discriminant: null,
        rootsText: ["Çözüm kümesi boş (∅)"],
        realRoots: [],
        vertex: null,
        sumOfRoots: null,
        productOfRoots: null,
        concavity: null,
        steps,
      };
    }

    const root = -c / b;
    steps.push(
      {
        title: "Birinci derece indirgeme",
        formula: `${formatNumber(b)}x + (${formatNumber(c)}) = 0`,
        note: "a = 0 olduğu için denklem birinci derece doğrusal denkleme dönüşür.",
      },
      {
        title: "Kökün hesaplanması",
        formula: `x = -(${formatNumber(c)}) / ${formatNumber(b)} = ${formatNumber(root)}`,
        note: "Sabit terim karşı tarafa geçirilip b katsayısına bölünür.",
      }
    );
    return {
      equationText,
      kind: "linear",
      discriminant: null,
      rootsText: [`x = ${formatNumber(root)}`],
      realRoots: [root],
      vertex: null,
      sumOfRoots: null,
      productOfRoots: null,
      concavity: null,
      steps,
    };
  }

  const delta = b * b - 4 * a * c;
  const cleanDelta = Math.abs(delta) < 1e-11 ? 0 : delta;
  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;
  const sum = -b / a;
  const prod = c / a;
  const concavity = a > 0 ? "Kollar yukarı (minimum tepe noktası)" : "Kollar aşağı (maksimum tepe noktası)";

  steps.push(
    {
      title: "Katsayıların belirlenmesi",
      formula: `a = ${formatNumber(a)},  b = ${formatNumber(b)},  c = ${formatNumber(c)}`,
      note: `Standart ax² + bx + c = 0 biçimindeki katsayılar okunur. ${concavity}.`,
    },
    {
      title: "Diskriminant (Δ) hesabı",
      formula: `Δ = b² - 4ac = (${formatNumber(b)})² - 4·(${formatNumber(a)})·(${formatNumber(c)}) = ${formatNumber(cleanDelta)}`,
      note:
        cleanDelta > 0
          ? "Δ > 0 olduğu için iki farklı reel kök vardır."
          : cleanDelta === 0
            ? "Δ = 0 olduğu için birbirine eşit (çakışık) tek reel kök vardır."
            : "Δ < 0 olduğu için reel kök yoktur; iki eşlenik karmaşık kök bulunur.",
    }
  );

  if (cleanDelta > 0) {
    const sqrtD = Math.sqrt(cleanDelta);
    const x1 = (-b - sqrtD) / (2 * a);
    const x2 = (-b + sqrtD) / (2 * a);
    const ordered = [x1, x2].sort((p, q) => p - q);
    steps.push(
      {
        title: "Kök formülünün uygulanması",
        formula: `x₁,₂ = (-b ± √Δ) / (2a) = (${formatNumber(-b)} ± ${formatNumber(sqrtD)}) / ${formatNumber(2 * a)}`,
        note: "Karekök alınarak iki ayrı reel kök elde edilir.",
      },
      {
        title: "Reel kökler ve tepe noktası",
        formula: `x₁ = ${formatNumber(ordered[0]!)},  x₂ = ${formatNumber(ordered[1]!)},  T(${formatNumber(vx)}, ${formatNumber(vy)})`,
        note: `Kökler toplamı -b/a = ${formatNumber(sum)}, kökler çarpımı c/a = ${formatNumber(prod)}.`,
      }
    );
    return {
      equationText,
      kind: "two-real",
      discriminant: cleanDelta,
      rootsText: [`x₁ = ${formatNumber(ordered[0]!)}`, `x₂ = ${formatNumber(ordered[1]!)}`],
      realRoots: ordered,
      vertex: { x: vx, y: vy },
      sumOfRoots: sum,
      productOfRoots: prod,
      concavity,
      steps,
    };
  }

  if (cleanDelta === 0) {
    const x0 = -b / (2 * a);
    steps.push({
      title: "Çakışık kök ve tepe noktası",
      formula: `x₁ = x₂ = -b / (2a) = ${formatNumber(x0)},  T(${formatNumber(vx)}, ${formatNumber(vy)})`,
      note: "Parabol x eksenine tepe noktasında teğettir.",
    });
    return {
      equationText,
      kind: "double-real",
      discriminant: 0,
      rootsText: [`x₁ = x₂ = ${formatNumber(x0)}`],
      realRoots: [x0],
      vertex: { x: vx, y: vy },
      sumOfRoots: sum,
      productOfRoots: prod,
      concavity,
      steps,
    };
  }

  const realPart = -b / (2 * a);
  const imagPart = Math.sqrt(-cleanDelta) / Math.abs(2 * a);
  const rStr = formatNumber(realPart);
  const iStr = formatNumber(imagPart);
  steps.push({
    title: "Karmaşık eşlenik kökler",
    formula: `x₁,₂ = ${rStr} ± ${iStr}i`,
    note: `Parabol x eksenini kesmez. Tepe noktası T(${formatNumber(vx)}, ${formatNumber(vy)}).`,
  });

  return {
    equationText,
    kind: "complex",
    discriminant: cleanDelta,
    rootsText: [`x₁ = ${rStr} - ${iStr}i`, `x₂ = ${rStr} + ${iStr}i`],
    realRoots: [],
    vertex: { x: vx, y: vy },
    sumOfRoots: sum,
    productOfRoots: prod,
    concavity,
    steps,
  };
}
