// Whitelist: only digits, decimal, operators, parens — safe to evaluate
const SAFE_RE = /^[\d.+\-*/()]+$/;

export function evalExpr(str) {
  if (!str && str !== 0) return null;
  const s = String(str).replace(/\s+/g, '');
  if (!s) return null;
  // Plain number — fast path
  if (/^\d+\.?\d*$/.test(s)) return +parseFloat(s).toFixed(10) * 1;
  if (!SAFE_RE.test(s)) return null;
  if (/\.\./.test(s)) return null;
  try {
    // Safe: regex above blocks all identifiers, strings, property access
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + s + ')')();
    if (typeof result !== 'number' || !isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

// True when the string contains an arithmetic operator (not just a plain number)
export function hasOperator(str) {
  return /[+\-*/]/.test(String(str ?? ''));
}
