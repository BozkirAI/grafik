// Safe local mathematical expression parser & evaluator (zero eval / zero Function)

export type AngleMode = "rad" | "deg";

export interface EvalVars {
  x: number;
  a: number;
  b: number;
  c: number;
}

export type ExprNode =
  | { kind: "num"; value: number }
  | { kind: "var"; name: keyof EvalVars }
  | { kind: "unary"; op: "-" | "+"; arg: ExprNode }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "^"; left: ExprNode; right: ExprNode }
  | { kind: "call"; name: string; args: ExprNode[] };

export interface ParseResult {
  ok: true;
  ast: ExprNode;
  evaluate: (vars: EvalVars, angleMode?: AngleMode) => number;
}

export interface ParseError {
  ok: false;
  error: string;
}

export type CompiledExpression = ParseResult | ParseError;

type TokenKind =
  | "num"
  | "ident"
  | "op"
  | "lparen"
  | "rparen"
  | "pipe"
  | "comma"
  | "eof";

interface Token {
  kind: TokenKind;
  value: string;
  pos: number;
}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  π: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const VARIABLES = new Set<string>(["x", "a", "b", "c"]);

const FUNCTIONS_ARITY: Record<string, { min: number; max: number }> = {
  sin: { min: 1, max: 1 },
  cos: { min: 1, max: 1 },
  tan: { min: 1, max: 1 },
  cot: { min: 1, max: 1 },
  sec: { min: 1, max: 1 },
  csc: { min: 1, max: 1 },
  asin: { min: 1, max: 1 },
  acos: { min: 1, max: 1 },
  atan: { min: 1, max: 1 },
  sinh: { min: 1, max: 1 },
  cosh: { min: 1, max: 1 },
  tanh: { min: 1, max: 1 },
  ln: { min: 1, max: 1 },
  log: { min: 1, max: 2 },
  log10: { min: 1, max: 1 },
  log2: { min: 1, max: 1 },
  exp: { min: 1, max: 1 },
  sqrt: { min: 1, max: 1 },
  cbrt: { min: 1, max: 1 },
  abs: { min: 1, max: 1 },
  floor: { min: 1, max: 1 },
  ceil: { min: 1, max: 1 },
  round: { min: 1, max: 1 },
  sign: { min: 1, max: 1 },
  min: { min: 2, max: 2 },
  max: { min: 2, max: 2 },
};

const MAX_EXPRESSION_LENGTH = 260;

function normalizeInput(raw: string): string {
  return raw
    .trim()
    .replace(/−|–|—/g, "-")
    .replace(/×|·/g, "*")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/π/g, "pi");
}

function tokenize(source: string): { ok: true; tokens: Token[] } | ParseError {
  const tokens: Token[] = [];
  let i = 0;

  while (i < source.length) {
    const ch = source[i]!;
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if ((ch >= "0" && ch <= "9") || ch === ".") {
      const start = i;
      let hasDot = ch === ".";
      i += 1;
      while (i < source.length) {
        const c = source[i]!;
        if (c >= "0" && c <= "9") {
          i += 1;
        } else if (c === "." && !hasDot) {
          hasDot = true;
          i += 1;
        } else {
          break;
        }
      }
      // Scientific notation (e.g., 1.5e-3)
      if (i < source.length && (source[i] === "e" || source[i] === "E")) {
        const next = source[i + 1];
        const next2 = source[i + 2];
        const isExpDigit = next !== undefined && next >= "0" && next <= "9";
        const isSignedExp =
          (next === "+" || next === "-") &&
          next2 !== undefined &&
          next2 >= "0" &&
          next2 <= "9";
        if (isExpDigit || isSignedExp) {
          i += isSignedExp ? 2 : 1;
          while (i < source.length && source[i]! >= "0" && source[i]! <= "9") {
            i += 1;
          }
        }
      }
      const rawNum = source.slice(start, i);
      if (rawNum === "." || !Number.isFinite(Number(rawNum))) {
        return { ok: false, error: `Geçersiz sayı biçimi: "${rawNum}".` };
      }
      tokens.push({ kind: "num", value: rawNum, pos: start });
      continue;
    }

    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_") {
      const start = i;
      i += 1;
      while (i < source.length) {
        const c = source[i]!;
        if (
          (c >= "a" && c <= "z") ||
          (c >= "A" && c <= "Z") ||
          (c >= "0" && c <= "9") ||
          c === "_"
        ) {
          i += 1;
        } else {
          break;
        }
      }
      const rawIdent = source.slice(start, i).toLowerCase();
      // Support implicit multiplication inside compact tokens like "ax", "bx", "cx", "xsin"
      if (
        rawIdent in FUNCTIONS_ARITY ||
        rawIdent in CONSTANTS ||
        VARIABLES.has(rawIdent)
      ) {
        tokens.push({ kind: "ident", value: rawIdent, pos: start });
      } else {
        // Attempt decomposition of leading single-letter variables (e.g. "ax" -> "a", "x"; "asin" was already matched above)
        let cursor = 0;
        let decomposed = true;
        const splitTokens: Token[] = [];
        while (cursor < rawIdent.length) {
          const rest = rawIdent.slice(cursor);
          if (rest in FUNCTIONS_ARITY || rest in CONSTANTS) {
            splitTokens.push({ kind: "ident", value: rest, pos: start + cursor });
            cursor = rawIdent.length;
            break;
          }
          const single = rawIdent[cursor]!;
          if (VARIABLES.has(single) || single === "e") {
            splitTokens.push({ kind: "ident", value: single, pos: start + cursor });
            cursor += 1;
          } else {
            decomposed = false;
            break;
          }
        }
        if (decomposed && splitTokens.length > 0) {
          tokens.push(...splitTokens);
        } else {
          return {
            ok: false,
            error: `Tanınmayan ifade veya fonksiyon: "${rawIdent}".`,
          };
        }
      }
      continue;
    }

    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
      tokens.push({ kind: "op", value: ch, pos: i });
      i += 1;
      continue;
    }
    if (ch === "(") {
      tokens.push({ kind: "lparen", value: ch, pos: i });
      i += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "rparen", value: ch, pos: i });
      i += 1;
      continue;
    }
    if (ch === "|") {
      tokens.push({ kind: "pipe", value: ch, pos: i });
      i += 1;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "comma", value: ch, pos: i });
      i += 1;
      continue;
    }

    return {
      ok: false,
      error: `Desteklenmeyen karakter: "${ch}" (konum ${i + 1}).`,
    };
  }

  tokens.push({ kind: "eof", value: "", pos: source.length });
  return { ok: true, tokens };
}

class Parser {
  private readonly tokens: Token[];
  private pos = 0;
  private pipeDepth = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.pos] ?? { kind: "eof", value: "", pos: 0 };
  }

  private consume(): Token {
    const tok = this.peek();
    this.pos += 1;
    return tok;
  }

  parse(): ExprNode {
    const node = this.parseAddSub();
    const tail = this.peek();
    if (tail.kind !== "eof") {
      throw new Error(`Beklenmeyen simge: "${tail.value}".`);
    }
    return node;
  }

  private parseAddSub(): ExprNode {
    let left = this.parseMulDiv();
    while (this.peek().kind === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.consume().value as "+" | "-";
      const right = this.parseMulDiv();
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  private canStartImplicitMul(tok: Token): boolean {
    if (tok.kind === "num" || tok.kind === "ident" || tok.kind === "lparen") {
      return true;
    }
    // Opening pipe can start implicit multiplication only when we're NOT closing an open pipe
    if (tok.kind === "pipe" && this.pipeDepth === 0) {
      return true;
    }
    return false;
  }

  private parseMulDiv(): ExprNode {
    let left = this.parseUnary();
    while (true) {
      const tok = this.peek();
      if (tok.kind === "op" && (tok.value === "*" || tok.value === "/")) {
        const op = this.consume().value as "*" | "/";
        const right = this.parseUnary();
        left = { kind: "binary", op, left, right };
      } else if (this.canStartImplicitMul(tok)) {
        const right = this.parsePower();
        left = { kind: "binary", op: "*", left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): ExprNode {
    const tok = this.peek();
    if (tok.kind === "op" && (tok.value === "+" || tok.value === "-")) {
      const op = this.consume().value as "+" | "-";
      const arg = this.parseUnary();
      return { kind: "unary", op, arg };
    }
    return this.parsePower();
  }

  private parsePower(): ExprNode {
    let base = this.parsePrimary();
    if (this.peek().kind === "op" && this.peek().value === "^") {
      this.consume();
      // Right-associative exponentiation, allowing unary sign on exponent like x^-2
      const exponent = this.parseUnary();
      base = { kind: "binary", op: "^", left: base, right: exponent };
    }
    return base;
  }

  private parsePrimary(): ExprNode {
    const tok = this.peek();

    if (tok.kind === "num") {
      this.consume();
      return { kind: "num", value: Number(tok.value) };
    }

    if (tok.kind === "ident") {
      this.consume();
      const name = tok.value;

      if (name in FUNCTIONS_ARITY) {
        const spec = FUNCTIONS_ARITY[name]!;
        let args: ExprNode[];

        if (this.peek().kind === "lparen") {
          this.consume();
          args = [];
          if (this.peek().kind !== "rparen") {
            args.push(this.parseAddSub());
            while (this.peek().kind === "comma") {
              this.consume();
              args.push(this.parseAddSub());
            }
          }
          if (this.peek().kind !== "rparen") {
            throw new Error(`"${name}(...)" için kapanış parantezi ")" eksik.`);
          }
          this.consume();
        } else if (spec.min === 1) {
          // Allow shorthand like "sin x" or "ln x"
          args = [this.parseUnary()];
        } else {
          throw new Error(`"${name}" fonksiyonu parantez içinde argüman gerektirir.`);
        }

        if (args.length < spec.min || args.length > spec.max) {
          throw new Error(
            `"${name}" fonksiyonu ${spec.min === spec.max ? spec.min : `${spec.min}-${spec.max}`} argüman bekler.`
          );
        }

        return { kind: "call", name, args };
      }

      if (name in CONSTANTS) {
        return { kind: "num", value: CONSTANTS[name]! };
      }

      if (VARIABLES.has(name)) {
        return { kind: "var", name: name as keyof EvalVars };
      }

      throw new Error(`Bilinmeyen değişken: "${name}".`);
    }

    if (tok.kind === "lparen") {
      this.consume();
      const expr = this.parseAddSub();
      if (this.peek().kind !== "rparen") {
        throw new Error('Kapanış parantezi ")" eksik.');
      }
      this.consume();
      return expr;
    }

    if (tok.kind === "pipe") {
      this.consume();
      this.pipeDepth += 1;
      const inner = this.parseAddSub();
      this.pipeDepth -= 1;
      if (this.peek().kind !== "pipe") {
        throw new Error('Mutlak değer kapanış çubuğu "|" eksik.');
      }
      this.consume();
      return { kind: "call", name: "abs", args: [inner] };
    }

    throw new Error(
      tok.kind === "eof"
        ? "İfade eksik tamamlandı."
        : `Beklenmeyen simge: "${tok.value}".`
    );
  }
}

function evalNode(node: ExprNode, vars: EvalVars, degToRad: number, radToDeg: number): number {
  switch (node.kind) {
    case "num":
      return node.value;
    case "var":
      return vars[node.name];
    case "unary": {
      const v = evalNode(node.arg, vars, degToRad, radToDeg);
      return node.op === "-" ? -v : v;
    }
    case "binary": {
      const l = evalNode(node.left, vars, degToRad, radToDeg);
      const r = evalNode(node.right, vars, degToRad, radToDeg);
      switch (node.op) {
        case "+":
          return l + r;
        case "-":
          return l - r;
        case "*":
          return l * r;
        case "/":
          return r === 0 ? Number.NaN : l / r;
        case "^": {
          // Handle odd integer roots of negative numbers cleanly (e.g. (-8)^(1/3))
          if (l < 0 && !Number.isInteger(r)) {
            const inv = 1 / r;
            if (Number.isFinite(inv) && Math.abs(inv - Math.round(inv)) < 1e-9) {
              const denom = Math.round(inv);
              if (Math.abs(denom % 2) === 1) {
                return -Math.pow(-l, r);
              }
            }
          }
          return Math.pow(l, r);
        }
      }
    }
    case "call": {
      const a0 = evalNode(node.args[0]!, vars, degToRad, radToDeg);
      switch (node.name) {
        case "sin":
          return Math.sin(a0 * degToRad);
        case "cos":
          return Math.cos(a0 * degToRad);
        case "tan": {
          const rad = a0 * degToRad;
          const c = Math.cos(rad);
          return Math.abs(c) < 1e-12 ? Number.NaN : Math.sin(rad) / c;
        }
        case "cot": {
          const rad = a0 * degToRad;
          const s = Math.sin(rad);
          return Math.abs(s) < 1e-12 ? Number.NaN : Math.cos(rad) / s;
        }
        case "sec": {
          const c = Math.cos(a0 * degToRad);
          return Math.abs(c) < 1e-12 ? Number.NaN : 1 / c;
        }
        case "csc": {
          const s = Math.sin(a0 * degToRad);
          return Math.abs(s) < 1e-12 ? Number.NaN : 1 / s;
        }
        case "asin":
          return Math.asin(a0) * radToDeg;
        case "acos":
          return Math.acos(a0) * radToDeg;
        case "atan":
          return Math.atan(a0) * radToDeg;
        case "sinh":
          return Math.sinh(a0);
        case "cosh":
          return Math.cosh(a0);
        case "tanh":
          return Math.tanh(a0);
        case "ln":
          return a0 > 0 ? Math.log(a0) : Number.NaN;
        case "log": {
          if (node.args.length === 2) {
            const base = evalNode(node.args[1]!, vars, degToRad, radToDeg);
            return a0 > 0 && base > 0 && base !== 1
              ? Math.log(a0) / Math.log(base)
              : Number.NaN;
          }
          return a0 > 0 ? Math.log10(a0) : Number.NaN;
        }
        case "log10":
          return a0 > 0 ? Math.log10(a0) : Number.NaN;
        case "log2":
          return a0 > 0 ? Math.log2(a0) : Number.NaN;
        case "exp":
          return Math.exp(a0);
        case "sqrt":
          return a0 >= 0 ? Math.sqrt(a0) : Number.NaN;
        case "cbrt":
          return Math.cbrt(a0);
        case "abs":
          return Math.abs(a0);
        case "floor":
          return Math.floor(a0);
        case "ceil":
          return Math.ceil(a0);
        case "round":
          return Math.round(a0);
        case "sign":
          return Math.sign(a0);
        case "min":
          return Math.min(a0, evalNode(node.args[1]!, vars, degToRad, radToDeg));
        case "max":
          return Math.max(a0, evalNode(node.args[1]!, vars, degToRad, radToDeg));
        default:
          return Number.NaN;
      }
    }
  }
}

export function compileExpression(raw: string): CompiledExpression {
  const normalized = normalizeInput(raw);
  if (!normalized) {
    return { ok: false, error: "Fonksiyon ifadesi boş olamaz." };
  }
  if (normalized.length > MAX_EXPRESSION_LENGTH) {
    return {
      ok: false,
      error: `İfade en fazla ${MAX_EXPRESSION_LENGTH} karakter olabilir.`,
    };
  }

  const tokResult = tokenize(normalized);
  if (!tokResult.ok) {
    return tokResult;
  }

  try {
    const parser = new Parser(tokResult.tokens);
    const ast = parser.parse();
    const evaluate = (vars: EvalVars, angleMode: AngleMode = "rad"): number => {
      const degToRad = angleMode === "deg" ? Math.PI / 180 : 1;
      const radToDeg = angleMode === "deg" ? 180 / Math.PI : 1;
      const val = evalNode(ast, vars, degToRad, radToDeg);
      return Number.isFinite(val) ? val : Number.NaN;
    };
    return { ok: true, ast, evaluate };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "İfade ayrıştırılamadı.",
    };
  }
}
