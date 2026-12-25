// Only numeric operations are accepted. No JavaScript source, properties or globals.
export type Scope = Record<string, number>
type Value = (scope: Scope) => number
const functions: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  abs: Math.abs,
  sqrt: Math.sqrt,
  exp: Math.exp,
  log: Math.log,
  log10: Math.log10,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
  pow: Math.pow,
  min: Math.min,
  max: Math.max,
  clamp: (value, lo, hi) => Math.min(hi, Math.max(lo, value)),
}
const ops: Record<string, [number, (a: number, b: number) => number]> = {
  '+': [1, (a, b) => a + b],
  '-': [1, (a, b) => a - b],
  '*': [2, (a, b) => a * b],
  '/': [2, (a, b) => a / b],
  '%': [2, (a, b) => a % b],
  '^': [4, Math.pow],
}
export const reserved = new Set([
  ...Object.keys(functions),
  'pi',
  'PI',
  'e',
  't',
  'i',
  'u',
  'constructor',
  'prototype',
])
export function expression(source: string | number, names: Set<string>): Value {
  if (typeof source === 'number') return () => source
  const tokens =
    source.match(/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z][a-zA-Z0-9_]*|\*\*|[^\s]/g) ?? []
  if (tokens.length > 96) throw Error('Split long formulas into variables.')
  let cursor = 0
  function take(token: string) {
    if (tokens[cursor] !== token) return false
    cursor++
    return true
  }
  function parse(min = 0, depth = 0): Value {
    if (depth > 24) throw Error('Expression too deep')
    const word = tokens[cursor++]
    let left: Value
    if (!word) throw Error('Missing term')
    if (word === '(') {
      left = parse(0, depth + 1)
      if (!take(')')) throw Error('Missing closing parenthesis')
    } else if (word === '-' || word === '+') {
      const v = parse(3, depth + 1)
      left = (s) => (word === '-' ? -v(s) : v(s))
    } else if (Number.isFinite(Number(word))) {
      const n = Number(word)
      left = () => n
    } else if (word === 'pi' || word === 'PI') left = () => Math.PI
    else if (word === 'e') left = () => Math.E
    else if (names.has(word)) left = (s) => s[word]
    else if (Object.hasOwn(functions, word) && take('(')) {
      const fn = functions[word],
        args: Value[] = []
      do {
        args.push(parse(0, depth + 1))
      } while (take(','))
      if (!take(')') || args.length !== fn.length) throw Error('Check argument count for ' + word)
      left = (s) => fn(...args.map((arg) => arg(s)))
    } else throw Error('Unknown term ' + word)
    while (cursor < tokens.length) {
      const op = tokens[cursor] === '**' ? '^' : tokens[cursor]
      if (!Object.hasOwn(ops, op)) break
      const [precedence, apply] = ops[op]
      if (precedence < min) break
      cursor++
      const a = left,
        b = parse(precedence + (op === '^' ? 0 : 1), depth + 1)
      left = (s) => apply(a(s), b(s))
    }
    return left
  }
  const result = parse()
  if (cursor !== tokens.length) throw Error('Unexpected token ' + tokens[cursor] + ' in ' + source)
  return result
}
